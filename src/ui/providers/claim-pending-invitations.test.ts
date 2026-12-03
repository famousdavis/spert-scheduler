// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * WI-3 (v0.91.1): the invitation claim. The emailVerified guard is gone and only the guard; every answer reaches the
 * page as exactly one window event; a synchronous throw is settled, never thrown (R11); and only
 * `functions/failed-precondition` is logged at debug.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { User as FirebaseUser } from "firebase/auth";

const edges = vi.hoisted(() => ({
  enabled: true,
  /** What `getClaimPendingInvitations()` does: hand back this callable, return null, or throw. */
  getter: "callable" as "callable" | "null" | "throws",
  callable: vi.fn(),
}));

vi.mock("@app/featureFlags", () => ({
  get INVITATIONS_ENABLED() {
    return edges.enabled;
  },
}));

vi.mock("@infrastructure/firebase/firebase", () => ({
  getClaimPendingInvitations: () => {
    if (edges.getter === "throws") throw new Error("functions not ready");
    return edges.getter === "null" ? null : edges.callable;
  },
}));

import { claimPendingInvitationsAndNotify, CLAIM_DOWNGRADED_CODE } from "./claim-pending-invitations";
import { INVITE_CLAIM_SETTLED_EVENT } from "@infrastructure/firebase/invitation-types";

const user = (over: Partial<FirebaseUser> = {}) =>
  ({ uid: "u1", email: "ford@example.com", emailVerified: false, ...over }) as FirebaseUser;

const changed = vi.fn();
const settled = vi.fn();
const onChanged = (e: Event) => changed((e as CustomEvent).detail);
const onSettled = (e: Event) => settled((e as CustomEvent).detail);

/** Let the callable's promise and its `.then` run. */
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  edges.enabled = true;
  edges.getter = "callable";
  edges.callable.mockReset();
  changed.mockReset();
  settled.mockReset();
  window.addEventListener("spert:models-changed", onChanged);
  window.addEventListener(INVITE_CLAIM_SETTLED_EVENT, onSettled);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "debug").mockImplementation(() => {});
});

afterEach(() => {
  window.removeEventListener("spert:models-changed", onChanged);
  window.removeEventListener(INVITE_CLAIM_SETTLED_EVENT, onSettled);
  vi.restoreAllMocks();
});

describe("the guards: the kill switch and Functions, and nothing else", () => {
  it("calls the callable even when the email is unverified (every microsoft.com sign-in)", async () => {
    edges.callable.mockResolvedValue({ data: { claimed: [] } });
    claimPendingInvitationsAndNotify(user({ emailVerified: false }));
    await flush();
    expect(edges.callable).toHaveBeenCalledTimes(1);
    expect(edges.callable).toHaveBeenCalledWith({});
  });

  it("calls it for a verified email too", async () => {
    edges.callable.mockResolvedValue({ data: { claimed: [] } });
    claimPendingInvitationsAndNotify(user({ emailVerified: true }));
    await flush();
    expect(edges.callable).toHaveBeenCalledTimes(1);
  });

  it("the kill switch off: no call, nothing dispatched", async () => {
    edges.enabled = false;
    claimPendingInvitationsAndNotify(user());
    await flush();
    expect(edges.callable).not.toHaveBeenCalled();
    expect(changed).not.toHaveBeenCalled();
    expect(settled).not.toHaveBeenCalled();
  });

  it("no Functions (local-only mode): no call, nothing dispatched", async () => {
    edges.getter = "null";
    claimPendingInvitationsAndNotify(user());
    await flush();
    expect(edges.callable).not.toHaveBeenCalled();
    expect(changed).not.toHaveBeenCalled();
    expect(settled).not.toHaveBeenCalled();
  });
});

