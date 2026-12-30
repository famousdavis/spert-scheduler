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
import {
  AI_CONSENT_KEY, AI_LAST_SEQ_PREFIX, AI_OPEN_PREFIX, AI_SESSION_CREATED_KEY, AI_SESSION_ID_KEY, AI_TEARDOWN_PENDING_KEY,
} from "@app/ai-connectivity-constants";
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
/** The ops listeners give no first answer: only what a test sends them. */
let opsSilent = false;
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
      if (!opsSilent && opListeners.includes(listener)) deliverOps(listener);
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
  /** The same, where the start is expected to be given up, or not to answer yet (null). */
  tryConnect: () => Promise<boolean | null>;
  /** What every page load does (`AiTeardownBanner`): end what is still to be ended. */
  load: () => Promise<void>;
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
      // As the real one: the old instance is ended first, and nothing waits for its end.
      value: () => {
        fakeFirestore.module.terminate(db);
        db = fakeFirestore.module.initializeFirestore({}, {});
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
  const { retryPendingAiTeardown } = await import("@app/ai-session-teardown");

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
    tryConnect: async () => {
      let ok: boolean | null = null;
      await act(async () => {
        page.result.current.startSession(true).then((answer) => { ok = answer; }, () => { ok = false; });
        await vi.advanceTimersByTimeAsync(200);
      });
      return ok;
    },
    load: async () => {
      await act(async () => {
        const retrying = retryPendingAiTeardown();
        await vi.advanceTimersByTimeAsync(200);
        await retrying;
      });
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
  opsSilent = false;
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
    expect(localStorage.getItem(AI_LAST_SEQ_PREFIX + s1), "a session in use keeps its cursor").toBe("2");
    // The listener fails once; the hook listens again 5 s later, from the stored cursor.
    const [listener] = opListeners.filter((l) => l.sessionId === s1);
    act(() => listener!.error({ code: "unavailable" }));
    await settle(6000);
    expect(opListeners.filter((l) => l.sessionId === s1)).toHaveLength(1);
    expect(a.applied).toEqual([1, 2]);
  });
});

const openKeys = () => Object.keys({ ...localStorage }).filter((k) => k.startsWith(AI_OPEN_PREFIX))
  .map((k) => k.slice(AI_OPEN_PREFIX.length)).sort();
const keyOf = (id: string) => localStorage.getItem(AI_OPEN_PREFIX + id);
const docOf = (projectId: string, seconds: number): Doc => ({
  createdAt: { seconds, nanoseconds: 5 }, consentRead: true, consentWrite: true, openProductId: projectId, lastSeq: 0,
  appId: "scheduler",
});
/** What a tab on v0.93.3 or v0.93.4 leaves when it starts Connect AI: the one id and the one record, and no other key. */
function olderTabStarts(id: string, projectId: string): void {
  const before = localStorage.getItem(AI_SESSION_ID_KEY);
  if (before) localStorage.removeItem(AI_LAST_SEQ_PREFIX + before);
  fakeFirestore.serverWrite(`${COL}/${id}`, docOf(projectId, 1_500_000_000));
  localStorage.setItem(AI_SESSION_ID_KEY, id);
  localStorage.setItem(AI_SESSION_CREATED_KEY, JSON.stringify({ id, seconds: 1_500_000_000, nanoseconds: 5 }));
}
/** The next create this browser sends does not reach the server; returns the id it was for. */
function holdCreate(): () => string {
  let id = "";
  fakeFirestore.ctl.hang = (w) => {
    const [col, sessionId, ...rest] = w.path.split("/");
    if (col !== COL || rest.length > 0 || w.kind !== "set" || (id !== "" && id !== sessionId)) return false;
    id = sessionId!;
    return true;
  };
  return () => id;
}

