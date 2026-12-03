// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/** WI-3 (v0.91.1): the banner's words for every outcome of the invitation claim, pinned whole (plan §3.4, R4, R15). */

import { describe, it, expect } from "vitest";
import {
  THIS_APP_ID,
  UNTITLED,
  CLAIMING_MESSAGE,
  CLAIM_TIMEOUT_MESSAGE,
  appDisplayName,
  listNames,
  claimedElsewhereMessage,
  claimNoneMessage,
  claimErrorMessage,
  describeClaimFailure,
} from "./claim-wording";

const TEMPORARY =
  "A temporary problem stopped the invitation from being accepted. Open the link from your invitation email to try again — the invitation is still pending.";

describe("the app's names", () => {
  it("this app's claim id is the callable's, not the consent id or Connect AI's", () => {
    expect(THIS_APP_ID).toBe("spertscheduler");
  });

  it("names each app as the invitation email does; an unknown id shows raw (R5), Object.prototype never", () => {
    expect(appDisplayName("spertscheduler")).toBe("SPERT Scheduler");
    expect(appDisplayName("spertstorymap")).toBe("SPERT Story Map");
    expect(appDisplayName("myscrumbudget")).toBe("MyScrumBudget");
    expect(appDisplayName("ganttapp")).toBe("GanttApp");
    expect(appDisplayName("spert-scheduler")).toBe("spert-scheduler");
    expect(appDisplayName("constructor")).toBe("constructor");
  });

  it("joins names as A · A and B · A, B and C", () => {
    expect(listNames([])).toBe("");
    expect(listNames(["A"])).toBe("A");
    expect(listNames(["A", "B"])).toBe("A and B");
    expect(listNames(["A", "B", "C"])).toBe("A, B and C");
  });

  it("R9's fallback name", () => {
    expect(UNTITLED).toBe("Untitled");
  });
});

describe("outcome 2: accepted in another app", () => {
  it("one app", () => {
    expect(claimedElsewhereMessage(["SPERT Story Map"])).toBe(
      "Your invitation was accepted in SPERT Story Map, not in SPERT Scheduler. Open SPERT Story Map to see it.",
    );
  });

  it("several apps: the plural sentence", () => {
    expect(claimedElsewhereMessage(["SPERT Story Map", "MyScrumBudget"])).toBe(
      "Your invitation was accepted in SPERT Story Map and MyScrumBudget, not in SPERT Scheduler. Open those apps to see them.",
    );
  });
});

describe("waiting, and outcome 5", () => {
  it("the waiting line", () => {
    expect(CLAIMING_MESSAGE).toBe("Verifying invitation…");
  });

  it("no answer in 30 s", () => {
    expect(CLAIM_TIMEOUT_MESSAGE).toBe(
      "We couldn't confirm your invitation. Check your connection, then open the link from your invitation email to try again.",
    );
    expect(describeClaimFailure(null)).toBe(CLAIM_TIMEOUT_MESSAGE);
  });
});

describe("outcome 3: no invitation found (R15's wording)", () => {
  it("names the address", () => {
    expect(claimNoneMessage("ford@example.com")).toBe(
      "No pending invitation was found for ford@example.com. If you have already accepted it, you should already have access. Otherwise, check that this is the address the invitation was sent to, or ask the person who invited you to send a new one.",
    );
  });

  it("a null or empty email reads 'the account you signed in with' (R4)", () => {
    const expected = claimNoneMessage("the account you signed in with");
    expect(claimNoneMessage(null)).toBe(expected);
    expect(claimNoneMessage("")).toBe(expected);
    expect(describeClaimFailure({ outcome: "none", email: null })).toBe(expected);
  });
});

describe("outcome 4: refused, by code only (W6)", () => {
  it("functions/failed-precondition", () => {
    expect(claimErrorMessage("functions/failed-precondition")).toBe(
      "Invitations can't be accepted with this sign-in method because its email address isn't verified. Sign in with Google or Microsoft instead.",
    );
  });

  it("functions/unauthenticated", () => {
    expect(claimErrorMessage("functions/unauthenticated")).toBe(
      "Your session expired before the invitation could be accepted. Sign in again, then open the link from your invitation email.",
    );
  });

  it("the three temporary codes, each with its functions/ prefix (R4)", () => {
    for (const code of ["functions/unavailable", "functions/internal", "functions/deadline-exceeded"]) {
      expect(claimErrorMessage(code)).toBe(TEMPORARY);
    }
    expect(claimErrorMessage("internal")).toBe(CLAIM_TIMEOUT_MESSAGE);
  });

  it("any other code gets outcome 5's words, never a server message", () => {
    expect(claimErrorMessage("functions/permission-denied")).toBe(CLAIM_TIMEOUT_MESSAGE);
    expect(claimErrorMessage("unknown")).toBe(CLAIM_TIMEOUT_MESSAGE);
    expect(claimErrorMessage("toString")).toBe(CLAIM_TIMEOUT_MESSAGE);
    expect(describeClaimFailure({ outcome: "error", code: "functions/not-found" })).toBe(CLAIM_TIMEOUT_MESSAGE);
  });

  it("describeClaimFailure routes an error by its code", () => {
    expect(describeClaimFailure({ outcome: "error", code: "functions/internal" })).toBe(TEMPORARY);
  });
});
