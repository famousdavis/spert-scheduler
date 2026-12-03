// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

import { useAuth } from "@ui/providers/AuthProvider";
import { useStorage } from "@ui/providers/StorageProvider";
import { useProjectStore } from "./use-project-store";
import { INVITE_SESSION_KEY } from "@app/constants";
import {
  INVITE_CLAIM_SETTLED_EVENT,
  type InviteClaimSettledDetail,
  type SpertModelsChangedDetail,
} from "@infrastructure/firebase/invitation-types";
import { authEdge, fileClaimedRows } from "./useInvitationLanding";

vi.mock("@ui/providers/AuthProvider", () => ({ useAuth: vi.fn() }));
vi.mock("@ui/providers/StorageProvider", () => ({ useStorage: vi.fn() }));

/**
 * At 0% coverage before charter §3.2. Classified Tier 2 as "both providers + Firebase
 * invitation types", which was right but incomplete — the real obstacle is a FIFTH
 * resistance category the survey did not have a name for:
 *
 *   MODULE-LOAD-TIME SIDE EFFECT. An IIFE at the top of the module reads
 *   `?invite=` from the URL, strips it via history.replaceState and stashes it in
 *   sessionStorage — all at import time, before React renders. That is a deliberate
 *   v0.42.2 fix (the router's index redirect fires its own effect deepest-first and had
 *   already replaced the URL by the time Layout's effect ran), so it is not a defect.
 *   But it means the capture cannot be re-triggered by re-rendering: each case needs
 *   `vi.resetModules()` and a fresh dynamic import with the URL set first.
 *
 * Distinct from the other four: one mock (abstraction working), six mocks (design),
 * cannot-be-mocked (boundary), un-injected import (nothing to fix). This one is
 * "the work happens before the test can get a handle on it".
 */

const switchMode = vi.fn();

/**
 * Load the module fresh, with `search` already in place so the IIFE sees it.
 *
 * ⚠️ Returns the project store from the SAME fresh graph. `vi.resetModules()` re-evaluates
 * real modules but keeps mocked ones, so the top-level `useProjectStore` import above is a
 * DIFFERENT store instance from the one the reloaded hook reads — seeding that one had no
 * effect and the "does NOT switch when local projects exist" case passed switchMode
 * through while appearing to test the guard. The mocked providers are unaffected, which is
 * why only this one collaborator needed re-importing.
 */
async function loadWithUrl(search: string) {
  window.history.replaceState(null, "", `/${search}`);
  vi.resetModules();
  const store = (await import("./use-project-store")).useProjectStore;
  const hook = (await import("./useInvitationLanding")).useInvitationLanding;
  return { hook, store };
}

const setAuth = (user: unknown, firebaseAvailable = true) =>
  vi.mocked(useAuth).mockReturnValue({
    user,
    firebaseAvailable,
  } as unknown as ReturnType<typeof useAuth>);

/**
 * The claim's rows, in the real shape (`SpertModelsChangedDetail`). Until v0.91.1 these emits carried `{ modelName }`
 * alone; with WI-3's app filter, an appId-less row counts as another app's, so the fixture copies the type.
 */
type Row = SpertModelsChangedDetail["claimed"][number];
const row = (modelName: string, appId = "spertscheduler"): Row => ({ appId, modelId: `m-${modelName}`, modelName });

const emitModelsChanged = (claimed: Partial<Row>[]) =>
  act(() => {
    window.dispatchEvent(
      new CustomEvent("spert:models-changed", { detail: { claimed } }),
    );
  });

