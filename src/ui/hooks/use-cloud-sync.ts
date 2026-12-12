// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Cloud sync hook — bridges the Zustand store with Firestore.
 *
 * When cloud mode is active:
 * - Subscribes to the sync bus for store mutations → debounced Firestore writes
 * - Sets up onSnapshot listeners for real-time updates from other clients
 * - Syncs user preferences bidirectionally with Firestore
 * - Flushes pending writes on beforeunload
 *
 * When local-only mode is active, this hook is a no-op.
 */

import { useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { useAuth } from "@ui/providers/AuthProvider";
import { useStorage } from "@ui/providers/StorageProvider";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { toast } from "@ui/hooks/use-notification-store";
import { cloudSyncBus } from "@infrastructure/persistence/sync-bus";
import type { SyncEvent } from "@infrastructure/persistence/sync-bus";
import { FirestoreDriver } from "@infrastructure/firebase/firestore-driver";
import { bumpSimulationGeneration } from "@infrastructure/simulation/simulation-cancellation";
import { INVITATIONS_ENABLED } from "@app/featureFlags";
import type { Unsubscribe } from "firebase/firestore";
import { isLeaving } from "@ui/hooks/leaving-projects";
import { installAccountSettingsSink, installProjectOrderSink } from "@ui/account/sinks";
import { registerSessionSync, releaseSessionSync } from "@ui/account/session/sync-handle";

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
 * WI-117: ends the running session's cloud sync as a sign-out begins. The sign-out cleanup calls it on every
 * sign-out path, before it resets anything: the cleanup then resets the preferences in memory, and the preference
 * subscription below wrote whatever it was handed — so signing out of a cloud session sent the DEFAULT preferences
 * to be saved over the user's own (owner ruling, 2026-10-10). The subscription, and the invitation re-fetch, act
 * only for the session that still holds this handle. The hook's own teardown still runs when the sign-out lands.
 */
export function endCloudSyncForSignOut(): void {
  currentDriver = null;
}

/**
 * WI-113: the cloud loads one session has started and not yet ended — its first load, and a re-fetch each time
 * an invitation is claimed. The cloud data counts as loaded only when none is left (owner ruling, 2026-10-10):
 * with one flag for both, whichever ended first said "loaded" while the other still ran, and an empty Dashboard
 * said "No projects yet." before the invited project arrived. A new object for every session, so a load from a
 * session that has ended can never change the count of the one that replaced it.
 */
interface CloudLoads {
  running: number;
}

/** WI-113: counts one more load in, and returns the call that counts it out (cloudLoadEnd). */
function cloudLoadStarted(loads: CloudLoads): () => void {
  loads.running += 1;
  useProjectStore.getState().setCloudDataLoaded(false);
  return cloudLoadEnd(loads);
}

/**
 * WI-113: the call that counts one load out — once, however often it is made. A load can reach two of its ends: its
 * success callback can throw after counting it out, and its failure callback then counts it out again. The one flag
 * the count replaced took a second "loaded" with no harm; counted out twice, a load would leave the count one below
 * the loads still running, so that the data could count as loaded while a load still ran, and a later load that ran
 * alone would never end the loading.
 */
function cloudLoadEnd(loads: CloudLoads): () => void {
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    loads.running -= 1;
    if (loads.running === 0) useProjectStore.getState().setCloudDataLoaded(true);
  };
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

/**
 * Initialize and manage cloud sync. Call once in the Layout component.
 */
export function useCloudSync(): void {
  const { user } = useAuth();
  const { mode } = useStorage();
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
  // WI-113: the running session's loads (CloudLoads, above); null while cloud sync is off.
  const loadsRef = useRef<CloudLoads | null>(null);
  // WI-113: the user whose cloud session is running — null while none is — and whether an answer of that session, its
  // first load's or a re-fetch's, has filled the project list. Both are read when the session ends (below).
  const sessionUidRef = useRef<string | null>(null);
  const listAnsweredRef = useRef(false);

  const isCloudActive = mode === "cloud" && user !== null;

  // WI-112: the store's copy of isCloudActive — half of the one create gate (`isCloudCreateBlocked`),
  // which code outside React reads too: the sample's build asks it when it lands, on whatever page the
  // user is on by then. A LAYOUT effect, so the store changes in the same commit as the storage mode:
  // no other task — a build landing included — can run in between, and the re-render that greys the
  // controls comes before the screen is painted. (A passive effect would leave a moment between the
  // commit and its effects; no test can see that moment, since act() flushes both kinds.)
  useLayoutEffect(() => {
    useProjectStore.getState().setCloudSyncActive(isCloudActive);
  }, [isCloudActive]);

  // WI-113: no project is on show from the commit that starts a cloud session until its first load ends — not this
  // browser's signed-out projects, nor another user's (owner ruling, 2026-10-16). Before, the list held whatever a page
  // had loaded from this browser, and the first load replaced it — or, when the cloud listed none or the load failed,
  // kept it. Keyed on the session's user, not on cloud sync alone, so that a change of user in this tab clears the
  // first user's projects too. A LAYOUT effect, as the one above: the list is emptied in the commit that starts the
  // session, before any passive effect of that commit reads it. The pages' own loads wait for the first load meanwhile.
  const sessionUid = isCloudActive && user ? user.uid : null;
  useLayoutEffect(() => {
    if (sessionUid !== null) useProjectStore.getState().clearAllData();
  }, [sessionUid]);

  // Get store actions
  const mergeProject = useProjectStore((s) => s.mergeProject);
  const setProjects = useProjectStore((s) => s.setProjects);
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
      const unsub = driver.subscribeToProject(
        projectId,
        (updated) => {
          mergeProject(updated);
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

  // Create/dispose driver when cloud mode or user changes
  useEffect(() => {
    if (isCloudActive && user) {
      const uid = user.uid;
      sessionUidRef.current = uid;
      listAnsweredRef.current = false;
      const driver = new FirestoreDriver(uid);
      // WI-113: no load of this session has failed yet.
      useProjectStore.getState().setCloudLoadFailed(false);
      driver.onSaveError((e) => {
        console.error("Firestore write failed:", e);
        reportCloudSyncError();
      });
      driverRef.current = driver;
      currentDriver = driver;
      let cancelled = false;
      installAccountSinks(driver, (e) => {
        console.error("Firestore write failed:", e);
        reportCloudSyncError();
      });
      initialLoadDoneRef.current = false;
      // v0.93.0 (1d §3.7 rows 4–6): the session's steps flush this driver, hold from its registry, and stop this
      // session's listeners and sends at row 6, before their in-memory reset (this teardown runs later, at the settle).
      registerSessionSync({
        driver,
        stop: () => {
          cancelled = true;
          // The store's sends stop here too: a change landing after row 6 reaches no driver (never the next
          // instance, under whoever is signed in by then).
          if (driverRef.current === driver) driverRef.current = null;
          if (currentDriver === driver) currentDriver = null;
          uninstallAccountSinks();
          cleanupListeners();
        },
      });
      // WI-112: the store's mirror of the ref above, which the UI CAN see — false and true at
      // exactly the ref's four sites, so the greyed-out create controls track this hook's own
      // gate (handleSyncEvent drops every change while the ref is false).
      useProjectStore.getState().setCloudSyncReady(false);
      // Reset the startup grace gate for every (re)initialization of the
      // driver — covers refresh, sign-out/sign-in, and local↔cloud switches.
      errorToastsReadyRef.current = false;
      // Fresh session, fresh future-version dedup state (v0.50.1).
      notifiedFutureVersionIdsRef.current = new Set();
      let graceTimer: ReturnType<typeof setTimeout> | null = null;
      // Mirror initialLoadDoneRef into reactive store state so the UI can
      // gate the file picker on cloud-data hydration (pitfall #88/#89).
      useProjectStore.getState().setCloudDataLoaded(false);
      // WI-113: this session's loads, its first load counted from the start.
      const loads: CloudLoads = { running: 1 };
      loadsRef.current = loads;
      const firstLoadEnded = cloudLoadEnd(loads);
      // 2 s after the initial load settles, allow error toasts. Long enough
      // for write-forward migration saves to complete (or fail and be
      // logged-only); short enough that real connectivity errors during an
      // active session surface promptly.
      const STARTUP_GRACE_MS = 2000;
      const openErrorGate = () => {
        if (cancelled) return;
        graceTimer = setTimeout(() => {
          if (!cancelled) errorToastsReadyRef.current = true;
        }, STARTUP_GRACE_MS);
      };

      // Initial load from Firestore
      driver
        .loadAll()
        .then(async ({ projects: cloudProjects, errors }) => {
          if (cancelled) return;

          // Strip _owner/_members metadata before setting in store, but
          // re-attach `_owner` as the in-memory `owner` field (Lesson 38) so
          // the SharingSection ownership gate can render synchronously without
          // waiting for `getProjectMembers` to resolve.
          const projects = cloudProjects.map(({ _owner, _members, ...project }) => ({
            ...project,
            owner: _owner,
          }));

          // v0.50.1: evict any locally-mirrored copy of a project classified
          // future-version, unconditionally and BEFORE the data-loss guard —
          // this is concrete knowledge about specific ids, not the transient
          // 0-project failure the guard protects against. Without this, the
          // guard branch could leave a stale, fully-editable mirror copy in
          // the store with no listener attached. cancelPendingSave is provably
          // unneeded here (handleSyncEvent drops save events until
          // initialLoadDoneRef flips below, so no timer can be armed) but is
          // kept for symmetry with the models-changed site at zero cost.
          for (const error of errors) {
            if (error.type === "future_version") {
              driverRef.current?.cancelPendingSave(error.projectId);
              removeProjectLocally(error.projectId);
            }
          }

          // Data-loss guard: if the cloud answers with no projects while the list holds some, keep the list. Since
          // WI-113 the list is empty when a session's first load begins (cleared when the session starts; the pages
          // wait), so here it keeps only what has filled the list since — an invitation re-fetch's answer that came
          // first, for one. Reads the POST-eviction list — the eviction above may have shrunk it.
          const localProjects = useProjectStore.getState().projects;
          if (projects.length === 0 && localProjects.length > 0) {
            console.warn(
              `Cloud returned 0 projects but local has ${localProjects.length} — skipping replacement to protect local data`
            );
          } else {
            setProjects(projects);
          }
          listAnsweredRef.current = true;
          // LAST store write for error state on this path: setProjects resets
          // loadErrors wholesale as a side effect, so reporting must follow it.
          useProjectStore.getState().setCloudLoadErrors(errors);

          // v0.93.0 (1d §3.6, E7): the account's settings, read from the server in three states and held in memory.
          // Nothing is filled from this browser (W-S3: `accountCopy` is retired) and nothing is written back.
          const settingsRead = await driver.readSettings();
          if (!cancelled) {
            usePreferencesStore
              .getState()
              .applyAccountSettings(settingsRead.state === "ready" ? settingsRead : { state: "unreachable" });
          }

          // WI-112: a run cleaned up while its preferences were loading — a sign-out, a switch to local
          // storage, a new sign-in — must not mark the load done. By now the ref and both flags below
          // belong to whatever replaced it: flipping them would end a NEW sign-in's first load early.
          if (cancelled) return;

          initialLoadDoneRef.current = true;
          useProjectStore.getState().setCloudSyncReady(true);
          // WI-113: loaded only if no re-fetch is still running.
          firstLoadEnded();

          // Set up real-time listeners for all loaded projects
          if (!cancelled) {
            for (const project of projects) {
              addProjectListener(project.id);
            }
          }
          openErrorGate();
        })
        .catch((e) => {
          if (cancelled) return;
          console.error("Failed to load projects from Firestore:", e);
          initialLoadDoneRef.current = true;
          useProjectStore.getState().setCloudSyncReady(true);
          // Defensive flip-to-true so the UI doesn't wedge on the disabled
          // state after a transient load failure (pitfall #88) — once no
          // re-fetch is still running (WI-113).
          firstLoadEnded();
          // WI-113: the Dashboard says the load failed (owner ruling, 2026-10-16).
          useProjectStore.getState().setCloudLoadFailed(true);
          // 1d §3.6: a failed first load is `unreachable`, settings included.
          usePreferencesStore.getState().applyAccountSettings({ state: "unreachable" });
          openErrorGate();
        });

      return () => {
        cancelled = true;
        releaseSessionSync(driver);
        if (graceTimer) clearTimeout(graceTimer);
        errorToastsReadyRef.current = false;
        // v0.45.3: bump simulation generation BEFORE cancelling pending saves
        // so any worker callback still in flight short-circuits before
        // touching the (about-to-be-cleared) store. Matches the sign-out
        // cleanup registry ordering — the mode-switch path is otherwise
        // identical and deserves the same defense-in-depth guarantee.
        bumpSimulationGeneration();
        // Cancel (not flush) on teardown: if this runs after sign-out,
        // Firebase credentials are already revoked and a flush would
        // trigger PERMISSION_DENIED writes. The registry has already
        // cancelled during the signOut callback; this is a safety net
        // for the mode-switch case where the registry is not invoked.
        driver.cancelPendingSaves();
        driver.dispose();
        driverRef.current = null;
        currentDriver = null;
        uninstallAccountSinks();
        loadsRef.current = null;
        cleanupListeners();
        // v0.50.1: cloud-sourced load errors describe state this client can
        // no longer observe once sync stops — clear them so they don't linger
        // unactionable (Export/Delete are suppressed for future_version) after
        // a sign-out or mode switch. loadProjects() no longer wipes them for
        // us: it preserves the cloud subset by design.
        useProjectStore.getState().setCloudLoadErrors([]);
      };
    } else {
      // Switching to local mode or signing out
      // WI-113: a session that ends while its user is still signed in — a switch to local storage, by "Keep local
      // copy" or "Discard" — loads the list again from the storage now in use, as a sign-out does (StorageProvider). The
      // session emptied the list when it started, and the pages did not load it meanwhile, so without this the
      // Dashboard says "No projects yet." over this browser's copy of the user's projects. Unless an answer of the
      // session filled the list and it still holds projects: that list is the cloud's and this browser's copy of it,
      // and reading it again would drop what lives only in memory — a simulation run's samples, for one. Not at a
      // sign-out (no user here), nor at a change of user (the next session starts instead); a late answer of the ended
      // session is ignored (its `cancelled`, and the re-fetch's handle check), and cloud sync has stopped, so nothing
      // is sent.
      const endedUid = sessionUidRef.current;
      sessionUidRef.current = null;
      const loadAgain =
        endedUid !== null &&
        endedUid === user?.uid &&
        (!listAnsweredRef.current || useProjectStore.getState().projects.length === 0);
      if (driverRef.current) {
        // v0.45.3: see ordering rationale above. Bump before cancelling so
        // an in-flight worker result is dropped before it can write to the
        // store mid-teardown.
        bumpSimulationGeneration();
        driverRef.current.cancelPendingSaves();
        driverRef.current.dispose();
        driverRef.current = null;
        currentDriver = null;
        uninstallAccountSinks();
      }
      initialLoadDoneRef.current = false;
      loadsRef.current = null;
      useProjectStore.getState().setCloudSyncReady(false);
      useProjectStore.getState().setCloudDataLoaded(false);
      cleanupListeners();
      // v0.50.1: idempotent with the cleanup-function clear above; covers the
      // second, distinct point where cloud sync genuinely stops.
      useProjectStore.getState().setCloudLoadErrors([]);
      // WI-113: the session's end ends what its failed loads said.
      useProjectStore.getState().setCloudLoadFailed(false);
      if (loadAgain) useProjectStore.getState().loadProjects();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- user?.uid is the only relevant identity; full user object would cause unnecessary re-runs
  }, [isCloudActive, user?.uid, setProjects, addProjectListener, cleanupListeners, removeProjectLocally]);

  // Subscribe to sync bus events (store → Firestore)
  useEffect(() => {
    if (!isCloudActive) return;

    const handleSyncEvent = (event: SyncEvent) => {
      const driver = driverRef.current;
      if (!driver || !initialLoadDoneRef.current) return;

      const project = getProject(event.projectId);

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
              if (getProject(project.id)) {
                addProjectListener(project.id);
              }
            })
            .catch((e: unknown) => {
              console.error("Failed to create project in Firestore:", e);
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
          driver.remove(event.projectId).catch((e: unknown) => {
            console.error("Failed to delete project from Firestore:", e);
            reportCloudSyncError();
          });
          break;
        }
        case "left": {
          // v0.92.1 (A-01): the user left this shared project (leaveSharedProject has already taken it
          // off the list and cancelled its pending save). Stop its listener, as a delete does, so the
          // user's own loss of access is never reported after the Leave. Nothing is written.
          unsubscribersRef.current.get(event.projectId)?.();
          unsubscribersRef.current.delete(event.projectId);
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
    if (!user || !driverRef.current) return;
    driverRef.current.flushPendingSaves();
  }, [user]);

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

  // spert:models-changed listener — Pattern B re-fetch on successful claim.
  //
  // After AuthProvider's claimPendingInvitations CF call dispatches this event,
  // we re-run loadAll so newly-claimed projects appear in the store without
  // requiring a page reload, then attach a real-time listener for each.
  // Re-attaches `_owner` as `owner` (same pattern as the initial-load path).
  const handleModelsChanged = useCallback(() => {
    const driver = getCloudSyncDriver();
    const loads = loadsRef.current;
    if (!driver || !loads || mode !== "cloud") return;
    // Flip cloudDataLoaded false→true around the refresh so an open import
    // preview re-validates against the post-refresh project list (v8 / v7 C-1).
    // Without this, a peer-driven model refresh leaves the preview silently
    // stale because the cloud-invalidation effect is gated on false→true.
    // WI-113: counted with the session's other loads — true again only when none is left.
    const refetchEnded = cloudLoadStarted(loads);
    driver
      .loadAll()
      .then(({ projects: rawProjects, errors }) => {
        // WI-113: an answer from a session that has ended — a sign-out, a switch to local storage, a new sign-in —
        // changes nothing. The first load stops at the hook's teardown (its `cancelled`); this check stops the
        // re-fetch earlier at a sign-out — at the sign-out cleanup, which lets go of the handle — and at the teardown
        // otherwise. This session's mark is the handle. Without the check the answer replaced the list of whatever
        // came next and rewrote that namespace's index: after a sign-out, this browser's own projects vanished from
        // the Dashboard (owner ruling, 2026-10-10).
        if (getCloudSyncDriver() !== driver) return;
        const projects = rawProjects.map(({ _owner, _members, ...p }) => ({
          ...p,
          owner: _owner,
        }));

        // v0.50.1: evict future-version projects BEFORE the data-loss guard
        // (concrete per-id knowledge, not a transient failure). Unlike the
        // initial-load site, this path runs mid-session with saves live, so a
        // debounced save timer for a just-classified project could be armed —
        // cancel it before it writes the stale copy back.
        for (const error of errors) {
          if (error.type === "future_version") {
            driverRef.current?.cancelPendingSave(error.projectId);
            removeProjectLocally(error.projectId);
          }
        }

        // v0.47.0 (I1-1): data-loss guard — mirrors the same protection in the
        // initial loadAll() path. If a transient backend issue returns 0 projects,
        // do not wipe the in-memory project list the user is actively working
        // with. Reads the POST-eviction list.
        const localProjects = useProjectStore.getState().projects;
        // WI-113: this re-fetch began after its invitation was claimed, so its answer is the cloud's whole list and no
        // earlier failure of this session stands. (The first load's answer clears nothing: it began before any claim.)
        useProjectStore.getState().setCloudLoadFailed(false);
        listAnsweredRef.current = true;
        if (projects.length === 0 && localProjects.length > 0) {
          console.warn(
            `spert:models-changed returned 0 projects but local has ${localProjects.length} — skipping replacement to protect in-memory data`
          );
          // Both exits report errors; setProjects never ran on this one.
          useProjectStore.getState().setCloudLoadErrors(errors);
          refetchEnded();
          return;
        }
        setProjects(projects);
        // After setProjects specifically — it resets loadErrors on write.
        useProjectStore.getState().setCloudLoadErrors(errors);
        for (const project of projects) {
          // Idempotent — unsubscribersRef.has() guards re-subscription.
          addProjectListener(project.id);
        }
        refetchEnded();
      })
      .catch((err) => {
        // WI-113: a failure from an ended session must not mark the NEXT session's data loaded.
        if (getCloudSyncDriver() !== driver) return;
        console.error("spert:models-changed re-fetch failed:", err);
        // Defensive flip-to-true so the UI doesn't wedge on the disabled state
        // — once no other load is still running (WI-113).
        refetchEnded();
        // WI-113: the Dashboard says the load failed (owner ruling, 2026-10-16).
        useProjectStore.getState().setCloudLoadFailed(true);
      });
  }, [mode, addProjectListener, setProjects, removeProjectLocally]);

  useEffect(() => {
    if (!INVITATIONS_ENABLED) return;
    window.addEventListener("spert:models-changed", handleModelsChanged);
    return () =>
      window.removeEventListener("spert:models-changed", handleModelsChanged);
  }, [handleModelsChanged]);
}
