// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The Connect AI relay for tests that move between projects: the account tests' Firestore fake, with what Connect AI
 * needs beside it (the changes query, a server `createdAt`, Web Locks, `teardownAiSession`). As the real listener does,
 * the changes listener reports each change once: its first answer holds every change past its cursor, and later answers
 * hold only what is new.
 *
 * Use with `vi.mock("firebase/firestore", async () => (await import("…/connect-ai-relay")).relayFirestore)`.
 */

import {
  fakeFirestore, type Doc, type FakeDocSnapshot, type FakeInstance, type FakeQuery, type FakeRef,
} from "@ui/account/tests/fakes/firestore";

export const SESSIONS = "anonymous_sessions";

interface ChangesListener {
  sessionId: string;
  after: number;
  next: (snapshot: unknown) => void;
}
let changesListeners: ChangesListener[] = [];
let stamp = 0;

const added = (docs: Doc[]) => ({ docChanges: () => docs.map((d) => ({ type: "added", doc: { data: () => d } })) });

export const relayFirestore = {
  ...fakeFirestore.module,
  setDoc: (ref: FakeRef, data: Doc, options?: { merge?: boolean; mergeFields?: string[] }) => {
    const created = ref.path.startsWith(`${SESSIONS}/`) && "createdAt" in data
      ? { ...data, createdAt: { seconds: 1_600_000_000 + ++stamp, nanoseconds: 123_000_000 } } : data;
    return fakeFirestore.module.setDoc(ref, created, options);
  },
  onSnapshot: (target: FakeRef | FakeQuery, next: (s: FakeDocSnapshot) => void, error?: (e: unknown) => void) => {
    if (target.type === "document") return fakeFirestore.module.onSnapshot(target, next, error);
    const after = target.constraints.find((c) => c.type === "where") as unknown as { value: number };
    const listener: ChangesListener = {
      sessionId: target.path.split("/")[1]!, after: after.value, next: next as unknown as ChangesListener["next"],
    };
    changesListeners.push(listener);
    setTimeout(() => {
      if (changesListeners.includes(listener)) listener.next(added(changesOf(listener.sessionId, listener.after)));
    }, 0);
    return () => {
      changesListeners = changesListeners.filter((l) => l !== listener);
    };
  },
};

/** The page's database: one instance until `resetRelay` ends it. */
export const relayDb = (): FakeInstance => fakeFirestore.instances.find((i) => !i.ended) ?? fakeFirestore.newInstance();

function changesOf(sessionId: string, after: number): Doc[] {
  const prefix = `${SESSIONS}/${sessionId}/ops/`;
  return [...fakeFirestore.server].filter(([path]) => path.startsWith(prefix)).map(([, d]) => d)
    .filter((d) => (d.seq as number) > after);
}

/** The assistant adds one activity, by name, as change number `seq` of the session. */
export function sendChange(sessionId: string, seq: number, name: string): void {
  const path = `${SESSIONS}/${sessionId}`;
  const change = {
    seq, op: "create_activity", payload: { id: `activity-${seq}`, name, min: 1, mostLikely: 2, max: 3 },
  };
  fakeFirestore.seed(`${path}/ops/${seq}`, change);
  fakeFirestore.serverWrite(path, { ...fakeFirestore.stored(path), lastSeq: seq });
  for (const l of changesListeners.filter((x) => x.sessionId === sessionId && seq > x.after)) l.next(added([change]));
}

/** The session as the relay holds it. */
export const sessionOnRelay = (sessionId: string): Doc | undefined => fakeFirestore.stored(`${SESSIONS}/${sessionId}`);

/** The project each Read Mode copy written to the session was of, in order. */
export const copiesWrittenTo = (sessionId: string): unknown[] => fakeFirestore.writes
  .filter((w) => w.kind === "set" && w.path === `${SESSIONS}/${sessionId}/snapshot/current`)
  .map((w) => (w.data?.project as Doc).projectId);

/** How many listeners run for the session: on its document and on its changes. */
export const listenersOn = (sessionId: string): number =>
  changesListeners.filter((l) => l.sessionId === sessionId).length +
  fakeFirestore.instances.flatMap((i) => [...i.listeners]).filter((l) => l.path === `${SESSIONS}/${sessionId}`).length;

/** `teardownAiSession`, as the server runs it: the session's whole tree goes. */
export async function endOnRelay({ sessionId }: { sessionId: string }): Promise<{ data: { success: boolean } }> {
  for (const path of [...fakeFirestore.server.keys()]) {
    if (path === `${SESSIONS}/${sessionId}` || path.startsWith(`${SESSIONS}/${sessionId}/`)) {
      fakeFirestore.serverWrite(path, null);
    }
  }
  return { data: { success: true } };
}

/** Web Locks of one browser. `onQuery` runs whenever a tab asks which are held. */
export const webLocks: { held: string[]; onQuery: () => void } = { held: [], onQuery: () => {} };

export function resetRelay(): void {
  fakeFirestore.reset();
  changesListeners = [];
  webLocks.held = [];
  webLocks.onQuery = () => {};
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: {
      async request(name: string, _options: unknown, callback: (lock: unknown) => unknown) {
        webLocks.held.push(name);
        try {
          return await callback({ name });
        } finally {
          webLocks.held.splice(webLocks.held.indexOf(name), 1);
        }
      },
      query: async () => {
        webLocks.onQuery();
        return { held: webLocks.held.map((name) => ({ name })), pending: [] };
      },
    },
  });
}

export function removeWebLocks(): void {
  Reflect.deleteProperty(navigator, "locks");
}