const emitSettled = (detail: InviteClaimSettledDetail | null) =>
  act(() => {
    window.dispatchEvent(new CustomEvent(INVITE_CLAIM_SETTLED_EVENT, { detail }));
  });

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  useProjectStore.setState({ projects: [] });
  setAuth(null);
  vi.mocked(useStorage).mockReturnValue({
    switchMode,
  } as unknown as ReturnType<typeof useStorage>);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useInvitationLanding", () => {
  describe("module-load URL capture", () => {
    it("stays idle and touches nothing when there is no invite token", async () => {
      const { hook } = await loadWithUrl("");
      const { result } = renderHook(() => hook());

      expect(result.current.state).toBe("idle");
      expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBeNull();
    });

    it("strips the token from the URL and stashes it before React renders", async () => {
      await loadWithUrl("?invite=tok-123");

      // Asserted BEFORE renderHook: the capture is the IIFE's, not an effect's.
      expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBe("tok-123");
      expect(window.location.search).toBe("");
    });

    it("enters pre_auth on mount when a token was captured", async () => {
      const { hook } = await loadWithUrl("?invite=tok-123");
      const { result } = renderHook(() => hook());
      expect(result.current.state).toBe("pre_auth");
    });

    it("preserves other query parameters while removing only `invite`", async () => {
      await loadWithUrl("?invite=tok-123&keep=yes");
      expect(window.location.search).toBe("?keep=yes");
      expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBe("tok-123");
    });
  });

  describe("auto-switch to cloud on arrival", () => {
    it("switches when Firebase is available and there are no local projects", async () => {
      const { hook } = await loadWithUrl("?invite=tok-123");
      renderHook(() => hook());
      expect(switchMode).toHaveBeenCalledWith("cloud");
    });

    it("does NOT switch when the user is already signed in (SD-6: auto-switch is for signed-out users)", async () => {
      // A crafted ?invite= link on an empty-list page must not silently flip a
      // signed-in user to cloud and skip the migration confirmation.
      setAuth({ uid: "u1" }, true);
      const { hook } = await loadWithUrl("?invite=tok-123");
      renderHook(() => hook());
      expect(switchMode).not.toHaveBeenCalled();
    });

    it("does NOT switch when local projects exist", async () => {
      // Lesson 28 — never wipe local data on invite-link arrival. The user gets a
      // Settings hint instead, and this is the guard that makes that true.
      const { hook, store } = await loadWithUrl("?invite=tok-123");
      store.setState({ projects: [{ id: "p1", name: "P1", scenarios: [] }] as never });
      // Premise: the store the HOOK will read really is the one just seeded.
      expect(store.getState().projects).toHaveLength(1);

      renderHook(() => hook());
      expect(switchMode).not.toHaveBeenCalled();
    });

    it("does NOT switch when Firebase is unavailable", async () => {
      setAuth(null, false);
      const { hook } = await loadWithUrl("?invite=tok-123");
      renderHook(() => hook());
      expect(switchMode).not.toHaveBeenCalled();
    });

    it("does not switch at all without an invite token", async () => {
      const { hook } = await loadWithUrl("");
      renderHook(() => hook());
      expect(switchMode).not.toHaveBeenCalled();
    });
  });

  describe("claims listener", () => {
    it("moves to claimed, records the names, and consumes the session key", async () => {
      const { hook } = await loadWithUrl("?invite=tok-123");
      const { result } = renderHook(() => hook());

      emitModelsChanged([row("Apollo"), row("Gemini")]);

      expect(result.current.state).toBe("claimed");
      expect(result.current.claimedNames).toEqual(["Apollo", "Gemini"]);
      // Consumed, so a late event cannot bring a second banner (Lesson 59).
      expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBeNull();
    });

    it("ignores the event when no invite is in flight", async () => {
      // A normal sign-in by a user who happens to have pending invitations must not
      // flash the banner — the session key is what distinguishes the two.
      const { hook } = await loadWithUrl("");
      const { result } = renderHook(() => hook());

      emitModelsChanged([row("Apollo")]);

      expect(result.current.state).toBe("idle");
      expect(result.current.claimedNames).toEqual([]);
    });

    it("ignores an event that claims nothing", async () => {
      const { hook } = await loadWithUrl("?invite=tok-123");
      const { result } = renderHook(() => hook());

      emitModelsChanged([]);

      expect(result.current.state).toBe("pre_auth");
      // The key survives, because nothing was claimed yet.
      expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBe("tok-123");
    });

    it("removes the listener on unmount", async () => {
      const { hook } = await loadWithUrl("?invite=tok-123");
      const { result, unmount } = renderHook(() => hook());
      unmount();

      emitModelsChanged([row("Apollo")]);
      expect(result.current.state).toBe("pre_auth"); // last rendered value, unchanged
    });
  });

  describe("30-second grace timer", () => {
    it("fails with the timeout wording and consumes the key when a signed-in claim never answers (WI-3: from claiming)", async () => {
      vi.useFakeTimers();
      setAuth({ uid: "u1" });
      const { hook } = await loadWithUrl("?invite=tok-123");
      const { result } = renderHook(() => hook());
      expect(result.current.state).toBe("claiming");

      act(() => { vi.advanceTimersByTime(30_000); });

      expect(result.current.state).toBe("failed");
      expect(result.current.settled).toBeNull();
      // Lesson 59: consumed, so a late answer cannot bring a second banner.
      expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBeNull();
    });

    it("does not start the timer while the user is signed out", async () => {
      vi.useFakeTimers();
      setAuth(null);
      const { hook } = await loadWithUrl("?invite=tok-123");
      const { result } = renderHook(() => hook());

      act(() => { vi.advanceTimersByTime(60_000); });

      expect(result.current.state).toBe("pre_auth");
      expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBe("tok-123");
    });

    it("does not fire before the full 30 seconds", async () => {
      vi.useFakeTimers();
      setAuth({ uid: "u1" });
      const { hook } = await loadWithUrl("?invite=tok-123");
      const { result } = renderHook(() => hook());

      act(() => { vi.advanceTimersByTime(29_999); });
      expect(result.current.state).toBe("claiming");
    });

    it("a settlement cancels the timer: 30 s later the answer's failure is still the one shown", async () => {
      vi.useFakeTimers();
      setAuth({ uid: "u1" });
      const { hook } = await loadWithUrl("?invite=tok-123");
      const { result } = renderHook(() => hook());
      emitSettled({ outcome: "none", email: "a@b.c" });

      act(() => { vi.advanceTimersByTime(60_000); });
      expect(result.current.state).toBe("failed");
      expect(result.current.settled).toEqual({ outcome: "none", email: "a@b.c" });
    });

    it("starts from sign-in, not from landing: signed out for a minute, then signed in, it fires 30 s after the sign-in", async () => {
      vi.useFakeTimers();
      setAuth(null);
      const { hook } = await loadWithUrl("?invite=tok-123");
      const { result, rerender } = renderHook(() => hook());
      act(() => { vi.advanceTimersByTime(60_000); });

      setAuth({ uid: "u1" });
      rerender();
      expect(result.current.state).toBe("claiming");
      act(() => { vi.advanceTimersByTime(29_999); });
      expect(result.current.state).toBe("claiming");
      act(() => { vi.advanceTimersByTime(1); });
      expect(result.current.state).toBe("failed");
    });
  });

  describe("dismiss", () => {
    it("returns to idle and consumes the session key", async () => {
      const { hook } = await loadWithUrl("?invite=tok-123");
      const { result } = renderHook(() => hook());

      act(() => result.current.dismiss());

      expect(result.current.state).toBe("idle");
      expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBeNull();
    });

    it("works from the claimed state too", async () => {
      const { hook } = await loadWithUrl("?invite=tok-123");
      const { result } = renderHook(() => hook());
      emitModelsChanged([row("Apollo")]);

      act(() => result.current.dismiss());
      expect(result.current.state).toBe("idle");
    });
  });
});

