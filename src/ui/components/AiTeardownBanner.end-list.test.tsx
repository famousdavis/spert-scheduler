// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// A session ended silently (the list in ai-session-teardown) is retried by the banner's own load and back-online calls,
// with no teardown parked, and the banner stays hidden throughout. The real teardown module, a fake callable.

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

const call = vi.hoisted(() => vi.fn<(arg: { sessionId: string }) => Promise<unknown>>());
vi.mock("@infrastructure/firebase/firebase", () => ({
  db: { __db: true },
  isFirebaseAvailable: true,
  getTeardownAiSession: () => call,
}));
vi.mock("firebase/firestore", () => ({ doc: vi.fn(), deleteDoc: vi.fn(() => Promise.resolve()) }));

import { AI_END_LIST_KEY, AI_TEARDOWN_PENDING_KEY } from "@app/ai-connectivity-constants";
import { AiTeardownBanner } from "./AiTeardownBanner";

beforeEach(() => {
  localStorage.clear();
  call.mockReset().mockRejectedValue(new Error("unavailable"));
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("tries at load, tries again back online with nothing parked, and shows nothing", async () => {
  localStorage.setItem(AI_END_LIST_KEY, JSON.stringify(["s1"]));
  const { container } = render(<AiTeardownBanner />);
  await act(async () => {});
  expect(call).toHaveBeenCalledTimes(1);
  expect(container).toBeEmptyDOMElement();

  call.mockResolvedValue({});
  await act(async () => {
    window.dispatchEvent(new Event("online"));
  });
  expect(call).toHaveBeenCalledTimes(2);
  expect(localStorage.getItem(AI_END_LIST_KEY)).toBeNull();
  expect(localStorage.getItem(AI_TEARDOWN_PENDING_KEY)).toBeNull();
  expect(container).toBeEmptyDOMElement();
});
