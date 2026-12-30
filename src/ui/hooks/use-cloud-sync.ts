// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Cloud sync hook — bridges the Zustand store with Firestore.
 *
 * While a person is signed in and settled (v0.93.0: signing in means the account, D1):
 * - the account's first load (list AND settings), its retry, and later list loads (`runAccountSession`);
 * - the per-account phase once that load is `ready` (`account-phase.ts`);
 * - the store's mutations → debounced Firestore writes; account settings and `projectOrder` through the sinks;
 * - onSnapshot listeners for real-time updates from other clients, each confirmed row kept for `captured`;
 * - a flush of pending writes on beforeunload.
 *
 * Signed out or restoring, it does nothing but hold the create gate's half (`cloudSyncActive`).
 */

import { useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { toast } from "@ui/hooks/use-notification-store";
import { cloudSyncBus } from "@infrastructure/persistence/sync-bus";
import type { SyncEvent } from "@infrastructure/persistence/sync-bus";
import { FirestoreDriver, type LoadAllResult } from "@infrastructure/firebase/firestore-driver";
import type { Project } from "@domain/models/types";
import { bumpSimulationGeneration } from "@infrastructure/simulation/simulation-cancellation";
import { INVITATIONS_ENABLED } from "@app/featureFlags";
import type { Unsubscribe } from "firebase/firestore";
import { isLeaving } from "@ui/hooks/leaving-projects";
import { installAccountSettingsSink, installProjectOrderSink } from "@ui/account/sinks";
import { registerSessionSync, releaseSessionSync } from "@ui/account/session/sync-handle";
import { useSessionStore } from "@ui/account/session/session-store";
import { captureRows } from "@ui/account/session/captured-rows";
import {
  ACCOUNT_RETRY_MS, firstAccountLoad, orderByAccount, registerAccountLoad, reloadAccountList, rowsOf,
} from "@ui/account/session/account-load";
import { endAccountPhase, runPhaseForSession } from "@ui/account/session/account-phase";
import { resetAccountState } from "@ui/account/session/account-state";
import { leaveRefusedBrowserItem } from "@ui/account/session/refused-url";
import type { AccountRow } from "@ui/account/core/content-form";

// Module-level driver handle. Written by useCloudSync when the driver is
// created/destroyed; read by the sign-out cleanup registry so it can call
// cancelPendingSaves() before Firebase credentials are revoked. The handle
// is safe here because useCloudSync is invoked exactly once from Layout.
// WI-117: a sign-out lets go of it early (endCloudSyncForSignOut, below).
let currentDriver: FirestoreDriver | null = null;

/**
 * Returns the current FirestoreDriver instance, or null if cloud mode is
 * inactive — or a sign-out has begun (WI-117, endCloudSyncForSignOut).
 * Exposed for the sign-out cleanup registry; do not use from UI.
 */
export function getCloudSyncDriver(): FirestoreDriver | null {
  return currentDriver;
}

/**
 * v0.93.0 (ACCT26) interim bridge, until `AccountProvider` (WP4b): the two sinks the stores send account writes to
 * (`src/ui/account/sinks.ts`), bound to this session's driver. Each acts only while the driver is still the shared
 * handle (WI-117: a sign-out lets go of it before the reset), and reports a refused write as every other write does.
 */
function installAccountSinks(driver: FirestoreDriver, onError: (e: unknown) => void): void {
  const send = (write: () => Promise<void>): void => {
    if (driver !== currentDriver) return;
    try {
      write().catch(onError);
    } catch (e) {
      onError(e); // a refusal the SDK throws synchronously never reaches the store's caller
    }
  };
  installProjectOrderSink({
    append: (id) => send(() => driver.appendProjectOrder(id)),
    remove: (id) => send(() => driver.removeFromProjectOrder(id)),
    writeWhole: (ids) => send(() => driver.writeProjectOrder(ids)),
  });
  installAccountSettingsSink({
    merge: (changed) => send(() => driver.mergeSettings(changed)),
    reset: (defaults) => send(() => driver.resetSettings(defaults)),
  });
}

function uninstallAccountSinks(): void {
  installProjectOrderSink(null);
  installAccountSettingsSink(null);
}

/** A list load's projects for the store: `_owner` re-attached as `owner` (Lesson 38), the aliases dropped. */
function forStore(result: LoadAllResult): Project[] {
  return result.projects.map(({ _owner, _members, ...project }) => ({ ...project, owner: _owner }));
}

/** v0.50.1: a future-version project leaves the list (and its pending save goes), before the list is shown. */
function evictFutureVersions(driver: FirestoreDriver, errors: LoadAllResult["errors"]): void {
  for (const error of errors) {
    if (error.type !== "future_version") continue;
    driver.cancelPendingSave(error.projectId);
    useProjectStore.getState().removeProjectLocally(error.projectId);
  }
}

/** What one session's run needs from the hook. */
interface SessionCtx {
  uid: string;
  driver: FirestoreDriver;
  addListener: (projectId: string) => void;
  /** The 2 s grace before the error toast (refresh noise), opened once the first load answers. */
  openErrorGate: () => void;
}

/**
 * v0.93.1: a list's projects with this page's unlanded edits kept. A project with a change the page has not seen land
 * (`unsentChangeIds`: a debounce timer not fired, a save or create in flight) stays as the store holds it, because
 * the read never includes an edit still in the debounce and the save's confirmation raises no snapshot: shown the
 * account's copy, the page would keep the pre-edit project and the person's next edit would write it back. Only
 * listed projects: what the read leaves out leaves the list, as before. The first load's store is empty: nothing kept.
 */
function withUnsentKept(driver: FirestoreDriver, listed: Project[]): Project[] {
  const unsent = driver.unsentChangeIds();
  if (unsent.size === 0) return listed;
  const held = new Map(useProjectStore.getState().projects.filter((p) => unsent.has(p.id)).map((p) => [p.id, p] as const));
  return listed.map((p) => held.get(p.id) ?? p);
}

/**
 * A list's answer, shown (1d §3.6, §3.7; K7): the projects in `order`, the load errors, the rows `captured` keeps
 * (ruling 42), a listener for each. A server read's empty list is true: the data-loss guard is retired.
 * v0.93.1: this page's unlanded edits kept (`withUnsentKept`), and no listener for a project whose create is in
 * flight: the server refuses a listen on a document it does not hold yet, which would evict the new project. The
 * create's own answer attaches it (handleSyncEvent's "create").
 */
function showList(ctx: SessionCtx, result: LoadAllResult, order: unknown): AccountRow[] {
  evictFutureVersions(ctx.driver, result.errors);
  const store = useProjectStore.getState();
  store.setProjects(orderByAccount(order, withUnsentKept(ctx.driver, forStore(result))));
  // After setProjects specifically: it resets loadErrors.
  store.setCloudLoadErrors(result.errors);
  const rows = rowsOf(result);
  captureRows.loaded(ctx.uid, rows);
  const creating = ctx.driver.creatingIds();
  for (const p of result.projects) if (!creating.has(p.id)) ctx.addListener(p.id);
  return rows;
}

/**
 * One account session's loads (1d §3.6 "The first load", §3.7 "Loads"; contract §9.4): the first load (list AND
 * settings) with its retry every 15 s, on `online` and on "Try again"; then later list loads, the list only. One load
 * slot: an answer for a slot, driver or session no longer current is ignored. Returns the run's end.
 */
function runAccountSession(ctx: SessionCtx): () => void {
  const store = useProjectStore.getState;
  let ended = false;
  let slot = 0;
  let ready = false;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let refetches = 0;

  const clearRetry = (): void => {
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
  };

  const attempt = (): void => {
    if (ended || ready) return;
    clearRetry();
    const mine = ++slot;
    const isCurrent = (): boolean => !ended && slot === mine;
    firstAccountLoad(ctx.driver, isCurrent).then((out) => {
      if (!isCurrent()) return;
      ctx.openErrorGate();
      if (out.state === "unreachable") {
        // §9.4: one `unreachable`, the list empty, every account-held writer disabled; it keeps trying (R3).
        store().setCloudLoadFailed(true);
        usePreferencesStore.getState().applyAccountSettings({ state: "unreachable" });
        retryTimer = setTimeout(attempt, ACCOUNT_RETRY_MS);
        return;
      }
      ready = true;
      // §6.2 (WP9): a URL naming a project the account refused that this browser holds: steps 2–4, no notice.
      leaveRefusedBrowserItem(ctx.uid, out.result);
      const rows = showList(ctx, out.result, out.values.projectOrder);
      usePreferencesStore.getState().applyAccountSettings({ state: "ready", values: out.values });
      store().setCloudLoadFailed(false);
      store().setCloudSyncReady(true);
      store().setCloudDataLoaded(refetches === 0);
      void runPhaseForSession({ uid: ctx.uid, driver: ctx.driver, rows });
    }).catch((e: unknown) => console.error("[account] the first load's answer could not be shown:", e));
  };

  // A later list load (the invitation re-fetch, a finished move): the list only, from the server, in the order the
  // page shows now. Before the first load is ready, it is that load again (its answer will hold the list).
  const reload = async (): Promise<void> => {
    if (ended) return;
    if (!ready) return attempt();
    const mine = slot;
    refetches += 1;
    store().setCloudDataLoaded(false);
    try {
      const result = await ctx.driver.loadAll({ isCurrent: () => !ended && slot === mine });
      if (ended || slot !== mine) return;
      showList(ctx, result, store().projects.map((p) => p.id));
    } catch (e) {
      // The list on screen stays (never an empty list, §9.4); the next load answers again.
      if (!ended) console.error("[account] a later list load failed:", e);
    } finally {
      refetches -= 1;
      if (!ended && refetches === 0) store().setCloudDataLoaded(true);
    }
  };

  const onOnline = (): void => attempt();
  window.addEventListener("online", onOnline);
  registerAccountLoad({ retry: attempt, reload });
  attempt();

  return () => {
    ended = true;
    clearRetry();
    window.removeEventListener("online", onOnline);
    registerAccountLoad(null);
    endAccountPhase();
    resetAccountState();
  };
}

/**
 * Initialize and manage cloud sync. Call once in the Layout component.
 */
export function useCloudSync(): void {
  const status = useSessionStore((s) => s.status);
  const uid = useSessionStore((s) => (s.status === "signedIn" ? (s.user?.uid ?? null) : null));
  const driverRef = useRef<FirestoreDriver | null>(null);
  // Map<projectId, Unsubscribe> replaces both the flat Unsubscribe[] array and
  // a separate listenedIdsRef. Map.has() is the dedup guard; Map.get() enables
  // per-project teardown on delete (Path A zombie fix).
  const unsubscribersRef = useRef<Map<string, Unsubscribe>>(new Map());
  const initialLoadDoneRef = useRef(false);
  // Projects already handled by the onFutureVersion path (v0.50.1). The
  // underlying snapshot listener is torn down on first detection, but this
  // set is the certain guard: even if a stray snapshot slips through, the
  // handler no-ops — no repeat toasts, no repeat eviction/error churn.
  // Reset alongside the other session refs on driver (re)initialization.
  const notifiedFutureVersionIdsRef = useRef<Set<string>>(new Set());

  // v0.93.0: signed in and settled means the account (D1); there is no storage mode.
  const isCloudActive = uid !== null;

  // The create gate's half the store holds (`isCloudCreateBlocked`): a session restoring or signed in. A LAYOUT effect,
  // so the store changes in the same commit as the session's status. (The gate also reads the status itself.)
  useLayoutEffect(() => {
    useProjectStore.getState().setCloudSyncActive(status !== "signedOut");
  }, [status]);

  // WI-113: no project is on show from the commit that starts a session until its first load ends. Keyed on the
  // session's user, so a change of person clears the first person's projects too.
  useLayoutEffect(() => {
    if (uid !== null) useProjectStore.getState().clearAllData();
  }, [uid]);

  // Get store actions
  const mergeProject = useProjectStore((s) => s.mergeProject);
  const getProject = useProjectStore((s) => s.getProject);
  const removeProjectLocally = useProjectStore((s) => s.removeProjectLocally);

  // Refresh-time noise suppression. The "Cloud sync error" toast is valuable
  // feedback during an active editing session, but a hard refresh tears down
  // the JS context mid-flight in two ways that produce false-positive toasts:
  //   - `beforeunload` flushes pending debounced saves; those setDoc calls
  //     can race the unload and reject with cancelled/aborted errors.
  //   - The fresh page may immediately trigger write-forward migration saves
  //     (FirestoreDriver.processProjectDoc / load) before listeners settle.
  // Both windows are narrow and not user-actionable, so we gate the toast on
  // (a) a startup grace period that ends shortly after the initial load
  // settles, and (b) a hard `unloading` flag set from beforeunload. Errors
  // are still logged to the console regardless.
  const errorToastsReadyRef = useRef(false);
  const unloadingRef = useRef(false);
  const reportCloudSyncError = useCallback(() => {
    if (unloadingRef.current || !errorToastsReadyRef.current) return;
    toast.error(
      "Cloud sync error — changes may not have saved. Check your connection."
    );
  }, []);

  // Helper: add a real-time listener for a project if not already listening
  const addProjectListener = useCallback(
    (projectId: string) => {
      const driver = driverRef.current;
      if (!driver || unsubscribersRef.current.has(projectId)) return;
      const listenUid = driver.uid;
      const unsub = driver.subscribeToProject(
        projectId,
        (updated, row) => {
          mergeProject(updated);
          // Ruling 42: the last confirmed row this page received, for `captured`.
          captureRows.received(listenUid, {
            id: row.project.id, owner: row.project._owner ?? null, confirmed: row.confirmed, project: row.project,
          });
        },
        (error) => {
          console.error(
            `Real-time listener died for project ${projectId}:`,
            error
          );
          // Note: deleting from the Map allows addProjectListener to re-subscribe,
          // but nothing currently triggers resubscription for existing projects.
          // A full reconnect mechanism is deferred.
          unsubscribersRef.current.delete(projectId);

          // v0.45.3: permission-denied means membership was revoked
          // server-side. Evict the local mirror so the user doesn't see
          // stale project data they can no longer access. Other error
          // codes (e.g. `unavailable`) are transient — leave state intact
          // so the user can keep reading the last-known snapshot.
          const code = (error as { code?: string } | undefined)?.code;
          if (code === "permission-denied") {
            // v0.47.0 (I2-1): cancel any pending debounced save before evicting.
            // Without this, a queued 200 ms timer fires after eviction, hits
            // PERMISSION_DENIED, and triggers a spurious "Cloud sync error" toast
            // alongside the "project removed" message — a confusing pair for the user.
            driverRef.current?.cancelPendingSave(projectId);
            removeProjectLocally(projectId);
            captureRows.left(listenUid, projectId);
            // v0.92.1 (A-01): not for the user's own Leave, which shows "You left “‹name›”." instead. The
            // listener can report the denial before the Leave's transaction settles (leaving-projects.ts).
            if (!isLeaving(projectId)) {
              toast.info(
                "A project was removed because you no longer have access."
              );
            }
          }
        },
        ({ schemaVersion, appSchemaVersion }) => {
          // v0.50.1 future-version guard: a newer client (higher SCHEMA_VERSION)
          // wrote this project mid-session. This client must not consume the
          // snapshot — Zod would silently strip the unknown fields — and must
          // not save its stale in-memory copy back over the newer document.
          if (notifiedFutureVersionIdsRef.current.has(projectId)) return;
          notifiedFutureVersionIdsRef.current.add(projectId);

          // Tear the listener down properly. This callback arrives on
          // onSnapshot's SUCCESS path — a fully live subscription — unlike the
          // permission-denied branch above, where Firestore has already
          // terminated the stream and only Map cleanup is needed. Without the
          // unsub() call the underlying listener would keep firing forever and
          // would survive cleanupListeners() (which only sees tracked entries),
          // leaking past sign-out. Same live-listener teardown as the sync-bus
          // "delete" branch below.
          const activeUnsub = unsubscribersRef.current.get(projectId);
          activeUnsub?.();
          unsubscribersRef.current.delete(projectId);

          driverRef.current?.cancelPendingSave(projectId);
          const projectName = useProjectStore
            .getState()
            .projects.find((p) => p.id === projectId)?.name;
          // Eviction is what structurally prevents the corruption: the sync-bus
          // save handler looks projects up by id, so a project absent from the
          // store can never be saved — for any field, on any future edit.
          removeProjectLocally(projectId);
          useProjectStore.getState().upsertCloudLoadError({
            projectId,
            projectName,
            type: "future_version",
            source: "cloud",
            message: "Project was updated with a newer version of SPERT Scheduler",
            details: `Project schema version: ${schemaVersion}, App schema version: ${appSchemaVersion}. Please update the app to see the latest changes.`,
          });
          // Mid-session detections toast because no banner is on-screen yet;
          // load-time detections (the loadAll paths) rely on the dashboard
          // banner alone. Deliberate asymmetry, not an inconsistency.
          toast.info(
            "A project was removed from view because it was updated with a newer app version — update to see it again."
          );
        }
      );
      unsubscribersRef.current.set(projectId, unsub);
    },
    [mergeProject, removeProjectLocally]
  );

  // Helper: clean up all real-time listeners.
  // Two-step: call each unsub explicitly, then drop the entries. Map.clear()
  // alone does not invoke the unsub functions — the loop is required.
  const cleanupListeners = useCallback(() => {
    for (const unsub of unsubscribersRef.current.values()) unsub();
    unsubscribersRef.current.clear();
  }, []);

  // One driver per signed-in session (a person settled); none signed out or restoring.
  useEffect(() => {
    if (!isCloudActive || uid === null) return;
    const driver = new FirestoreDriver(uid);
    let stopped = false;
    const onWriteError = (e: unknown) => {
      console.error("Firestore write failed:", e);
      if (!stopped) reportCloudSyncError(); // not once this session has ended
    };
    driver.onSaveError(onWriteError);
    driverRef.current = driver;
    currentDriver = driver;
    installAccountSinks(driver, onWriteError);
    initialLoadDoneRef.current = false;
    const store = useProjectStore.getState();
    store.setCloudLoadFailed(false);
    store.setCloudSyncReady(false);
    store.setCloudDataLoaded(false);
    errorToastsReadyRef.current = false;
    notifiedFutureVersionIdsRef.current = new Set();
    let graceTimer: ReturnType<typeof setTimeout> | null = null;
    // 2 s after the first load answers, allow error toasts: long enough for the write-forward saves to settle or be
    // logged; short enough that a real connectivity error surfaces promptly.
    const STARTUP_GRACE_MS = 2000;
    const endRun = runAccountSession({
      uid,
      driver,
      addListener: (id) => {
        if (!stopped) addProjectListener(id);
      },
      openErrorGate: () => {
        // The store's sends start once the first load has answered (handleSyncEvent drops them before).
        initialLoadDoneRef.current = true;
        if (graceTimer || stopped) return;
        graceTimer = setTimeout(() => {
          if (!stopped) errorToastsReadyRef.current = true;
        }, STARTUP_GRACE_MS);
      },
    });
    const stop = (): void => {
      if (stopped) return;
      stopped = true;
      endRun();
      if (driverRef.current === driver) driverRef.current = null;
      if (currentDriver === driver) currentDriver = null;
      uninstallAccountSinks();
      cleanupListeners();
    };
    // 1d §3.7 rows 4–6: the session's steps flush this driver, hold from its registry, and stop this session's
    // listeners, sends and loads at row 6, before their in-memory reset (this teardown runs later, at the settle).
    registerSessionSync({ driver, stop });

    return () => {
      stop();
      releaseSessionSync(driver);
      if (graceTimer) clearTimeout(graceTimer);
      errorToastsReadyRef.current = false;
      // v0.45.3: bump the simulation generation before cancelling pending saves, so a worker result still in flight
      // short-circuits before it touches the store.
      bumpSimulationGeneration();
      // Cancel (not flush) on teardown: the sign-out's own steps flushed what they could (row 4).
      driver.cancelPendingSaves();
      driver.dispose();
      initialLoadDoneRef.current = false;
      const s = useProjectStore.getState();
      s.setCloudSyncReady(false);
      s.setCloudDataLoaded(false);
      s.setCloudLoadFailed(false);
      // v0.50.1: cloud load errors describe state this page can no longer observe.
      s.setCloudLoadErrors([]);
    };
  }, [isCloudActive, uid, addProjectListener, cleanupListeners, reportCloudSyncError]);

  // Subscribe to sync bus events (store → Firestore)
  useEffect(() => {
    if (!isCloudActive) return;

    const handleSyncEvent = (event: SyncEvent) => {
      const driver = driverRef.current;
      if (!driver || !initialLoadDoneRef.current) return;

      const project = getProject(event.projectId);
      // An answer that comes after this driver's session has ended changes nothing on the page.
      const sessionEnded = () => driverRef.current !== driver;

      switch (event.type) {
        case "save": {
          // No in-flight chaining needed. The Firestore SDK (memoryLocalCache)
          // serializes writes from a single client through an internal mutation
          // queue (FIFO). driver.create()'s setDoc is enqueued before any
          // subsequent doSave() setDoc — the server processes them in submission
          // order regardless of network latency or cold-connection delays.
          if (project) driver.save(project);
          break;
        }
        case "create": {
          if (!project) break;
          driver.cancelPendingSave(project.id);
          driver
            .create(project)
            .then(() => {
              // Attach listener only after the doc exists at the server (Bug 1
              // fix). All other listener-attach paths (loadAll,
              // spert:models-changed) already gate on a confirmed Firestore read
              // — this aligns the create path.
              //
              // Guard: if the user deleted this project while the create was in
              // flight (fast add-then-delete), getProject returns undefined and
              // we skip the attach, preventing a snapshot-driven zombie
              // re-insertion (Path B fix). deleteProject's set() runs before
              // emitDelete fires, so getProject is already undefined here by
              // the time .then() executes.
              if (!sessionEnded() && getProject(project.id)) {
                addProjectListener(project.id);
              }
            })
            .catch((e: unknown) => {
              console.error("Failed to create project in Firestore:", e);
              if (sessionEnded()) return;
              reportCloudSyncError();
              // Roll back the local project so a failed create doesn't leave a
              // ghost entry, and cancel any debounced save the user might have
              // armed by editing the new project before the rejection landed.
              // Without the cancel, the timer fires post-rollback and hits
              // PERMISSION_DENIED on the create rule (no members in mergeFields
              // payload). removeProjectLocally (not deleteProject) is correct
              // here: the document was never written, so emitDelete /
              // driver.remove() must not fire.
              driver.cancelPendingSave(project.id);
              removeProjectLocally(project.id);
            });
          break;
        }
        case "delete": {
          driver.cancelPendingSave(event.projectId);
          // Tear down the real-time listener before removing the doc (Path A
          // fix). If the listener stays live, a collaborator edit arriving
          // between the local delete and the deleteDoc server ack triggers
          // mergeProject, which re-inserts the deleted project into the store
          // (zombie reappear). unsubscribersRef is now a Map so we can target
          // exactly this project's unsub.
          const unsub = unsubscribersRef.current.get(event.projectId);
          if (unsub) {
            unsub();
            unsubscribersRef.current.delete(event.projectId);
          }
          captureRows.left(driver.uid, event.projectId);
          driver.remove(event.projectId).catch((e: unknown) => {
            console.error("Failed to delete project from Firestore:", e);
            if (!sessionEnded()) reportCloudSyncError();
          });
          break;
        }
        case "left": {
          // v0.92.1 (A-01): the user left this shared project (leaveSharedProject has already taken it
          // off the list and cancelled its pending save). Stop its listener, as a delete does, so the
          // user's own loss of access is never reported after the Leave. Nothing is written.
          unsubscribersRef.current.get(event.projectId)?.();
          unsubscribersRef.current.delete(event.projectId);
          captureRows.left(driver.uid, event.projectId);
          break;
        }
      }
    };

    return cloudSyncBus.subscribe(handleSyncEvent);
  }, [isCloudActive, getProject, addProjectListener, reportCloudSyncError, removeProjectLocally]);

  // v0.93.0 (1d §3.6): the preference-store subscription that sent the whole settings object is retired. The
  // preferences store sends the account keys the person changed, through the settings sink installed above.

  // Flush pending writes on beforeunload.
  //
  // v0.42.6 (M3): guard against stale-auth flushes. If session expiry or
  // explicit sign-out fires between handler registration and tab close,
  // `user` is null but `driverRef.current` may still hold a reference whose
  // `uid` is the now-revoked Firebase session. A flush in that window would
  // attempt setDoc with revoked credentials, hit PERMISSION_DENIED, and the
  // error would be swallowed in driver.doSave's catch block — masking a
  // real symptom from observability. Returning early when `user === null`
  // closes the race at the source.
  const handleBeforeUnload = useCallback(() => {
    // Latch the unload flag before flushing so any setDoc rejection raced by
    // the navigation cannot fire a toast in the moments before the JS
    // context is torn down (or, in a SPA-style soft refresh, after it).
    unloadingRef.current = true;
    if (uid === null || !driverRef.current) return;
    driverRef.current.flushPendingSaves();
  }, [uid]);

  useEffect(() => {
    if (!isCloudActive) return;
    // pagehide is the standards-track replacement for beforeunload and is
    // delivered more reliably across browsers — particularly on mobile and
    // in the bfcache path where beforeunload may not fire at all. Listening
    // to both gives us belt-and-suspenders coverage: whichever fires first
    // sets `unloadingRef` and kicks off the pending-save flush.
    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("pagehide", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("pagehide", handleBeforeUnload);
    };
  }, [isCloudActive, handleBeforeUnload]);

  // spert:models-changed: an invitation claimed in this page. The list is loaded again, the list only, from the server
  // (1d §3.7); the account's settings stay as the first load left them.
  const handleModelsChanged = useCallback(() => {
    reloadAccountList().catch((e: unknown) => console.error("spert:models-changed re-fetch failed:", e));
  }, []);

  useEffect(() => {
    if (!INVITATIONS_ENABLED) return;
    window.addEventListener("spert:models-changed", handleModelsChanged);
    return () =>
      window.removeEventListener("spert:models-changed", handleModelsChanged);
  }, [handleModelsChanged]);
}