// -- WI-3 (v0.91.1): the claim's every outcome ------------------------------------------------------------

describe("WI-3: filing the claim's rows (fileClaimedRows, pure)", () => {
  it("no rows files nothing", () => {
    expect(fileClaimedRows([])).toBeNull();
  });

  it("only this app's rows (appId 'spertscheduler') are claimed here, by name, in order", () => {
    expect(fileClaimedRows([row("Story", "spertstorymap"), row("Apollo"), row("Gemini")])).toEqual({
      state: "claimed",
      names: ["Apollo", "Gemini"],
    });
  });

  it("a row carrying the consent id 'spert-scheduler' or Connect AI's 'scheduler' is another app's (note 4)", () => {
    expect(fileClaimedRows([row("A", "spert-scheduler")])).toEqual({ state: "claimed_elsewhere", apps: ["spert-scheduler"] });
    expect(fileClaimedRows([row("A", "scheduler")])).toEqual({ state: "claimed_elsewhere", apps: ["scheduler"] });
  });

  it("other apps' rows name each app once, in claim order, as the invitation email does", () => {
    const rows = [row("A", "spertstorymap"), row("B", "myscrumbudget"), row("C", "spertstorymap")];
    expect(fileClaimedRows(rows)).toEqual({ state: "claimed_elsewhere", apps: ["SPERT Story Map", "MyScrumBudget"] });
  });

  it("R9: an empty, blank or missing name is claimed as \"Untitled\"", () => {
    const rows: Partial<Row>[] = [row(""), row("   "), { appId: "spertscheduler", modelId: "m" }, row("Apollo")];
    expect(fileClaimedRows(rows)).toEqual({ state: "claimed", names: ["Untitled", "Untitled", "Untitled", "Apollo"] });
  });
});

