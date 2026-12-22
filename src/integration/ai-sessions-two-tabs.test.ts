// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// Connect AI in several tabs of one browser. Each tab is its own copy of the app's modules (the REAL session
// controller, hook, teardown, record and lock modules) over what tabs share: one localStorage, one set of Web Locks, one
// signed-in state, one relay. A tab has its own Firestore instance, as a real one has, and its project page goes away
// when the app leaves for the project list.
//
// The invariant: no start, stop, reload or sign-out leaves a session on the relay that no stored record names.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { UseAiConnectivityResult } from "@ui/hooks/use-ai-connectivity";
import type { AiOp } from "@app/api/ai-batch-service";
import type { Project } from "@domain/models/types";
import { TOS_VERSION } from "@app/legal-constants";
import { AI_CONSENT_KEY, AI_LAST_SEQ_PREFIX, AI_SESSION_CREATED_KEY, AI_SESSION_ID_KEY } from "@app/ai-connectivity-constants";
import { fakeAuth, fakeUser } from "@ui/account/tests/fakes/auth";
import {
  fakeFirestore, type Doc, type FakeDocSnapshot, type FakeInstance, type FakeQuery, type FakeRef,
} from "@ui/account/tests/fakes/firestore";
import { firebaseModule } from "@ui/account/tests/fakes/firebase-module";

const COL = "anonymous_sessions";
const ALICE = fakeUser("uid-a", "Alice Able");
const P1 = { id: "P1", name: "Alpha", scenarios: [] } as unknown as Project;
const P2 = { id: "P2", name: "Beta", scenarios: [] } as unknown as Project;
const NAMES: Record<string, string> = { P1: "Alpha", P2: "Beta" };

// ── The relay ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** `teardownAiSession`, as the server runs it: the session's whole tree goes, whoever calls. */
const teardownCall = vi.fn<(arg: { sessionId: string }) => Promise<unknown>>();
const endedIds = () => teardownCall.mock.calls.map(([arg]) => arg.sessionId);
/** The sessions the relay holds now. */
const onRelay = () => [...fakeFirestore.server.keys()].filter((p) => p.split("/").length === 2 && p.startsWith(`${COL}/`))
  .map((p) => p.split("/")[1]!).sort();

function deleteTree(sessionId: string): void {
  for (const path of [...fakeFirestore.server.keys()]) {
    if (path.startsWith(`${COL}/${sessionId}`)) fakeFirestore.serverWrite(path, null);
  }
}

interface OpListener {
  sessionId: string;
  after: number;
  next: (s: unknown) => void;
  error: (e: unknown) => void;
}
let opListeners: OpListener[] = [];
/** The query listener's first answer, or a later one: the ops past `after`, as added documents. */
function deliverOps(l: OpListener): void {
  const prefix = `${COL}/${l.sessionId}/ops/`;
  const docs = [...fakeFirestore.server].filter(([p]) => p.startsWith(prefix)).map(([, d]) => d)
    .filter((d) => (d.seq as number) > l.after);
  l.next({ docChanges: () => docs.map((d) => ({ type: "added", doc: { data: () => d } })) });
}
/** The assistant sends one change: only the new document reaches a listener that is already running. */
function sendOp(sessionId: string, seq: number): void {
  const op = { seq, op: "create_activity", payload: { name: `op ${seq}` } };
  fakeFirestore.seed(`${COL}/${sessionId}/ops/${seq}`, op);
  for (const l of opListeners.filter((x) => x.sessionId === sessionId && seq > x.after)) {
    l.next({ docChanges: () => [{ type: "added", doc: { data: () => op } }] });
  }
}

/** The relay's sessions that nothing stored in this browser names. An op cursor is a position, not a record. */
const unnamed = () => {
  const stored = Object.entries({ ...localStorage }).filter(([key]) => !key.startsWith(AI_LAST_SEQ_PREFIX)).join(" ");
  return onRelay().filter((id) => !stored.includes(id));
};

