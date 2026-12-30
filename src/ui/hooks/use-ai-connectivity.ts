// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useEffect, useRef, useCallback, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import {
  doc,
  onSnapshot,
  updateDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
  getDocFromServer,
} from "firebase/firestore";
import type {
  QuerySnapshot,
  DocumentData,
  DocumentSnapshot,
  DocumentChange,
  DocumentReference,
  FirestoreError,
  Firestore,
} from "firebase/firestore";
import { db, isFirebaseAvailable, } from "@infrastructure/firebase/firebase";
import { sanitizeForFirestore } from "@infrastructure/firebase/firestore-sanitize";
import { APP_VERSION } from "@app/constants";
import { useToday } from "@ui/hooks/use-today";
import type { Project, Calendar } from "@domain/models/types";
import type { WorkCalendar } from "@core/calendar/work-calendar";
import type { AiOp, AiBatchContext, AiOpResult } from "@app/api/ai-batch-service";
import { formatDateISO } from "@core/calendar/calendar";
import {
  buildProjectSnapshot,
  truncateSnapshotToBudget,
  ScenarioScheduleCache,
} from "@app/api/ai-snapshot-service";
import {
  AI_SESSION_ID_KEY,
  AI_CONSENT_KEY,
  AI_CONSENT_VERSION,
  AI_SESSIONS_COL,
  SCHEDULER_APP_ID,
} from "@app/ai-connectivity-constants";
import {
  getLastSeq,
  setLastSeq,
  clearLastSeq,
  safeParseConsent,
  buildOpsQuery,
  storedSessionMatchesProject,
  opsTargetWrongProject,
  opCreatedOn,
  isSessionInUse,
  changesWaiting,
  earlierSessionNotice,
} from "./ai-connectivity-utils";
import { holdSessionLock, queryLockedNames, sessionLockName } from "./ai-session-lock";
import { discardAiSession, endEarlierAiSession } from "@app/ai-session-teardown";
import {
  isRecordedCreation,
  readAiSessionRecord,
  storeAiSessionRecord,
  type AiSessionRecord,
} from "@app/ai-session-record";
import {
  dropMissingSession,
  markSessionEnding,
  markSessionLive,
  noteSession,
  noteStoredSession,
  openSessionState,
} from "@app/ai-open-sessions";
import { registerAiDrain } from "@ui/account/session/ai-drain";
import { sessionGeneration } from "@ui/account/session/session-end";
import type { CodeUse } from "@ui/components/ConnectAI/code-used-line";

// ── Public types ────────────────────────────────────────────────────────────
export interface AiSessionState {
  sessionActive: boolean;
  aiConnected: boolean;
  consentRead: boolean;
  sessionId: string | null;
  /**
   * v0.91.0: the panel's one line when this session replaced a stored session for another project
   * (`earlierSessionNotice`), shown until the panel closes or the session ends; null otherwise.
   */
  notice: string | null;
  /**
   * v0.94.0: that an AI assistant used this session's code, and when, for the panel's line. It stays until the session
   * ends or the next use replaces it, whether the panel is open or not; absent or null when no use is known.
   */
  codeUsed?: CodeUse | null;
}

export interface UseAiConnectivityParams {
  project: Project | null;
  activeScenarioId: string | null;
  workCalendar: WorkCalendar | Calendar | undefined;
  applyAiBatch: (projectId: string, ops: AiOp[], openScenarioId: string | null, ctx?: AiBatchContext) => AiOpResult[];
  clearAiUndoFrame: (projectId: string) => void;
  /** Provenance feed sink — called with the per-op results after each drain. */
  onResults?: (results: AiOpResult[]) => void;
  /** v0.91.0: a project's name by id, so the panel can name the earlier session's project. */
  projectName?: (projectId: string) => string | undefined;
}

export interface UseAiConnectivityResult {
  sessionState: AiSessionState;
  startSession: (consentRead: boolean) => Promise<boolean>;
  stopSession: () => Promise<void>;
  changePermissions: (consentRead: boolean) => Promise<boolean>;
  /** v0.91.0: forget the panel's line (the panel closed). */
  clearNotice: () => void;
}

// ── Module-level pure helpers ────────────────────────────────────────────────

interface RawOpDoc {
  seq: number;
  op: string;
  payload: unknown;
  /** WI-150 release C (R4): the local date of the op's server `createdAt`, when it has one. */
  createdOn?: string;
}

function readOpDocs(changes: Array<DocumentChange<DocumentData>>): RawOpDoc[] {
  return changes
    .filter((c) => c.type === "added")
    .map((c) => ({
      seq: c.doc.data().seq as number,
      op: c.doc.data().op as string,
      payload: c.doc.data().payload as unknown,
      createdOn: opCreatedOn(c.doc.data().createdAt),
    }))
    .sort((a, b) => a.seq - b.seq);
}