describe("WI-3: the sign-in edges (authEdge, pure)", () => {
  it("pre_auth with a user moves to claiming; claiming without one goes idle (R2); nothing else moves", () => {
    expect(authEdge({ state: "pre_auth" }, true)).toEqual({ state: "claiming" });
    expect(authEdge({ state: "claiming" }, false)).toEqual({ state: "idle" });
    expect(authEdge({ state: "pre_auth" }, false)).toBeNull();
    expect(authEdge({ state: "claiming" }, true)).toBeNull();
    expect(authEdge({ state: "failed", settled: null }, false)).toBeNull();
    expect(authEdge({ state: "claimed", names: ["A"] }, false)).toBeNull();
    expect(authEdge({ state: "idle" }, true)).toBeNull();
  });
});

describe("WI-3: the hook's outcomes", () => {
  it("rows for this app reach claimed with only this app's names, and consume the key", async () => {
    const { hook } = await loadWithUrl("?invite=tok-123");
    const { result } = renderHook(() => hook());
    emitModelsChanged([row("Story", "spertstorymap"), row("Apollo")]);
    expect(result.current.state).toBe("claimed");
    expect(result.current.claimedNames).toEqual(["Apollo"]);
    expect(result.current.elsewhereApps).toEqual([]);
    expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBeNull();
  });

  it("rows for other apps only reach claimed_elsewhere, and consume the key", async () => {
    const { hook } = await loadWithUrl("?invite=tok-123");
    const { result } = renderHook(() => hook());
    emitModelsChanged([row("Story", "spertstorymap"), row("Mine", "spert-scheduler")]);
    expect(result.current.state).toBe("claimed_elsewhere");
    expect(result.current.elsewhereApps).toEqual(["SPERT Story Map", "spert-scheduler"]);
    expect(result.current.claimedNames).toEqual([]);
    expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBeNull();
  });

  it("R9: a nameless row for this app is claimed, as \"Untitled\", and the key is consumed", async () => {
    const { hook } = await loadWithUrl("?invite=tok-123");
    const { result } = renderHook(() => hook());
    emitModelsChanged([{ appId: "spertscheduler", modelId: "m1" }]);
    expect(result.current.state).toBe("claimed");
    expect(result.current.claimedNames).toEqual(["Untitled"]);
    expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBeNull();
  });

  it("no rows (settled none) reaches failed with the answer, and consumes the key", async () => {
    setAuth({ uid: "u1" });
    const { hook } = await loadWithUrl("?invite=tok-123");
    const { result } = renderHook(() => hook());
    emitSettled({ outcome: "none", email: "ford@example.com" });
    expect(result.current.state).toBe("failed");
    expect(result.current.settled).toEqual({ outcome: "none", email: "ford@example.com" });
    expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBeNull();
  });

  it("a refusal (settled error) reaches failed with its code", async () => {
    setAuth({ uid: "u1" });
    const { hook } = await loadWithUrl("?invite=tok-123");
    const { result } = renderHook(() => hook());
    emitSettled({ outcome: "error", code: "functions/unavailable" });
    expect(result.current.state).toBe("failed");
    expect(result.current.settled).toEqual({ outcome: "error", code: "functions/unavailable" });
  });

  it("R1: without the invite key, neither event shows anything — rows or settlement", async () => {
    setAuth({ uid: "u1" });
    const { hook } = await loadWithUrl("");
    const { result } = renderHook(() => hook());
    emitSettled({ outcome: "none", email: "ford@example.com" });
    expect(result.current.state).toBe("idle");
    emitSettled({ outcome: "error", code: "functions/internal" });
    expect(result.current.state).toBe("idle");
    emitModelsChanged([row("Story", "spertstorymap")]);
    expect(result.current.state).toBe("idle");
  });

  it("a settlement with no detail changes nothing and keeps the key", async () => {
    const { hook } = await loadWithUrl("?invite=tok-123");
    const { result } = renderHook(() => hook());
    emitSettled(null);
    expect(result.current.state).toBe("pre_auth");
    expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBe("tok-123");
  });

  it("the ordering trap: a settlement while still pre_auth reaches failed, and the sign-in after it does not overwrite it", async () => {
    setAuth(null);
    const { hook } = await loadWithUrl("?invite=tok-123");
    const { result, rerender } = renderHook(() => hook());
    expect(result.current.state).toBe("pre_auth");

    emitSettled({ outcome: "none", email: null });
    expect(result.current.state).toBe("failed");

    setAuth({ uid: "u1" });
    rerender();
    expect(result.current.state).toBe("failed");
    expect(result.current.settled).toEqual({ outcome: "none", email: null });
  });

  it("the ordering trap for rows: claimed while still pre_auth stays claimed after the sign-in", async () => {
    setAuth(null);
    const { hook } = await loadWithUrl("?invite=tok-123");
    const { result, rerender } = renderHook(() => hook());
    emitModelsChanged([row("Apollo")]);
    setAuth({ uid: "u1" });
    rerender();
    expect(result.current.state).toBe("claimed");
    expect(result.current.claimedNames).toEqual(["Apollo"]);
  });

  it("a sign-in moves pre_auth to claiming, keeping the key", async () => {
    setAuth(null);
    const { hook } = await loadWithUrl("?invite=tok-123");
    const { result, rerender } = renderHook(() => hook());
    setAuth({ uid: "u1" });
    rerender();
    expect(result.current.state).toBe("claiming");
    expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBe("tok-123");
  });

  it("R2: a sign-out during claiming goes idle and consumes the key", async () => {
    setAuth({ uid: "u1" });
    const { hook } = await loadWithUrl("?invite=tok-123");
    const { result, rerender } = renderHook(() => hook());
    expect(result.current.state).toBe("claiming");
    setAuth(null);
    rerender();
    expect(result.current.state).toBe("idle");
    expect(sessionStorage.getItem(INVITE_SESSION_KEY)).toBeNull();
  });

  it("dismiss from failed returns to idle", async () => {
    const { hook } = await loadWithUrl("?invite=tok-123");
    const { result } = renderHook(() => hook());
    emitSettled({ outcome: "error", code: "functions/internal" });
    act(() => result.current.dismiss());
    expect(result.current.state).toBe("idle");
    expect(result.current.settled).toBeNull();
  });
});
