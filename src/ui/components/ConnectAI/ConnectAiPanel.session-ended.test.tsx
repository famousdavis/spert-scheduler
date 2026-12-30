// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * What the Connect AI panel shows when the Read Mode switch is answered: after the account session has ended, no error
 * line; refused in its own session, the error line. The real hook and the real panel over the relay fake. What is
 * stored then is held in `use-ai-connectivity.session-ended.test.ts`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("firebase/firestore", async () => (await import("@ui/hooks/tests/connect-ai-relay")).relayFirestore);
vi.mock("@infrastructure/firebase/firebase", async () => {
  const { endOnRelay, relayDb } = await import("@ui/hooks/tests/connect-ai-relay");
  return {
    get db() {
      return relayDb();
    },
    isFirebaseAvailable: true,
    getTeardownAiSession: () => endOnRelay,
    getGeneratePairingCode: () => async () => ({ data: { code: "ABCDE-1234" } }),
  };
});

import { ConnectAiPanel } from "./ConnectAiPanel";
import { useAiConnectivity, type UseAiConnectivityResult } from "@ui/hooks/use-ai-connectivity";
import { relayFirestore, removeWebLocks, resetRelay } from "@ui/hooks/tests/connect-ai-relay";
import { endSession } from "@ui/account/session/session-end";
import type { Project } from "@domain/models/types";

const ALPHA = { id: "P1", name: "Alpha", scenarios: [] } as unknown as Project;
const PARAMS = {
  project: ALPHA, activeScenarioId: null, workCalendar: undefined,
  applyAiBatch: () => [], clearAiUndoFrame: () => {}, projectName: () => "Alpha",
};
const ERROR = "Couldn’t update permissions. Try again.";

function Page({ onRender }: { onRender: (ai: UseAiConnectivityResult) => void }) {
  const ai = useAiConnectivity(PARAMS);
  onRender(ai);
  return (
    <ConnectAiPanel
      open={ai.sessionState.sessionActive}
      onClose={() => {}}
      sessionState={ai.sessionState}
      onChangePermissions={ai.changePermissions}
      onDisconnect={ai.stopSession}
      feedItems={[]}
    />
  );
}

/** Connect AI is on, and "Turn on Read" is pressed in the panel. The answer is the test's to give. */
async function pressTheSwitch(): Promise<(how: "made" | "refused") => Promise<void>> {
  let ai!: UseAiConnectivityResult;
  render(<Page onRender={(now) => { ai = now; }} />);
  await act(async () => {
    const starting = ai.startSession(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(await starting, "Connect AI started").toBe(true);
  });
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const answer = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  const real = relayFirestore.updateDoc;
  vi.spyOn(relayFirestore, "updateDoc").mockImplementation((ref, data) =>
    "consentRead" in data ? answer : real(ref, data));
  fireEvent.click(screen.getByRole("button", { name: "Turn on Read" }));
  return (how) => act(async () => {
    if (how === "made") resolve();
    else reject({ code: "permission-denied" });
    await vi.advanceTimersByTimeAsync(10);
  });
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

describe("the panel, when the Read Mode switch is answered", () => {
  it.each(["made", "refused"] as const)("%s after the session has ended: no error line, and the switch stays as it was", async (how) => {
    const give = await pressTheSwitch();
    endSession();
    await give(how);
    expect(screen.queryByText(ERROR)).toBeNull();
    expect(screen.getByRole("button", { name: "Turn on Read" })).toBeInTheDocument();
  });

  it("control: refused in its own session, the error line is shown", async () => {
    const give = await pressTheSwitch();
    await give("refused");
    expect(screen.getByText(ERROR)).toBeInTheDocument();
  });

  it("control: made in its own session, Read is on and there is no error line", async () => {
    const give = await pressTheSwitch();
    await give("made");
    expect(screen.getByRole("button", { name: "Turn off Read" })).toBeInTheDocument();
    expect(screen.queryByText(ERROR)).toBeNull();
  });
});
