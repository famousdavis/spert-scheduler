// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// v0.91.0 (owner's decision D2, 2026-11-29): the pure helpers behind ending the earlier project's
// Connect AI session. The two sentences are the owner's approved words (SPERT Story Map's B15 R-4,
// word for word), pinned whole here so a later edit cannot drift them silently.

import { describe, it, expect } from "vitest";
import {
  BROWSER_CONNECTED_MS,
  isSessionInUse,
  changesWaiting,
  earlierSessionNotice,
} from "./ai-connectivity-utils";

const NOW = new Date("2026-11-29T12:00:00Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms);

describe("isSessionInUse", () => {
  it("follows the Web Lock wherever Web Locks answered", () => {
    expect(isSessionInUse(true, null, NOW)).toBe(true);
    expect(isSessionInUse(false, null, NOW)).toBe(false);
  });

  it("ignores a fresh heartbeat while Web Locks work: the same tab, seconds after leaving the project, ends it", () => {
    expect(isSessionInUse(false, ago(5_000), NOW)).toBe(false);
  });

  it("falls back to the heartbeat where Web Locks are missing: under 90 s counts, 90 s and over does not", () => {
    expect(isSessionInUse(null, ago(BROWSER_CONNECTED_MS - 1), NOW)).toBe(true);
    expect(isSessionInUse(null, ago(BROWSER_CONNECTED_MS), NOW)).toBe(false);
    expect(isSessionInUse(null, null, NOW)).toBe(false);
  });
});

describe("changesWaiting", () => {
  it("is true only when the relay's counter is past this browser's cursor", () => {
    expect(changesWaiting(3, 1)).toBe(true);
    expect(changesWaiting(3, 3)).toBe(false);
    expect(changesWaiting(0, 0)).toBe(false);
  });
});

describe("earlierSessionNotice — the owner's approved words", () => {
  it("the ended session, nothing waiting", () => {
    expect(earlierSessionNotice("Alpha", "Beta", false, false)).toBe(
      "Your earlier Connect AI session was for “Alpha”, so this is a new session for “Beta”. Give your AI the new code and tell it you are now in “Beta”.",
    );
  });

  it("the ended session, with changes the AI sent that were never applied", () => {
    expect(earlierSessionNotice("Alpha", "Beta", false, true)).toBe(
      "Your earlier Connect AI session was for “Alpha”, so this is a new session for “Beta”. Give your AI the new code and tell it you are now in “Beta”. Changes your AI sent for “Alpha” were not applied.",
    );
  });

  it("a session still open in another tab, which is not ended, so says nothing of its changes", () => {
    const line = "Your Connect AI session for “Alpha” is still open in another tab, so this is a new session for “Beta”. Give your AI the new code.";
    expect(earlierSessionNotice("Alpha", "Beta", true, false)).toBe(line);
    expect(earlierSessionNotice("Alpha", "Beta", true, true)).toBe(line);
  });

  it("no line when the earlier project cannot be named", () => {
    expect(earlierSessionNotice(undefined, "Beta", false, true)).toBeNull();
    expect(earlierSessionNotice(undefined, "Beta", true, false)).toBeNull();
  });
});