function computeAiConnected(data: DocumentData): boolean {
  const aiLastSeen = (data.aiLastSeenAt as { toDate?: () => Date } | null)?.toDate?.();
  return !!aiLastSeen && Date.now() - aiLastSeen.getTime() < 90_000;
}

/** The mark each use of a code leaves on the session's document. Compared in memory only; never logged or stored. */
function claimMark(data: DocumentData | undefined): string | null {
  const mark = data?.tokenHash as unknown;
  return typeof mark === "string" && mark !== "" ? mark : null;
}

/** True when the document shows a use of the code that `seen` does not know yet; `seen` then holds it. */
function isNewCodeUse(seen: { current: string | null }, data: DocumentData): boolean {
  const mark = claimMark(data);
  if (mark === null || mark === seen.current) return false;
  seen.current = mark;
  return true;
}

function sevenDaysOut(): Date {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
}

function writeConsentLocal(read: boolean): void {
  localStorage.setItem(
    AI_CONSENT_KEY,
    JSON.stringify({ version: AI_CONSENT_VERSION, date: new Date().toISOString(), write: true, read })
  );
}

/** The stored session as `startSession` found it (v0.91.0 adds the two fields the earlier-session check reads). */
interface ResolvedSession {
  sessionId: string;
  prevConsentRead: boolean | null;
  openProductId: string | null;
  /** The last heartbeat of whichever tab ran the session; null for a fresh id. */
  browserConnectedAt: Date | null;
  /** The relay's op counter for the session; 0 for a fresh id. */
  lastSeq: number;
  /** v0.94.0: `claimMark` of the document as it was read; null for a fresh id. */
  claimMark: string | null;
}

function freshSession(): ResolvedSession {
  return {
    sessionId: crypto.randomUUID(),
    prevConsentRead: null,
    openProductId: null,
    browserConnectedAt: null,
    lastSeq: 0,
    claimMark: null,
  };
}

/**
 * The CURRENT Firestore instance, read at the moment of use (v0.93.0, ACCT26): `db` is a live binding that
 * `replaceFirestore()` swaps at a sign-out, so it is never captured into a variable or a parameter held across an
 * `await` (ACCOUNT-CONTRACT §8 step 2). Throws when Firebase is not configured; every caller is inside a `try`.
 */
function currentDb(): Firestore {
  if (!db) throw new Error("Firestore not initialized");
  return db;
}

/** The session's Read-mode snapshot document, on the current instance. */
function snapshotDocRef(sessionId: string): DocumentReference {
  return doc(currentDb(), AI_SESSIONS_COL, sessionId, "snapshot", "current");
}

/**
 * Resolve which session id to use: resume a live stored session, or mint a new
 * one. Returns `null` only on a hard read failure (caller aborts start): that is neither a match nor a refusal,
 * so nothing is ended or forgotten.
 *
 * Only a session this browser created is carried on with: its document's server `createdAt` must equal the recorded
 * one. That is asked before anything else is read from the document. Any other session, one with no record included,
 * is discarded silently and a new one is started.
 */
async function resolveSessionId(
  storedId: string | null
): Promise<ResolvedSession | null> {
  // An id that is already being ended is not carried on with.
  if (!storedId || openSessionState(storedId) === "ending") return freshSession();
  try {
    const snap = await getDocFromServer(doc(currentDb(), AI_SESSIONS_COL, storedId));
    if (!snap.exists()) {
      dropMissingSession(storedId);
      clearLastSeq(storedId);
      return freshSession();
    }
    const d = snap.data();
    const record = readAiSessionRecord(storedId);
    if (!record || !isRecordedCreation(record, d.createdAt)) {
      discardAiSession(storedId);
      return freshSession();
    }
    const storedExp = (d.expiresAt as { toDate?: () => Date } | undefined)?.toDate?.();
    if (storedExp && storedExp < new Date()) {
      clearLastSeq(storedId);
      return freshSession();
    }
    return {
      sessionId: storedId,
      prevConsentRead: (d.consentRead as boolean) ?? false,
      openProductId: (d.openProductId as string) ?? null,
      browserConnectedAt: (d.browserConnectedAt as { toDate?: () => Date } | undefined)?.toDate?.() ?? null,
      lastSeq: typeof d.lastSeq === "number" ? d.lastSeq : 0,
      claimMark: claimMark(d),
    };
  } catch (err) {
    console.error("[AI] Session check failed:", err);
    return null;
  }
}

/**
 * v0.91.0 (owner's decision D2, 2026-11-29): Connect AI is starting in a different project from the stored
 * session's. End that earlier session on the server, and with it its Read Mode snapshot and queued edits,
 * unless another tab still holds it (`ai-session-lock`), and return the panel's line. The teardown is not
 * awaited; one that fails is tried again later (`endEarlierAiSession`). An ended session's seq cursor is cleared
 * here, after it said whether the AI sent changes this browser never applied; a session still in use keeps its
 * cursor, which its own tab reads when its listener starts again.
 */