let stamp = 0;
/** The account tests' Firestore fake, with what Connect AI needs beside it: the ops query and a server `createdAt`. */
const relayFirestore = {
  ...fakeFirestore.module,
  setDoc: (ref: FakeRef, data: Doc, options?: { merge?: boolean; mergeFields?: string[] }) => {
    const created = ref.path.startsWith(`${COL}/`) && "createdAt" in data
      ? { ...data, createdAt: { seconds: 1_600_000_000 + ++stamp, nanoseconds: 123_000_000 } } : data;
    return fakeFirestore.module.setDoc(ref, created, options);
  },
  onSnapshot: (target: FakeRef | FakeQuery, next: (s: FakeDocSnapshot) => void, error?: (e: unknown) => void) => {
    if (target.type === "document") return fakeFirestore.module.onSnapshot(target, next, error);
    const after = target.constraints.find((c) => c.type === "where") as unknown as { value: number };
    const listener: OpListener = {
      sessionId: target.path.split("/")[1]!, after: after.value,
      next: next as unknown as OpListener["next"], error: error ?? (() => {}),
    };
    opListeners.push(listener);
    setTimeout(() => {
      if (opListeners.includes(listener)) deliverOps(listener);
    }, 0);
    return () => {
      opListeners = opListeners.filter((l) => l !== listener);
    };
  },
};

// ── What the tabs share: Web Locks ────────────────────────────────────────────────────────────────────────────────

function installWebLocks(): void {
  const held: { name: string }[] = [];
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: {
      async request(name: string, _options: unknown, callback: (lock: unknown) => unknown) {
        const entry = { name };
        held.push(entry);
        try {
          return await callback(entry);
        } finally {
          held.splice(held.indexOf(entry), 1);
        }
      },
      query: async () => ({ held: held.map(({ name }) => ({ name })), pending: [] }),
    },
  });
}

// ── A tab ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const settle = (ms = 200) => act(async () => {
  await vi.advanceTimersByTimeAsync(ms);
});

interface Tab {
  /** Connect AI from the project page: what a click does, the consent window answered with Read Mode on. */
  connect: () => Promise<string>;
  ai: () => UseAiConnectivityResult;
  /** The ops applied to the project on screen, by number. */
  applied: number[];
  disconnect: () => Promise<void>;
  signOut: () => Promise<void>;
  /** The tab goes away (closed, or reloaded: open another). */
  close: () => void;
}
let tabs: Tab[] = [];

