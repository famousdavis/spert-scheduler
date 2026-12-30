// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The Read Mode switch, answered after the account session has ended: nothing stored changes, and nothing on the page.
 * Answered in its own session it works as before, also when the project page was left first. The real hook over the
 * relay fake; each test gives the switch's answer. The rule undone is in `scripts/falsify-spec-session-ended.mjs`.
 */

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
import { copiesWrittenTo, relayFirestore, removeWebLocks, resetRelay, SESSIONS } from "./tests/connect-ai-relay";
import { AI_CONSENT_KEY, clearAiConnectivityKeys } from "@app/ai-connectivity-constants";
import { endSession } from "@ui/account/session/session-end";
import { fakeFirestore } from "@ui/account/tests/fakes/firestore";
import type { Project } from "@domain/models/types";

const ALPHA = { id: "P1", name: "Alpha", scenarios: [] } as unknown as Project;
/** Longer than the wait before a copy is written (2 s). */
const COPY = 3_000;

const pass = (ms: number) => act(async () => {
  await vi.advanceTimersByTimeAsync(ms);
});
const stored = () => localStorage.getItem(AI_CONSENT_KEY);
const storedRead = () => (JSON.parse(stored() ?? "null") as { read?: boolean } | null)?.read;
const copiesDeleted = (session: string) => fakeFirestore.writes
  .filter((w) => w.kind === "delete" && w.path === `${SESSIONS}/${session}/snapshot/current`).length;

/** Connect AI is on, with Read Mode the other way; the switch is pressed, and its answer is the test's to give. */
async function press(to: boolean) {
  const hook = renderHook(() => useAiConnectivity({
    project: ALPHA, activeScenarioId: null, workCalendar: undefined,
    applyAiBatch: () => [], clearAiUndoFrame: () => {}, projectName: () => "Alpha",
  }));
  await act(async () => {
    const starting = hook.result.current.startSession(!to);
    await vi.advanceTimersByTimeAsync(100);
    expect(await starting, "Connect AI started").toBe(true);
  });
  await pass(COPY);
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const answer = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  const real = relayFirestore.updateDoc;
  vi.spyOn(relayFirestore, "updateDoc").mockImplementation((ref, data) =>
    "consentRead" in data ? answer : real(ref, data));
  const result = hook.result.current.changePermissions(to);
  const session = hook.result.current.sessionState.sessionId!;
  return {
    session,
    state: () => hook.result.current.sessionState,
    leave: () => hook.unmount(),
    /** The answer comes; what the switch then reports to the panel, which shows an error on false. */
    give: async (how: "made" | "refused"): Promise<boolean> => {
      let ok = false;
      await act(async () => {
        if (how === "made") resolve();
        else reject({ code: "permission-denied" });
        ok = await result;
      });
      await pass(COPY);
      return ok;
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  resetRelay();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  removeWebLocks();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const CASES = [["on", true, "made"], ["on", true, "refused"], ["off", false, "made"], ["off", false, "refused"]] as const;

describe("the Read Mode switch, answered after its session has ended", () => {
  it.each(CASES)("%s (%s), %s, the page still there: nothing is stored, and nothing changes on it", async (_to, to, how) => {
    const change = await press(to);
    const [state, copies, deleted] = [change.state(), copiesWrittenTo(change.session).length, copiesDeleted(change.session)];
    endSession();
    clearAiConnectivityKeys(); // as the sign-out's Connect AI step does first
    expect(await change.give(how), "no error for the panel").toBe(true);
    expect(stored()).toBeNull();
    expect(change.state()).toEqual(state);
    expect([copiesWrittenTo(change.session).length, copiesDeleted(change.session)]).toEqual([copies, deleted]);
  });

  it.each(CASES)("%s (%s), %s, in the next session: the choice stored in it stays", async (_to, to, how) => {
    const change = await press(to);
    const deleted = copiesDeleted(change.session);
    endSession();
    clearAiConnectivityKeys();
    change.leave();
    const next = JSON.stringify({ version: 3, date: "2026-12-30T12:00:00.000Z", write: true, read: !to });
    localStorage.setItem(AI_CONSENT_KEY, next);
    await change.give(how);
    expect(stored()).toBe(next);
    expect(copiesDeleted(change.session)).toBe(deleted);
  });
});

describe("the Read Mode switch, answered in its own session (controls)", () => {
  it.each([["on", true], ["off", false]])("%s: the choice is stored and shown, and the copy follows it", async (_to, to) => {
    const change = await press(to);
    const copies = copiesWrittenTo(change.session).length;
    expect(await change.give("made")).toBe(true);
    expect([storedRead(), change.state().consentRead]).toEqual([to, to]);
    expect(copiesWrittenTo(change.session).length - copies).toBe(to ? 1 : 0);
    expect(copiesDeleted(change.session)).toBe(to ? 0 : 1);
  });

  it("refused: the choice stays as it was, and the panel is told", async () => {
    const change = await press(true);
    expect(await change.give("refused")).toBe(false);
    expect([storedRead(), change.state().consentRead]).toEqual([false, false]);
  });

  it("off, the project page left before the answer: the choice is stored, and the copy is deleted", async () => {
    const change = await press(false);
    change.leave();
    expect(await change.give("made")).toBe(true);
    expect(storedRead()).toBe(false);
    expect(copiesDeleted(change.session)).toBe(1);
  });
});