describe("a browser that has an older version's keys", () => {
  it("carries on with the stored session, and a sign-out ends it", async () => {
    olderTabStarts("s-old", "P1");
    const a = await openTab(P1);
    expect(await a.connect()).toBe("s-old");
    expect(keyOf("s-old")).toBe("open");
    await a.signOut();
    expect(onRelay()).toEqual([]);
  });

  it("a stored session that is to be ended is not carried on with: a new one is started", async () => {
    olderTabStarts("s-old", "P1");
    localStorage.setItem(AI_OPEN_PREFIX + "s-old", "ending");
    const a = await openTab(P1);
    const s1 = await a.connect();
    expect(s1).not.toBe("s-old");
    expect(keyOf("s-old")).toBe("ending");
    await a.load();
    expect(onRelay()).toEqual([s1]);
  });

  it("a sign-out ends a stored session that nobody carried on with", async () => {
    olderTabStarts("s-old", "P1");
    const a = await openTab(P2);
    await a.signOut();
    expect(endedIds()).toContain("s-old");
    expect(onRelay()).toEqual([]);
  });

  it("carried on with here, then an older tab starts its own: a sign-out here ends both", async () => {
    olderTabStarts("s-old", "P1");
    const a = await openTab(P1);
    await a.connect();
    olderTabStarts("s-older-tab", "P2");
    expect(unnamed()).toEqual([]);
    await a.signOut();
    expect([...new Set(endedIds())].sort()).toEqual(["s-old", "s-older-tab"]);
    expect(onRelay()).toEqual([]);
  });

  it("an older tab stores its id while a start here is reading the stored one: that id is noted before it is replaced", async () => {
    olderTabStarts("s-old", "P1");
    const b = await openTab(P2);
    const locks = navigator.locks as unknown as { query: () => Promise<unknown> };
    const query = locks.query;
    locks.query = async () => {
      olderTabStarts("s-older-tab", "P1");
      return query();
    };
    const s2 = await b.connect();
    expect(localStorage.getItem(AI_SESSION_ID_KEY)).toBe(s2);
    // Not seen live by this version, so not `open`.
    expect(keyOf("s-older-tab")).toBe("starting");
    await b.signOut();
    expect(endedIds()).toContain("s-older-tab");
    expect(onRelay()).toEqual([]);
  });

  it("an older tab signs out, and ends its own session only: the session here stays named, and signing out here ends it", async () => {
    const a = await openTab(P1);
    const s1 = await a.connect();
    olderTabStarts("s-older-tab", "P2");
    for (const key of [AI_SESSION_ID_KEY, AI_SESSION_CREATED_KEY, AI_CONSENT_KEY]) localStorage.removeItem(key);
    fakeFirestore.serverWrite(`${COL}/s-older-tab`, null);
    expect(unnamed()).toEqual([]);
    fakeAuth.report(null);
    await settle();
    expect(endedIds()).toContain(s1);
    expect(onRelay()).toEqual([]);
  });

  it("an older tab's failed sign-out parked its id, and this version's sign-out fails too: both stay named", async () => {
    const a = await openTab(P1);
    await a.connect();
    olderTabStarts("s-older-tab", "P2");
    teardownCall.mockRejectedValue(new Error("unavailable"));
    for (const key of [AI_SESSION_ID_KEY, AI_SESSION_CREATED_KEY, AI_CONSENT_KEY]) localStorage.removeItem(key);
    localStorage.setItem(AI_TEARDOWN_PENDING_KEY, "s-older-tab");
    fakeAuth.report(null);
    await settle();
    expect(unnamed()).toEqual([]);
    teardownCall.mockImplementation(async ({ sessionId }) => deleteTree(sessionId));
    a.close();
    await (await openTab(P1)).load();
    expect(onRelay()).toEqual([]);
  });

  it("an older tab stores its id while the stored session is being read, and that one is refused", async () => {
    olderTabStarts("s-old", "P1");
    localStorage.removeItem(AI_SESSION_CREATED_KEY);
    const a = await openTab(P1);
    const read = relayFirestore.getDocFromServer;
    vi.spyOn(relayFirestore, "getDocFromServer").mockImplementationOnce(async (ref) => {
      const snap = await read(ref);
      olderTabStarts("s-older-tab", "P2");
      return snap;
    });
    expect(await a.tryConnect()).toBe(true);
    expect(keyOf("s-older-tab")).toBe("starting");
    expect(unnamed()).toEqual([]);
  });

  it("an older tab stores its id while a resume is refused by the server", async () => {
    olderTabStarts("s-old", "P1");
    const a = await openTab(P1);
    fakeFirestore.ctl.failCode = "permission-denied";
    fakeFirestore.ctl.fail = (w) => {
      if (w.path !== `${COL}/s-old`) return false;
      olderTabStarts("s-older-tab", "P2");
      return true;
    };
    expect(await a.tryConnect()).toBe(true);
    expect(keyOf("s-older-tab")).toBe("starting");
    expect(unnamed()).toEqual([]);
  });
});

