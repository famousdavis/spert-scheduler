// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// B-04 — when sign-out cannot reach the server to end the Connect AI session,
// AiTeardownBanner tells the user in plain words (not only the console) and
// offers a retry. Pins the user-visible message and the auto-hide.

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";

const { getPendingMock, retryMock, clearMock } = vi.hoisted(() => ({
  getPendingMock: vi.fn<() => string | null>(),
  retryMock: vi.fn(() => Promise.resolve(true)),
  clearMock: vi.fn(),
}));

vi.mock("@app/ai-session-teardown", () => ({
  getPendingAiTeardownSessionId: getPendingMock,
  retryPendingAiTeardown: retryMock,
  clearPendingAiTeardown: clearMock,
  AI_TEARDOWN_CHANGED_EVENT: "spert:scheduler-ai-teardown-changed",
}));

import { AiTeardownBanner } from "./AiTeardownBanner";

beforeEach(() => {
  getPendingMock.mockReset();
  retryMock.mockReset().mockResolvedValue(true);
  clearMock.mockReset();
});

afterEach(cleanup);

describe("AiTeardownBanner", () => {
  it("renders nothing when no teardown is pending", () => {
    getPendingMock.mockReturnValue(null);
    const { container } = render(<AiTeardownBanner />);
    expect(container).toBeEmptyDOMElement();
  });

  it("warns the user, in plain words, and uses accurate guidance only", async () => {
    getPendingMock.mockReturnValue("sid-1");
    retryMock.mockResolvedValue(false); // on-mount retry fails so the banner stays

    render(<AiTeardownBanner />);

    expect(await screen.findByText(/AI assistant may still be connected/i)).toBeInTheDocument();
    expect(
      screen.getByText(/could not reach the server to end your Connect AI session/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/read and change your last-open project/i)).toBeInTheDocument();
    expect(screen.getByText(/keeps trying whenever you are online/i)).toBeInTheDocument();
    // The owner's exact last sentence (v0.94.2): use extends a session, up to 30 days from its start.
    expect(
      screen.getByText(
        /Otherwise the session ends on its own: seven days after it was last used, and 30 days after you connected at the latest\.$/
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(/within 7 days/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
    // NOT the false "reconnect then Disconnect ends it at once" claim —
    // reconnecting mints a new session id, so Disconnect ends that, not this one.
    expect(screen.queryByText(/reconnect/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/disconnect/i)).not.toBeInTheDocument();
  });

  it("hides once a teardown retry succeeds", async () => {
    let pending = true;
    getPendingMock.mockImplementation(() => (pending ? "sid-1" : null));
    retryMock.mockImplementation(() => {
      pending = false;
      return Promise.resolve(true);
    });

    render(<AiTeardownBanner />);

    await waitFor(() => {
      expect(
        screen.queryByText(/AI assistant may still be connected/i)
      ).not.toBeInTheDocument();
    });
    expect(retryMock).toHaveBeenCalled();
  });
});
