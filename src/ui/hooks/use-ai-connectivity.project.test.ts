// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// A Connect AI session belongs to the project it was started in, whatever project the hook is given afterwards. The
// project changes here under ONE mounted hook, on purpose: the app's project page starts afresh for each project
// (`ProjectRoute`, tested in `ProjectRoute.ai-connectivity.test.tsx`), and these tests hold what the hook does by itself.
// Falsified by `scripts/falsify-spec-ai-session-project.mjs`.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";

vi.mock("firebase/firestore", async () => (await import("./tests/connect-ai-relay")).relayFirestore);
vi.mock("@infrastructure/firebase/firebase", async () => {
  const { endOnRelay, relayDb } = await import("./tests/connect-ai-relay");
  return {
    get db() {
      return relayDb();
    },
    isFirebaseAvailable: true,
    getTeardownAiSession: () => endOnRelay,
  };
});

import { useAiConnectivity } from "./use-ai-connectivity";
import { sessionLockName } from "./ai-session-lock";
import {
  copiesWrittenTo, listenersOn, removeWebLocks, resetRelay, sendChange, sessionOnRelay, webLocks,
} from "./tests/connect-ai-relay";
import { AI_SESSION_ID_KEY } from "@app/ai-connectivity-constants";
import { fakeFirestore } from "@ui/account/tests/fakes/firestore";
import type { AiOp } from "@app/api/ai-batch-service";
import type { Project } from "@domain/models/types";

const ALPHA = { id: "P1", name: "Alpha", scenarios: [] } as unknown as Project;
const BETA = { id: "P2", name: "Beta", scenarios: [] } as unknown as Project;
const NAMES: Record<string, string> = { P1: "Alpha", P2: "Beta" };
/** Longer than the wait before a copy is written (2 s), and than a heartbeat (30 s). */
const COPY = 3_000;
const HEARTBEAT = 31_000;

/** Every change applied, as `project:number`. */
let applied: string[] = [];
const clearAiUndoFrame = vi.fn<(projectId: string) => void>();

const pass = (ms: number) => act(async () => {
  await vi.advanceTimersByTimeAsync(ms);
});

function openTab(project: Project | null) {
  const hook = renderHook(
    (props: { project: Project | null }) => useAiConnectivity({
      project: props.project,
      activeScenarioId: null,
      workCalendar: undefined,
      applyAiBatch: (projectId: string, ops: AiOp[]) => {
        applied.push(...ops.map((o) => `${projectId}:${o.seq}`));
        return [];
      },
      clearAiUndoFrame,
      projectName: (id) => NAMES[id],
    }),
    { initialProps: { project } },
  );
  return {
    ai: () => hook.result.current,
    show: (next: Project | null) => hook.rerender({ project: next }),
    leave: () => hook.unmount(),
    connect: async (readMode = true): Promise<string> => {
      let ok = false;
      await act(async () => {
        const starting = hook.result.current.startSession(readMode);
        await vi.advanceTimersByTimeAsync(100);
        ok = await starting;
      });
      expect(ok, "Connect AI started").toBe(true);
      return hook.result.current.sessionState.sessionId!;
    },
  };
}

const showTab = () => act(async () => {
  document.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(10);
});

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  resetRelay();
  applied = [];
  clearAiUndoFrame.mockClear();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  removeWebLocks();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the session's own project (controls)", () => {
  it("its copy is written to the session, and its changes are applied to it", async () => {
    const tab = openTab(ALPHA);
    const session = await tab.connect();
    await pass(COPY);
    expect(copiesWrittenTo(session)).toEqual(["P1"]);
    act(() => sendChange(session, 1, "First"));
    await pass(COPY);
    expect(applied).toEqual(["P1:1"]);
    expect(copiesWrittenTo(session)).toEqual(["P1", "P1"]);
    expect(sessionOnRelay(session)?.openProductId).toBe("P1");
  });

  it("carried on with after a reload, it goes on in the same way", async () => {
    const before = openTab(ALPHA);
    const session = await before.connect();
    before.leave();
    sendChange(session, 1, "First");
    const after = openTab(ALPHA);
    expect(await after.connect()).toBe(session);
    await pass(COPY);
    expect(applied).toEqual(["P1:1"]);
    expect(copiesWrittenTo(session)).toEqual(["P1"]);
    expect(sessionOnRelay(session)?.openProductId).toBe("P1");
  });
});