async function openTab(project: Project): Promise<Tab> {
  vi.resetModules();
  let db: FakeInstance = fakeFirestore.module.initializeFirestore({}, {});
  // Not a spread: `auth` and `db` must stay live getters.
  const tabFirebase = Object.create(firebaseModule, {
    db: { get: () => db, enumerable: true },
    replaceFirestore: {
      enumerable: true,
      value: async () => {
        const old = db;
        db = fakeFirestore.module.initializeFirestore({}, {});
        await fakeFirestore.module.terminate(old);
      },
    },
    getTeardownAiSession: { enumerable: true, value: () => teardownCall },
  }) as typeof firebaseModule;
  vi.doMock("firebase/auth", () => fakeAuth.module);
  vi.doMock("firebase/firestore", () => relayFirestore);
  vi.doMock("@infrastructure/firebase/firebase", () => ({
    get auth() { return tabFirebase.auth; },
    get db() { return tabFirebase.db; },
    isFirebaseAvailable: true,
    requireDb: () => tabFirebase.db,
    replaceFirestore: tabFirebase.replaceFirestore,
    getTeardownAiSession: tabFirebase.getTeardownAiSession,
    getClaimPendingInvitations: () => null,
    getSendInvitationEmail: () => null,
    getRevokeInvite: () => null,
    getResendInvite: () => null,
    getGeneratePairingCode: () => null,
  }));
  const controller = await import("@ui/account/session/controller");
  const { setCollectionNavigator } = await import("@ui/account/session/navigation");
  const { useAiConnectivity } = await import("@ui/hooks/use-ai-connectivity");

  const applied: number[] = [];
  const page = renderHook(() =>
    useAiConnectivity({
      project,
      activeScenarioId: null,
      workCalendar: undefined,
      applyAiBatch: (_id: string, ops: AiOp[]) => {
        applied.push(...ops.map((o) => o.seq));
        return [];
      },
      clearAiUndoFrame: () => {},
      projectName: (id) => NAMES[id],
    }),
  );
  setCollectionNavigator(() => page.unmount());
  const unsubscribe = fakeAuth.module.onAuthStateChanged(null, (u) => controller.onAuthReport(u as never));
  controller.onAuthReport(fakeAuth.auth.currentUser as never);
  await settle();

  const tab: Tab = {
    connect: async () => {
      let ok = false;
      await act(async () => {
        const starting = page.result.current.startSession(true);
        await vi.advanceTimersByTimeAsync(200);
        ok = await starting;
      });
      expect(ok, "Connect AI started").toBe(true);
      return page.result.current.sessionState.sessionId!;
    },
    ai: () => page.result.current,
    applied,
    disconnect: async () => {
      await act(async () => {
        const stopping = page.result.current.stopSession();
        await vi.advanceTimersByTimeAsync(200);
        await stopping;
      });
    },
    signOut: async () => {
      await act(async () => {
        const out = controller.signOutByChoice();
        await vi.advanceTimersByTimeAsync(200);
        expect(await out).toBe("done");
      });
      await settle();
    },
    close: () => {
      unsubscribe();
      page.unmount();
      db.ended = true;
      tabs = tabs.filter((t) => t !== tab);
    },
  };
  tabs.push(tab);
  return tab;
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  sessionStorage.clear();
  fakeFirestore.reset();
  fakeAuth.reset();
  opListeners = [];
  installWebLocks();
  teardownCall.mockReset().mockImplementation(async ({ sessionId }) => {
    deleteTree(sessionId);
    return { data: { status: "ok" } };
  });
  localStorage.setItem("spert_tos_accepted_version", TOS_VERSION);
  fakeAuth.auth.currentUser = ALICE;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  for (const t of [...tabs]) t.close();
  cleanup();
  vi.doUnmock("firebase/auth");
  vi.doUnmock("firebase/firestore");
  vi.doUnmock("@infrastructure/firebase/firebase");
  vi.resetModules();
  Reflect.deleteProperty(navigator, "locks");
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the harness (controls)", () => {
  it("one tab: its session is on the relay with its Read Mode copy, and signing out ends it", async () => {
    const a = await openTab(P1);
    const s1 = await a.connect();
    await settle(3000);
    expect(onRelay()).toEqual([s1]);
    expect(fakeFirestore.stored(`${COL}/${s1}/snapshot/current`)).toBeDefined();
    await a.signOut();
    expect(endedIds()).toEqual([s1]);
    expect(onRelay()).toEqual([]);
    expect(fakeFirestore.stored(`${COL}/${s1}/snapshot/current`)).toBeUndefined();
  });

  it("two tabs, two projects: both sessions run, and the second tab says the first is still open", async () => {
    const a = await openTab(P1);
    const s1 = await a.connect();
    const b = await openTab(P2);
    const s2 = await b.connect();
    expect(s2).not.toBe(s1);
    expect(onRelay()).toEqual([s1, s2].sort());
    expect(endedIds()).toEqual([]);
    expect(b.ai().sessionState.notice).toBe(
      "Your Connect AI session for “Alpha” is still open in another tab, so this is a new session for “Beta”. Give your AI the new code.",
    );
    expect(a.ai().sessionState.sessionActive).toBe(true);
  });
});