async function endEarlierSession(
  earlier: ResolvedSession,
  openName: string,
  projectName: ((projectId: string) => string | undefined) | undefined
): Promise<string | null> {
  const waiting = changesWaiting(earlier.lastSeq, getLastSeq(earlier.sessionId));
  const held = await queryLockedNames();
  const inUse = isSessionInUse(
    held ? held.has(sessionLockName(earlier.sessionId)) : null,
    earlier.browserConnectedAt,
    new Date()
  );
  if (!inUse) {
    void endEarlierAiSession(earlier.sessionId);
    clearLastSeq(earlier.sessionId);
  }
  const earlierName = earlier.openProductId ? projectName?.(earlier.openProductId) : undefined;
  return earlierSessionNotice(earlierName, openName, inUse, waiting);
}

/**
 * Record the session just created, by the `createdAt` the server gave it, so a later start can carry on with it. A
 * failed read records nothing: the session works now and is not resumed later. Returns false when the stored id is
 * gone, because the person signed out while this was read: the new session is then discarded and the start stops.
 */
async function recordCreatedSession(sessionId: string): Promise<boolean> {
  let createdAt: unknown = null;
  try {
    const snap = await getDocFromServer(doc(currentDb(), AI_SESSIONS_COL, sessionId));
    createdAt = snap.data()?.createdAt;
  } catch (err) {
    console.warn("[AI] The new session could not be recorded; it will not be resumed later:", err);
  }
  const storedId = localStorage.getItem(AI_SESSION_ID_KEY);
  if (storedId === null) {
    discardAiSession(sessionId);
    return false;
  }
  if (storedId === sessionId) storeAiSessionRecord(sessionId, createdAt);
  return true;
}

async function createFreshSession(
  sessionId: string,
  consentRead: boolean,
  projectId: string
): Promise<boolean> {
  setLastSeq(sessionId, 0);
  try {
    await setDoc(doc(currentDb(), AI_SESSIONS_COL, sessionId), {
      createdAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
      expiresAt: sevenDaysOut(),
      browserConnectedAt: serverTimestamp(),
      openProductId: projectId,
      consentWrite: true,
      consentRead,
      lastSeq: 0,
      appVersion: APP_VERSION,
      appId: SCHEDULER_APP_ID,
      // aiLastSeenAt intentionally OMITTED: MCP-server-owned. Including it fails
      // the Firestore create rule's hasOnly check.
    });
  } catch (err) {
    console.error("[AI] Session creation failed:", err);
    markSessionEnding(sessionId); // nothing will use it: the next load makes sure of it
    return false;
  }
  return recordCreatedSession(sessionId);
}

type ResumeResult = "ok" | "abort" | "recreate";

// A4: a failed consent UPGRADE (off → Read) left the server at consentRead:false
// while startSession optimistically set local state to true. Revert local consent
// and drop any snapshot ref so the UI can't claim Read Mode is on while the server
// disagrees. Symmetric with the downgrade-failure branch below.
function revertConsentUpgrade(snapshotRef: DocumentReference, err: unknown): "abort" {
  writeConsentLocal(false);
  deleteDoc(snapshotRef).catch(() => {});
  console.error("[AI] Consent upgrade write failed; aborting resume:", err);
  return "abort";
}

async function resumeSession(
  sessionId: string,
  consentRead: boolean,
  prevConsentRead: boolean,
  projectId: string
): Promise<ResumeResult> {
  try {
    await updateDoc(doc(currentDb(), AI_SESSIONS_COL, sessionId), {
      consentRead,
      openProductId: projectId,
      lastActiveAt: serverTimestamp(),
      browserConnectedAt: serverTimestamp(),
      expiresAt: sevenDaysOut(),
    });
    if (prevConsentRead && !consentRead) {
      deleteDoc(snapshotDocRef(sessionId)).catch(() => {});
    }
    return "ok";
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "not-found" || code === "permission-denied") {
      clearLastSeq(sessionId);
      return "recreate";
    }
    if (prevConsentRead && !consentRead) {
      // AI-6 (v0.79.x audit): a Read → off downgrade failed transiently. Keep the user's CHOICE
      // locally (read:false). The pre-fix code wrote read:TRUE (the server's stale state), so the
      // next Connect silently resumed with Read ON, skipping the consent window — fail-OPEN, the
      // opposite of the user's last choice. The snapshot is deleted here, so even if the server's
      // consentRead lingers true until the session self-heals on the next resume, the AI has nothing
      // to read.
      writeConsentLocal(false);
      deleteDoc(snapshotDocRef(sessionId)).catch(() => {});
      console.error("[AI] Consent downgrade write failed; kept Read off and aborted resume:", err);
      return "abort";
    }
    if (!prevConsentRead && consentRead) {
      // Privilege upgrade (off → Read) failed transiently — symmetric revert.
      return revertConsentUpgrade(snapshotDocRef(sessionId), err);
    }
    console.error("[AI] Resume reconciliation failed; proceeding:", err);
    return "ok";
  }
}