describe("the copy in the session is its own project's", () => {
  it("when another project is shown before the first copy is written", async () => {
    const tab = openTab(ALPHA);
    const session = await tab.connect();
    tab.show(BETA);
    await pass(COPY);
    expect(copiesWrittenTo(session)).toEqual([]);
  });

  it("when another project is shown later, and its own is written again once it is back", async () => {
    const tab = openTab(ALPHA);
    const session = await tab.connect();
    await pass(COPY);
    tab.show(BETA);
    await pass(COPY);
    tab.show({ ...BETA, name: "Beta, edited" });
    await pass(COPY);
    expect(copiesWrittenTo(session)).toEqual(["P1"]);
    tab.show(ALPHA);
    await pass(COPY);
    expect(copiesWrittenTo(session)).toEqual(["P1", "P1"]);
  });

  it("when Read Mode is turned on while another project is shown", async () => {
    const tab = openTab(ALPHA);
    const session = await tab.connect(false);
    tab.show(BETA);
    await act(async () => {
      const changing = tab.ai().changePermissions(true);
      await vi.advanceTimersByTimeAsync(100);
      expect(await changing).toBe(true);
    });
    await pass(COPY);
    expect(copiesWrittenTo(session)).toEqual([]);
  });
});

describe("the project the session says it is for never changes", () => {
  it.each([["another project is shown", BETA], ["no project is shown", null]])("on a heartbeat while %s", async (_name, shown) => {
    const tab = openTab(ALPHA);
    const session = await tab.connect();
    tab.show(shown);
    await pass(HEARTBEAT);
    expect(sessionOnRelay(session)?.openProductId).toBe("P1");
  });

  it.each([["another project is shown", BETA], ["no project is shown", null]])("when the tab is looked at again while %s", async (_name, shown) => {
    const tab = openTab(ALPHA);
    const session = await tab.connect();
    tab.show(shown);
    await showTab();
    expect(sessionOnRelay(session)?.openProductId).toBe("P1");
  });

  it("when the tab is looked at while Connect AI starts in another project, and the session is in use in another tab", async () => {
    const first = openTab(ALPHA);
    const session = await first.connect();
    const second = openTab(BETA);
    webLocks.onQuery = () => {
      document.dispatchEvent(new Event("visibilitychange"));
    };
    expect(await second.connect()).not.toBe(session);
    expect(sessionOnRelay(session)?.openProductId).toBe("P1");
  });
});

describe("a change meant for the session's project is applied to no other", () => {
  it("after a reload with the other project open: Connect AI there starts a new session", async () => {
    const before = openTab(ALPHA);
    const session = await before.connect();
    before.show(BETA);
    await pass(HEARTBEAT);
    act(() => sendChange(session, 1, "First"));
    before.leave();

    const after = openTab(BETA);
    const next = await after.connect();
    await pass(HEARTBEAT);
    expect(applied).toEqual([]);
    expect(next).not.toBe(session);
    expect(sessionOnRelay(session)).toBeUndefined();
    expect(after.ai().sessionState.notice).toBe(
      "Your earlier Connect AI session was for “Alpha”, so this is a new session for “Beta”. Give your AI the new code and tell it you are now in “Beta”. Changes your AI sent for “Alpha” were not applied.",
    );
  });
});

describe("the end of the session's undo step", () => {
  it.each([["another project is shown", BETA], ["no project is shown", null]])("is its own project's while %s", async (_name, shown) => {
    const tab = openTab(ALPHA);
    await tab.connect();
    tab.show(shown);
    tab.leave();
    expect(clearAiUndoFrame.mock.calls).toEqual([["P1"]]);
  });
});

describe("a start that finishes after its page has gone", () => {
  // [what the start is waiting for when the page goes, whether a session is stored, tasks run first, server reads so far]
  it.each([
    ["the new session's creation", false, 0, 0],
    ["the new session being read back", false, 1, 1],
    ["the stored session being read", true, 0, 1],
  ] as const)("does not go live, and Connect AI there later carries on with it (the page goes during %s)", async (_name, stored, tasks, reads) => {
    if (stored) {
      const earlier = openTab(ALPHA);
      await earlier.connect(false);
      earlier.leave();
      fakeFirestore.reads.length = 0;
    }
    const tab = openTab(ALPHA);
    let answer: boolean | null = null;
    act(() => {
      tab.ai().startSession(true).then((ok) => { answer = ok; }, () => {});
    });
    await act(async () => {
      for (let i = 0; i < tasks; i++) await vi.advanceTimersToNextTimerAsync();
    });
    expect(answer, "still starting").toBeNull();
    expect(fakeFirestore.reads).toHaveLength(reads);
    tab.leave();
    await pass(HEARTBEAT);
    const session = localStorage.getItem(AI_SESSION_ID_KEY)!;
    expect({
      answer, project: sessionOnRelay(session)?.openProductId,
      listeners: listenersOn(session), locked: webLocks.held.includes(sessionLockName(session)),
    }).toEqual({ answer: false, project: "P1", listeners: 0, locked: false });

    act(() => sendChange(session, 1, "First"));
    await pass(COPY);
    expect(applied).toEqual([]);
    expect(await openTab(ALPHA).connect()).toBe(session);
    await pass(COPY);
    expect(applied).toEqual(["P1:1"]);
  });
});