describe("exactly one event per answer", () => {
  it("rows: spert:models-changed with every app's rows, unfiltered and unchanged; no settled event", async () => {
    const claimed = [
      { appId: "spertstorymap", modelId: "s1", modelName: "Story" },
      { appId: "spertscheduler", modelId: "p1", modelName: "Apollo" },
    ];
    edges.callable.mockResolvedValue({ data: { claimed } });
    claimPendingInvitationsAndNotify(user());
    await flush();
    expect(changed).toHaveBeenCalledTimes(1);
    expect(changed).toHaveBeenCalledWith({ claimed });
    expect(settled).not.toHaveBeenCalled();
  });

  it("no rows: settled none, with the signed-in email; never spert:models-changed", async () => {
    edges.callable.mockResolvedValue({ data: { claimed: [] } });
    claimPendingInvitationsAndNotify(user());
    await flush();
    expect(settled).toHaveBeenCalledTimes(1);
    expect(settled).toHaveBeenCalledWith({ outcome: "none", email: "ford@example.com" });
    expect(changed).not.toHaveBeenCalled();
  });

  it("no rows and no email: settled none with a null email", async () => {
    edges.callable.mockResolvedValue({ data: { claimed: [] } });
    claimPendingInvitationsAndNotify(user({ email: null }));
    await flush();
    expect(settled).toHaveBeenCalledWith({ outcome: "none", email: null });
  });

  it("an answer with no data at all counts as no rows", async () => {
    edges.callable.mockResolvedValue({ data: undefined });
    claimPendingInvitationsAndNotify(user());
    await flush();
    expect(settled).toHaveBeenCalledWith({ outcome: "none", email: "ford@example.com" });
  });

  it("a rejection: settled error with its code, exactly once, and logged as an error", async () => {
    edges.callable.mockRejectedValue({ code: "functions/internal" });
    claimPendingInvitationsAndNotify(user());
    await flush();
    expect(settled).toHaveBeenCalledTimes(1);
    expect(settled).toHaveBeenCalledWith({ outcome: "error", code: "functions/internal" });
    expect(changed).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith("claimPendingInvitations failed:", "functions/internal");
  });

  it("a rejection without a string code settles as 'unknown'", async () => {
    edges.callable.mockRejectedValue(new Error("boom"));
    claimPendingInvitationsAndNotify(user());
    await flush();
    expect(settled).toHaveBeenCalledWith({ outcome: "error", code: "unknown" });
  });

  it("the settled event's name is the suite's", () => {
    expect(INVITE_CLAIM_SETTLED_EVENT).toBe("spert:invite-claim-settled");
  });
});

describe("R11: never throws synchronously", () => {
  it("a callable that throws as it is called is settled as an error, not thrown", async () => {
    edges.callable.mockImplementation(() => {
      throw Object.assign(new Error("sync"), { code: "functions/internal" });
    });
    expect(() => claimPendingInvitationsAndNotify(user())).not.toThrow();
    await flush();
    expect(settled).toHaveBeenCalledTimes(1);
    expect(settled).toHaveBeenCalledWith({ outcome: "error", code: "functions/internal" });
  });

  it("a getter that throws is settled too", async () => {
    edges.getter = "throws";
    expect(() => claimPendingInvitationsAndNotify(user())).not.toThrow();
    await flush();
    expect(settled).toHaveBeenCalledWith({ outcome: "error", code: "unknown" });
  });
});

describe("the debug downgrade is exactly one code wide", () => {
  it("functions/failed-precondition is logged at debug, not as an error", async () => {
    expect(CLAIM_DOWNGRADED_CODE).toBe("functions/failed-precondition");
    edges.callable.mockRejectedValue({ code: "functions/failed-precondition" });
    claimPendingInvitationsAndNotify(user());
    await flush();
    expect(console.debug).toHaveBeenCalledWith("claimPendingInvitations refused:", "functions/failed-precondition");
    expect(console.error).not.toHaveBeenCalled();
    expect(settled).toHaveBeenCalledWith({ outcome: "error", code: "functions/failed-precondition" });
  });

  it("positive control: functions/unauthenticated is still an error, never debug", async () => {
    edges.callable.mockRejectedValue({ code: "functions/unauthenticated" });
    claimPendingInvitationsAndNotify(user());
    await flush();
    expect(console.error).toHaveBeenCalledWith("claimPendingInvitations failed:", "functions/unauthenticated");
    expect(console.debug).not.toHaveBeenCalled();
  });
});