/**
 * Make this the browser's stored session id. The order is what keeps every session named: whatever id is stored now
 * gets its key (another tab may have stored it a moment ago), then this one gets its own, read back, and only then is
 * the stored id replaced; the session is created after that. False when the browser did not store the key: nothing is
 * replaced, and the start stops.
 */
function takeStoredId(sessionId: string, consentRead: boolean): boolean {
  noteStoredSession();
  if (!noteSession(sessionId)) {
    console.error("[AI] This browser did not store the new session; Connect AI was not started.");
    return false;
  }
  localStorage.setItem(AI_SESSION_ID_KEY, sessionId);
  writeConsentLocal(consentRead);
  return true;
}

interface StartContext {
  consentRead: boolean;
  project: Project;
  projectName: ((projectId: string) => string | undefined) | undefined;
  /** The id this tab is starting, each time it changes. */
  onSessionId: (sessionId: string) => void;
  /** The last change already applied, before the session's first snapshot is written. */
  onApplied: (seq: number) => void;
}

/** Carry on with the resolved session, or create one. Null when the start is given up. */
async function establishSession(
  resolved: ResolvedSession,
  { consentRead, project, projectName, onSessionId, onApplied }: StartContext,
): Promise<{ sessionId: string; notice: string | null } | null> {
  let { sessionId, prevConsentRead } = resolved;
  const take = (id: string): boolean => {
    if (!takeStoredId(id, consentRead)) return false;
    sessionId = id;
    onSessionId(id);
    return true;
  };
  if (!take(sessionId)) return null;

  // AI-4: a stored session may only resume into the project it was opened for.
  // If it was opened for a different project, recreate instead — otherwise its
  // queued edits would drain into whatever is open now (the documented "on
  // resume" path). The fresh-session branch below re-binds openProductId here.
  // v0.91.0: and the earlier session is ended unless another tab still holds it.
  let notice: string | null = null;
  if (prevConsentRead !== null && !storedSessionMatchesProject(resolved.openProductId, project.id)) {
    notice = await endEarlierSession(resolved, project.name, projectName);
    if (!take(crypto.randomUUID())) return null;
    prevConsentRead = null;
  }

  if (prevConsentRead !== null) {
    // Resuming a live session (e.g. after a page reload): seed asOfSeq from
    // the persisted per-session cursor so the first snapshot written doesn't
    // regress to 0 — the server-side snapshot may already carry the higher
    // value from before the reload. The fresh/recreate path below re-zeroes.
    onApplied(getLastSeq(sessionId));
    const outcome = await resumeSession(sessionId, consentRead, prevConsentRead, project.id);
    if (outcome === "ok") return { sessionId, notice };
    if (outcome === "abort" || !take(crypto.randomUUID())) return null;
  }
  onApplied(0);
  return (await createFreshSession(sessionId, consentRead, project.id)) ? { sessionId, notice } : null;
}

type MutRef<T> = { current: T };

/**
 * Schedule a 5s-delayed listener re-subscribe after a transient Firestore
 * error. Extracted to module scope so its nested timer/updater closures don't
 * push the hook's error handlers past the max function-nesting depth.
 */
function scheduleListenerRetry(
  timerRef: MutRef<ReturnType<typeof setTimeout> | null>,
  activeSessionIdRef: MutRef<string | null>,
  resubscribeRef: MutRef<((sessionId: string) => void) | null>,
  sessionId: string,
  setSessionState: Dispatch<SetStateAction<AiSessionState>>
): void {
  timerRef.current = setTimeout(() => {
    timerRef.current = null;
    if (activeSessionIdRef.current !== sessionId || !db) return;
    resubscribeRef.current?.(sessionId);
    setSessionState((prev) => ({ ...prev, sessionActive: true }));
  }, 5_000);
}