describe("signing out ends Connect AI in every tab", () => {
  it.each(["the tab that started last", "the tab that started first"])("signed out in %s", async (which) => {
    const a = await openTab(P1);
    const s1 = await a.connect();
    const b = await openTab(P2);
    const s2 = await b.connect();
    await settle(3000);
    await (which === "the tab that started last" ? b : a).signOut();
    expect([...new Set(endedIds())].sort()).toEqual([s1, s2].sort());
    expect(onRelay()).toEqual([]);
    expect([...fakeFirestore.server.keys()].filter((p) => p.startsWith(`${COL}/`))).toEqual([]);
  });

  it("signed out somewhere else, reported to both tabs", async () => {
    const a = await openTab(P1);
    const s1 = await a.connect();
    const b = await openTab(P2);
    const s2 = await b.connect();
    fakeAuth.report(null);
    await settle();
    expect([...new Set(endedIds())].sort()).toEqual([s1, s2].sort());
    expect(onRelay()).toEqual([]);
  });
});

describe("Disconnect ends the session of its own tab, and the other stays known", () => {
  it("in the second tab; the first tab is reloaded; then a sign-out ends the first tab's session", async () => {
    const a = await openTab(P1);
    const s1 = await a.connect();
    const b = await openTab(P2);
    const s2 = await b.connect();
    await b.disconnect();
    expect(onRelay()).toEqual([s1]);
    expect(endedIds()).toEqual([s2]);
    a.close();
    const reloaded = await openTab(P1);
    await reloaded.signOut();
    expect(endedIds()).toContain(s1);
    expect(onRelay()).toEqual([]);
  });

  it("in the first tab; the second tab's stored session is left in place, and a reload carries on with it", async () => {
    const a = await openTab(P1);
    const s1 = await a.connect();
    const b = await openTab(P2);
    const s2 = await b.connect();
    await a.disconnect();
    expect(endedIds()).toEqual([s1]);
    expect(onRelay()).toEqual([s2]);
    expect(localStorage.getItem(AI_SESSION_ID_KEY)).toBe(s2);
    expect(JSON.parse(localStorage.getItem(AI_SESSION_CREATED_KEY) ?? "null")).toMatchObject({ id: s2 });
    // As today: Disconnect in any tab makes the next Connect AI ask for consent again.
    expect(localStorage.getItem(AI_CONSENT_KEY)).toBeNull();
    b.close();
    const reloaded = await openTab(P2);
    expect(await reloaded.connect()).toBe(s2);
  });
});

describe("no session on the relay goes unnamed in this browser", () => {
  it("through a start, a Disconnect, a reload and a start again", async () => {
    const a = await openTab(P1);
    await a.connect();
    expect(unnamed(), "the first tab started").toEqual([]);
    const b = await openTab(P2);
    await b.connect();
    expect(unnamed(), "the second tab started").toEqual([]);
    a.close();
    const reloaded = await openTab(P1);
    expect(unnamed(), "the first tab reloaded").toEqual([]);
    await reloaded.connect();
    expect(unnamed(), "the first tab started again").toEqual([]);
    await b.disconnect();
    expect(unnamed(), "the second tab disconnected").toEqual([]);
    await reloaded.signOut();
    expect(onRelay()).toEqual([]);
  });

  it("when the call a Disconnect makes fails: the session is kept for the retry", async () => {
    const a = await openTab(P1);
    const s1 = await a.connect();
    teardownCall.mockRejectedValue(new Error("unavailable"));
    await a.disconnect();
    expect(onRelay()).toEqual([s1]);
    expect(unnamed()).toEqual([]);
  });
});

describe("an assistant's change is applied once", () => {
  it("after another tab starts Connect AI, a listener that starts again does not apply earlier changes again", async () => {
    const a = await openTab(P1);
    const s1 = await a.connect();
    act(() => {
      sendOp(s1, 1);
      sendOp(s1, 2);
    });
    expect(a.applied).toEqual([1, 2]);
    expect(localStorage.getItem(AI_LAST_SEQ_PREFIX + s1)).toBe("2");
    const b = await openTab(P2);
    await b.connect();
    // The listener fails once; the hook listens again 5 s later, from the stored cursor.
    const [listener] = opListeners.filter((l) => l.sessionId === s1);
    act(() => listener!.error({ code: "unavailable" }));
    await settle(6000);
    expect(opListeners.filter((l) => l.sessionId === s1)).toHaveLength(1);
    expect(a.applied).toEqual([1, 2]);
  });
});