describe("a session that is still being created", () => {
  it("its tab closes, and another tab reads its document as missing: it stays named, and a sign-out ends it when it lands", async () => {
    const created = holdCreate();
    const a = await openTab(P1);
    expect(await a.tryConnect()).toBeNull();
    const s1 = created();
    expect(keyOf(s1)).toBe("starting");
    a.close();
    const b = await openTab(P2);
    const s2 = await b.connect();
    expect(keyOf(s1)).toBe("starting");
    fakeFirestore.serverWrite(`${COL}/${s1}`, docOf("P1", 7)); // it lands after all
    expect(unnamed()).toEqual([]);
    await b.signOut();
    expect(endedIds()).toEqual(expect.arrayContaining([s1, s2]));
    expect(onRelay()).toEqual([]);
  });

  it("a sign-out is confirmed before the document lands: the next load ends it", async () => {
    const created = holdCreate();
    const a = await openTab(P1);
    await a.tryConnect();
    const s1 = created();
    a.close();
    const b = await openTab(P2);
    await b.signOut();
    expect(endedIds()).toEqual([s1]);
    fakeFirestore.serverWrite(`${COL}/${s1}`, docOf("P1", 7));
    expect(unnamed()).toEqual([]);
    b.close();
    await (await openTab(P2)).load();
    expect(onRelay()).toEqual([]);
    expect(openKeys()).toEqual([]);
  });

  it("another tab signs out while the start is running: it does not go live", async () => {
    olderTabStarts("s-old", "P1");
    const a = await openTab(P1);
    localStorage.setItem(AI_OPEN_PREFIX + "s-old", "open");
    fakeFirestore.ctl.hang = (w) => {
      if (w.path === `${COL}/s-old`) localStorage.setItem(AI_OPEN_PREFIX + "s-old", "ending");
      return false;
    };
    expect(await a.tryConnect()).toBe(false);
    expect(a.ai().sessionState.sessionActive).toBe(false);
    expect(endedIds()).toEqual(["s-old"]);
  });

  it("the server refuses the create: nothing is named for good, the next load clears it", async () => {
    fakeFirestore.ctl.fail = (w) => w.path.startsWith(`${COL}/`);
    const a = await openTab(P1);
    expect(await a.tryConnect()).toBe(false);
    expect(openKeys()).toHaveLength(1);
    await a.load();
    expect(openKeys()).toEqual([]);
  });

  it("the browser does not store its key: no session is created, and what was stored stays", async () => {
    olderTabStarts("s-old", "P9");
    const a = await openTab(P1);
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key.startsWith(AI_OPEN_PREFIX) && !key.endsWith("s-old")) throw new DOMException("full", "QuotaExceededError");
      return setItem.call(this, key, value);
    });
    expect(await a.tryConnect()).toBe(false);
    expect(onRelay().filter((id) => id !== "s-old")).toEqual([]);
    expect(localStorage.getItem(AI_SESSION_ID_KEY)).toBe("s-old");
  });
});

describe("the live session's document is not there", () => {
  const missing = (fromCache: boolean) => ({ exists: () => false, data: () => undefined, metadata: { fromCache, hasPendingWrites: false } });
  it.each([
    ["the cache says so, offline: the session stays named", true],
    ["the server says so: it has ended, and its key goes", false],
  ])("%s", async (_name, fromCache) => {
    const seen: Array<(s: FakeDocSnapshot) => void> = [];
    const listen = relayFirestore.onSnapshot;
    vi.spyOn(relayFirestore, "onSnapshot").mockImplementation((target, next, error) => {
      if (target.type === "document" && target.path.startsWith(`${COL}/`)) seen.push(next);
      return listen(target, next, error);
    });
    const a = await openTab(P1);
    const s1 = await a.connect();
    act(() => seen[0]!(missing(fromCache) as unknown as FakeDocSnapshot));
    expect(a.ai().sessionState.sessionActive).toBe(false);
    expect(openKeys()).toEqual(fromCache ? [s1] : []);
  });
});

describe("Disconnect in a tab whose listeners gave up", () => {
  it("ends the session its panel still shows, and not the stored one, which another tab started", async () => {
    const a = await openTab(P1);
    const s1 = await a.connect();
    const b = await openTab(P2);
    const s2 = await b.connect();
    opsSilent = true;
    for (let i = 0; i < 3; i++) {
      const listener = opListeners.find((l) => l.sessionId === s1);
      act(() => listener!.error({ code: "unavailable" }));
      await settle(6000);
    }
    expect(opListeners.some((l) => l.sessionId === s1)).toBe(false);
    expect(a.ai().sessionState.sessionId).toBe(s1);
    await a.disconnect();
    expect(endedIds()).toEqual([s1]);
    expect(localStorage.getItem(AI_SESSION_ID_KEY)).toBe(s2);
    expect(openKeys()).toEqual([s2]);
    // Nothing of its own is left: a second Disconnect touches no other tab's session.
    await a.disconnect();
    expect(endedIds()).toEqual([s1]);
    expect(onRelay()).toEqual([s2]);
  });
});

describe("the page closes in the middle of a sign-out", () => {
  it("the next load ends every session, with nobody signed in", async () => {
    const a = await openTab(P1);
    await a.connect();
    const b = await openTab(P2);
    await b.connect();
    teardownCall.mockImplementation(() => new Promise(() => {}));
    fakeAuth.report(null);
    await settle();
    a.close();
    b.close();
    expect(unnamed()).toEqual([]);
    teardownCall.mockImplementation(async ({ sessionId }) => deleteTree(sessionId));
    await (await openTab(P1)).load();
    expect(onRelay()).toEqual([]);
    expect(openKeys()).toEqual([]);
    expect(localStorage.getItem(AI_TEARDOWN_PENDING_KEY)).toBeNull();
  });
});

describe("an older tab clears a live session's cursor", () => {
  it("nothing is applied twice when the listener starts again", async () => {
    const a = await openTab(P1);
    const s1 = await a.connect();
    act(() => {
      sendOp(s1, 1);
      sendOp(s1, 2);
    });
    olderTabStarts("s-older-tab", "P2");
    expect(localStorage.getItem(AI_LAST_SEQ_PREFIX + s1)).toBeNull();
    const [listener] = opListeners.filter((l) => l.sessionId === s1);
    act(() => listener!.error({ code: "unavailable" }));
    await settle(6000);
    act(() => sendOp(s1, 3));
    expect(a.applied).toEqual([1, 2, 3]);
  });
});