// ── Hook ─────────────────────────────────────────────────────────────────────
export function useAiConnectivity(params: UseAiConnectivityParams): UseAiConnectivityResult {
  const { project, activeScenarioId, workCalendar, applyAiBatch, clearAiUndoFrame, onResults, projectName } = params;

  const [sessionState, setSessionState] = useState<AiSessionState>({
    sessionActive: false,
    aiConnected: false,
    consentRead: false,
    sessionId: null,
    notice: null,
  });

  // Live inputs mirrored into refs so the stable callbacks read current values.
  const productRef = useRef<Project | null>(project);
  const activeScenarioIdRef = useRef<string | null>(activeScenarioId);
  const workCalendarRef = useRef<WorkCalendar | Calendar | undefined>(workCalendar);
  // WI-154 (Review 36, G1): today, which a scenario with a recorded start schedules unstarted work
  // from — so a new day is a new snapshot, as the page's own schedule is.
  const today = useToday();
  const todayRef = useRef(today);
  const applyAiBatchRef = useRef(applyAiBatch);
  const clearAiUndoFrameRef = useRef(clearAiUndoFrame);
  const onResultsRef = useRef(onResults);
  const projectNameRef = useRef(projectName);
  // v0.91.0: releases this tab's Web Lock on the live session (ai-session-lock), so another tab's
  // Connect AI start can tell this session is still in use.
  const releaseLockRef = useRef<(() => void) | null>(null);
  const consentReadRef = useRef(false);
  const lastAppliedSeqRef = useRef(0);
  const cacheRef = useRef<ScenarioScheduleCache | null>(null);
  // The project the live session was started in, and stays with until it ends here, whatever project is open. Its
  // copy, its changes and its undo step are this project's only (AI-4).
  const boundProjectIdRef = useRef<string | null>(null);
  // The live session's record, which its document is compared with; null when its create could not be recorded.
  const recordRef = useRef<AiSessionRecord | null>(null);
  // v0.94.0: the last use of the code this tab knows of. Set at each start, before the listener, and kept when the
  // listener reconnects, so a use in between is still seen as new.
  const claimMarkRef = useRef<string | null>(null);

  // Firestore listener + timer handles.
  const opsUnsubRef = useRef<(() => void) | null>(null);
  const sessionUnsubRef = useRef<(() => void) | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const snapshotTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeSessionIdRef = useRef<string | null>(null);
  const startSessionInFlightRef = useRef(false);
  // False once the page has gone: a start still running then does not go live.
  const mountedRef = useRef(false);
  // onError retries delegate through refs to avoid self-referential useCallback.
  const resubscribeOpsRef = useRef<((sessionId: string) => void) | null>(null);
  const resubscribeSessionRef = useRef<((sessionId: string) => void) | null>(null);
  const retryTimerOpsRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerSessionRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const opRetryCountRef = useRef(0);
  const sessionRetryCountRef = useRef(0);

  useEffect(() => { productRef.current = project; }, [project]);
  useEffect(() => { activeScenarioIdRef.current = activeScenarioId; }, [activeScenarioId]);
  useEffect(() => { workCalendarRef.current = workCalendar; }, [workCalendar]);
  useEffect(() => { todayRef.current = today; }, [today]);
  useEffect(() => { applyAiBatchRef.current = applyAiBatch; }, [applyAiBatch]);
  useEffect(() => { clearAiUndoFrameRef.current = clearAiUndoFrame; }, [clearAiUndoFrame]);
  useEffect(() => { onResultsRef.current = onResults; }, [onResults]);
  useEffect(() => { projectNameRef.current = projectName; }, [projectName]);
  useEffect(() => { consentReadRef.current = sessionState.consentRead; }, [sessionState.consentRead]);

  // ── localTeardown ────────────────────────────────────────────────────────
  const localTeardown = useCallback(() => {
    opsUnsubRef.current?.(); opsUnsubRef.current = null;
    sessionUnsubRef.current?.(); sessionUnsubRef.current = null;
    if (heartbeatRef.current) { clearInterval(heartbeatRef.current); heartbeatRef.current = null; }
    if (snapshotTimerRef.current) { clearTimeout(snapshotTimerRef.current); snapshotTimerRef.current = null; }
    if (retryTimerOpsRef.current) { clearTimeout(retryTimerOpsRef.current); retryTimerOpsRef.current = null; }
    if (retryTimerSessionRef.current) { clearTimeout(retryTimerSessionRef.current); retryTimerSessionRef.current = null; }
    // §4.4 site 3: end any AI undo frame of the session's own project, so a re-pairing
    // opens a fresh frame instead of extending a torn-down one.
    const pid = boundProjectIdRef.current;
    if (pid) clearAiUndoFrameRef.current?.(pid);
    releaseLockRef.current?.(); releaseLockRef.current = null;
    activeSessionIdRef.current = null;
    boundProjectIdRef.current = null;
    recordRef.current = null;
    claimMarkRef.current = null;
    opRetryCountRef.current = 0;
    sessionRetryCountRef.current = 0;
  }, []);

  // ── Snapshot writer (sanitize body, THEN attach sentinels) ─────────────────
  const writeSnapshot = useCallback(() => {
    const project = productRef.current;
    const sessionId = activeSessionIdRef.current;
    if (!db || !project || !sessionId) return;
    if (project.id !== boundProjectIdRef.current) return; // the session's copy is its own project's
    if (!consentReadRef.current) return; // Read Mode gate
    if (!cacheRef.current) cacheRef.current = new ScenarioScheduleCache();
    const full = buildProjectSnapshot(
      project,
      workCalendarRef.current,
      activeScenarioIdRef.current,
      lastAppliedSeqRef.current,
      cacheRef.current,
      todayRef.current,
    );
    const body = sanitizeForFirestore(truncateSnapshotToBudget(full));
    const byteSize = new TextEncoder().encode(JSON.stringify(body)).length;
    if (byteSize > 900_000) {
      console.warn("[AI] Snapshot exceeds 900 KB — skipping.");
      return;
    }
    // sanitizeForFirestore ran over the body ONLY; the serverTimestamp()/
    // expiresAt sentinels are attached to the top-level payload here, never
    // recursed through the sanitizer (which would flatten a FieldValue).
    setDoc(doc(db, AI_SESSIONS_COL, sessionId, "snapshot", "current"), {
      project: body,
      updatedAt: serverTimestamp(),
      expiresAt: sevenDaysOut(),
    }).catch((err) => console.error("[AI] Snapshot write failed:", err));
  }, []);

  const scheduleSnapshot = useCallback(() => {
    if (snapshotTimerRef.current) clearTimeout(snapshotTimerRef.current);
    snapshotTimerRef.current = setTimeout(writeSnapshot, 2000);
  }, [writeSnapshot]);

  // Reactive snapshot refresh on any snapshot input change: project edits
  // (human or applied AI batch), the open scenario, the assembled work
  // calendar (global work week / holidays live in preferences, so they change
  // without changing `project`), or the day (WI-154: at local midnight).
  // writeSnapshot reads them via refs; this effect is the only thing that
  // schedules the rewrite.
  useEffect(() => {
    if (!sessionState.sessionActive || !sessionState.consentRead) return;
    scheduleSnapshot();
  }, [project, activeScenarioId, workCalendar, today, sessionState.sessionActive, sessionState.consentRead, scheduleSnapshot]);

  // ── Op listener handlers ───────────────────────────────────────────────────
  const makeOpHandlers = useCallback((sessionId: string) => {
    const onNext = (snapshot: QuerySnapshot<DocumentData>) => {
      opRetryCountRef.current = 0;
      const candidates = readOpDocs(snapshot.docChanges());
      const current = productRef.current;
      if (!current || !candidates.length) return;
      // AI-4: reject a batch whose open project no longer matches the project this
      // session was bound to — the queued edits were authored for the bound
      // project and must not drain into whatever is open now. Left unconsumed (no
      // floor advance), so a correct re-subscribe on the bound project can still
      // apply them.
      if (opsTargetWrongProject(boundProjectIdRef.current, current.id)) {
        console.warn(
          `[AI] Ignored ${candidates.length} op(s): session bound to ${boundProjectIdRef.current}, open project is ${current.id}.`,
        );
        return;
      }
      // The larger of the two: another tab, one on an older build for example, can have cleared the stored cursor.
      const floor = Math.max(getLastSeq(sessionId), lastAppliedSeqRef.current);
      const toProcess = candidates.filter((o) => o.seq > floor);
      if (!toProcess.length) return;
      // Raw op docs are validated inside applyAiBatch (schemas + unknown_op), so
      // the cast is safe — malformed ops resolve to a skipped outcome.
      const ops = toProcess.map((o) => ({ seq: o.seq, op: o.op, payload: o.payload, createdOn: o.createdOn })) as unknown as AiOp[];
      // WI-150 release C: today read from this browser's clock NOW (the bound on a recorded date,
      // as the grid reads it), and the project's work calendar as the page assembles it.
      const results = applyAiBatchRef.current(current.id, ops, activeScenarioIdRef.current, {
        today: formatDateISO(new Date()),
        calendar: workCalendarRef.current,
      });
      const maxSeq = toProcess[toProcess.length - 1]!.seq;
      setLastSeq(sessionId, maxSeq);
      lastAppliedSeqRef.current = Math.max(lastAppliedSeqRef.current, maxSeq);
      onResultsRef.current?.(results);
      // Imperative: fires for every drained batch, even an all-skipped one, so
      // asOfSeq (= lastAppliedSeqRef) advances in the next snapshot write.
      scheduleSnapshot();
    };
    const onError = (err: FirestoreError) => {
      console.error("[AI] Op listener error:", err);
      setSessionState((prev) => ({ ...prev, sessionActive: false }));
      opRetryCountRef.current++;
      if (opRetryCountRef.current >= 3) {
        console.warn("[AI] Op listener: 3 consecutive errors; giving up.");
        localTeardown();
        return;
      }
      scheduleListenerRetry(retryTimerOpsRef, activeSessionIdRef, resubscribeOpsRef, sessionId, setSessionState);
    };
    return { onNext, onError };
  }, [scheduleSnapshot, localTeardown]);

  // ── Session doc listener handlers ──────────────────────────────────────────
  // Attach only after the acknowledged create: before that, this browser's own `createdAt` is null once.
  const makeSessionHandlers = useCallback((sessionId: string) => {
    const onNext = (snap: DocumentSnapshot) => {
      const record = recordRef.current;
      const replaced =
        snap.exists() && record?.id === sessionId && !isRecordedCreation(record, snap.data()?.createdAt);
      // The document at this id is no longer the one this browser created: end here, and discard it.
      if (replaced) discardAiSession(sessionId);
      // A cached "not there" is no answer: the session may be live, and its key stays.
      if (!snap.exists() && snap.metadata?.fromCache === false) dropMissingSession(sessionId);
      if (replaced || !snap.exists()) {
        localTeardown();
        setSessionState({ sessionActive: false, aiConnected: false, consentRead: false, sessionId: null, notice: null });
        return;
      }
      sessionRetryCountRef.current = 0;
      const data = snap.data()!;
      const aiConnected = computeAiConnected(data);
      const codeUse = isNewCodeUse(claimMarkRef, data) ? { codeUsed: { at: new Date() } } : {};
      setSessionState((prev) => ({ ...prev, aiConnected, ...codeUse }));
    };
    const onError = (err: FirestoreError) => {
      console.error("[AI] Session listener error:", err);
      setSessionState((prev) => ({ ...prev, sessionActive: false }));
      sessionRetryCountRef.current++;
      if (sessionRetryCountRef.current >= 3) {
        console.warn("[AI] Session listener: 3 consecutive errors; giving up.");
        localTeardown();
        return;
      }
      scheduleListenerRetry(retryTimerSessionRef, activeSessionIdRef, resubscribeSessionRef, sessionId, setSessionState);
    };
    return { onNext, onError };
  }, [localTeardown]);

  const resubscribeOps = useCallback((sessionId: string) => {
    if (!db) return;
    opsUnsubRef.current?.();
    const { onNext, onError } = makeOpHandlers(sessionId);
    opsUnsubRef.current = onSnapshot(buildOpsQuery(sessionId, getLastSeq(sessionId)), onNext, onError);
  }, [makeOpHandlers]);

  const resubscribeSession = useCallback((sessionId: string) => {
    if (!db) return;
    sessionUnsubRef.current?.();
    const { onNext, onError } = makeSessionHandlers(sessionId);
    sessionUnsubRef.current = onSnapshot(doc(db, AI_SESSIONS_COL, sessionId), onNext, onError);
  }, [makeSessionHandlers]);

  useEffect(() => { resubscribeOpsRef.current = resubscribeOps; }, [resubscribeOps]);

  // v0.93.0 (ACCT26; design 1d §3.7 rows 2 and 5): a sign-out stops the op drain before its flush, and "Stay signed
  // in" restarts it from the stored cursor, for the session that is still this hook's.
  useEffect(() => {
    registerAiDrain({
      stop: () => {
        opsUnsubRef.current?.(); opsUnsubRef.current = null;
        if (retryTimerOpsRef.current) { clearTimeout(retryTimerOpsRef.current); retryTimerOpsRef.current = null; }
        return activeSessionIdRef.current;
      },
      restart: (sessionId) => {
        if (activeSessionIdRef.current === sessionId) resubscribeOpsRef.current?.(sessionId);
      },
    });
    return () => registerAiDrain(null);
  }, []);
  useEffect(() => { resubscribeSessionRef.current = resubscribeSession; }, [resubscribeSession]);

  // ── Heartbeat ──────────────────────────────────────────────────────────────
  // It never names a project: `openProductId` is written when the session is created and, the same, when it is carried
  // on with, so the session is for one project from start to end. The same holds for `onVisible` below.
  const startHeartbeat = useCallback((sessionId: string) => {
    if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    const fire = async () => {
      if (!db || activeSessionIdRef.current !== sessionId) return;
      try {
        await updateDoc(doc(db, AI_SESSIONS_COL, sessionId), {
          browserConnectedAt: serverTimestamp(),
          lastActiveAt: serverTimestamp(),
          expiresAt: sevenDaysOut(),
        });
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code === "not-found" || code === "permission-denied") {
          if (heartbeatRef.current) clearInterval(heartbeatRef.current);
          heartbeatRef.current = null;
          setSessionState((prev) => ({ ...prev, sessionActive: false }));
        }
        console.error("[AI] Heartbeat error:", err);
      }
    };
    fire();
    heartbeatRef.current = setInterval(fire, 30_000);
  }, []);

  useEffect(() => {
    const onVisible = () => {
      if (!document.hidden && activeSessionIdRef.current && db) {
        updateDoc(doc(db, AI_SESSIONS_COL, activeSessionIdRef.current), {
          browserConnectedAt: serverTimestamp(),
        }).catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  // ── Start session ──────────────────────────────────────────────────────────
  const startSession = useCallback(async (consentRead: boolean): Promise<boolean> => {
    if (!db || !isFirebaseAvailable || !project) return false;
    if (startSessionInFlightRef.current) return false;
    startSessionInFlightRef.current = true;
    try {
      const resolved = await resolveSessionId(localStorage.getItem(AI_SESSION_ID_KEY));
      if (!resolved) return false;
      const started = await establishSession(resolved, {
        consentRead,
        project,
        projectName: projectNameRef.current,
        onSessionId: (id) => {
          activeSessionIdRef.current = id;
          recordRef.current = readAiSessionRecord(id);
        },
        onApplied: (seq) => { lastAppliedSeqRef.current = seq; },
      });
      if (!started) { activeSessionIdRef.current = null; return false; }
      const { sessionId, notice } = started;
      // Ended meanwhile (a sign-out in another tab, for example): it does not go live.
      if (!markSessionLive(sessionId)) {
        discardAiSession(sessionId);
        activeSessionIdRef.current = null;
        return false;
      }
      // The page went while this ran: the session stays on the relay with its project, as it does whenever the page is
      // left, and Connect AI there carries on with it.
      if (!mountedRef.current) {
        activeSessionIdRef.current = null;
        recordRef.current = null;
        return false;
      }
      recordRef.current = readAiSessionRecord(sessionId);
      // v0.94.0: a session carried on with may have had its code used before this tab was listening: said without a
      // time. Taken from the server read above, never from the listener's first snapshot, which cannot tell the two.
      claimMarkRef.current = sessionId === resolved.sessionId ? resolved.claimMark : null;
      const codeUsed = claimMarkRef.current ? { at: null } : null;

      // AI-4: bind this session's op-listener to the current project.
      boundProjectIdRef.current = project.id;
      resubscribeOps(sessionId);
      resubscribeSession(sessionId);
      startHeartbeat(sessionId);
      // v0.91.0: hold this session's Web Lock while it is live here; localTeardown releases it.
      releaseLockRef.current?.();
      releaseLockRef.current = holdSessionLock(sessionId);
      setSessionState({ sessionActive: true, aiConnected: false, consentRead, sessionId, notice, codeUsed });
      if (consentRead) scheduleSnapshot();
      return true;
    } finally {
      startSessionInFlightRef.current = false;
    }
  }, [project, resubscribeOps, resubscribeSession, startHeartbeat, scheduleSnapshot]);

  // ── Stop session ───────────────────────────────────────────────────────────
  // This tab's own session: the live one, or the one its panel still shows after the listeners gave up. Never the
  // stored id: that can be another tab's session, which goes on.
  const shownSessionId = sessionState.sessionId;
  const stopSession = useCallback(async () => {
    const sessionId = activeSessionIdRef.current ?? shownSessionId;
    localTeardown();
    if (sessionId) {
      if (db) deleteDoc(doc(db, AI_SESSIONS_COL, sessionId, "snapshot", "current")).catch(() => {});
      // Also forgets its record and cursor; an end that fails is tried again at the next load.
      discardAiSession(sessionId);
      if (localStorage.getItem(AI_SESSION_ID_KEY) === sessionId) localStorage.removeItem(AI_SESSION_ID_KEY);
    }
    localStorage.removeItem(AI_CONSENT_KEY);
    setSessionState({ sessionActive: false, aiConnected: false, consentRead: false, sessionId: null, notice: null });
  }, [localTeardown, shownSessionId]);

  // v0.91.0: the panel closed, so its one line about the earlier session is no longer shown.
  const clearNotice = useCallback(() => {
    setSessionState((prev) => (prev.notice ? { ...prev, notice: null } : prev));
  }, []);

  // ── Change permissions (Read Mode toggle) ──────────────────────────────────
  // An answer that comes after the account session has ended changes nothing. It returns true, because the panel shows
  // its error on false. A page that was only left still stores the choice: it is the same person's.
  const changePermissions = useCallback(async (consentRead: boolean): Promise<boolean> => {
    const sessionId = activeSessionIdRef.current;
    if (!db || !sessionId) return false;
    const session = sessionGeneration();
    try {
      await updateDoc(doc(db, AI_SESSIONS_COL, sessionId), {
        consentRead,
        lastActiveAt: serverTimestamp(),
      });
    } catch (err) {
      console.error("[AI] Failed to update consentRead:", err);
      return sessionGeneration() !== session;
    }
    if (sessionGeneration() !== session) return true;
    const prev = safeParseConsent(localStorage.getItem(AI_CONSENT_KEY)) ?? {};
    localStorage.setItem(AI_CONSENT_KEY, JSON.stringify({ ...prev, read: consentRead }));
    setSessionState((s) => ({ ...s, consentRead }));
    if (consentRead) {
      scheduleSnapshot();
    } else {
      if (snapshotTimerRef.current) { clearTimeout(snapshotTimerRef.current); snapshotTimerRef.current = null; }
      deleteDoc(doc(db, AI_SESSIONS_COL, sessionId, "snapshot", "current")).catch(() => {});
    }
    return true;
  }, [scheduleSnapshot]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      localTeardown();
    };
  }, [localTeardown]);

  return { sessionState, startSession, stopSession, changePermissions, clearNotice };
}
