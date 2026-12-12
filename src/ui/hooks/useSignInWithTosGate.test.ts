// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

vi.mock("@ui/account/session/controller", () => ({ popupSignIn: vi.fn() }));

import { useSignInWithTosGate } from "./useSignInWithTosGate";
import { popupSignIn } from "@ui/account/session/controller";
import { TOS_VERSION, LS_TOS_ACCEPTED_VERSION, LS_TOS_WRITE_PENDING } from "@app/legal-constants";

/**
 * v0.93.0 (ACCT26): the legacy names over `useSignIn`, the ONE Terms gate every sign-in entry point shares
 * (ACCOUNT-CONTRACT §6.1). The popup itself (`popupSignIn`: `prompt: 'select_account'` on both providers, D22) is the
 * session controller's and is pinned by `T11b-sign-in.test.ts`.
 *
 * Falsifiers (each run once; `wp4b/REPORT.md`): TG-F1 sign in with no current acceptance (skip the gate) → "with no
 * current acceptance" red; TG-F2 accept without storing the acceptance → "accept stores…" red.
 */

beforeEach(() => {
  localStorage.clear();
  vi.mocked(popupSignIn).mockReset();
  vi.mocked(popupSignIn).mockResolvedValue(null);
});

const setup = () => renderHook(() => useSignInWithTosGate());

describe("useSignInWithTosGate (v0.93.0: over useSignIn)", () => {
  it("starts with the Terms dialog closed and no failure", () => {
    const { result } = setup();
    expect(result.current.consentOpen).toBe(false);
    expect(result.current.failure).toBeNull();
  });

  describe("with no current acceptance", () => {
    it("opens the Terms dialog instead of the popup, for either provider", () => {
      const { result } = setup();
      act(() => result.current.handleGoogleClick());
      expect(result.current.consentOpen).toBe(true);
      expect(popupSignIn).not.toHaveBeenCalled();
      act(() => result.current.handleCancel());
      act(() => result.current.handleMicrosoftClick());
      expect(result.current.consentOpen).toBe(true);
      expect(popupSignIn).not.toHaveBeenCalled();
    });

    it("gates again rather than trusting an older version", () => {
      localStorage.setItem(LS_TOS_ACCEPTED_VERSION, "01-01-2020");
      const { result } = setup();
      act(() => result.current.handleGoogleClick());
      expect(result.current.consentOpen).toBe(true);
    });
  });

  it("with a current acceptance: the popup at once, and no write-pending flag (retired)", async () => {
    localStorage.setItem(LS_TOS_ACCEPTED_VERSION, TOS_VERSION);
    const { result } = setup();
    await act(async () => result.current.handleMicrosoftClick());
    expect(popupSignIn).toHaveBeenCalledWith("microsoft");
    expect(localStorage.getItem(LS_TOS_WRITE_PENDING)).toBeNull();
  });

  it("accept stores the acceptance, closes, and opens the popup for the provider first clicked", async () => {
    const { result } = setup();
    act(() => result.current.handleMicrosoftClick());
    await act(async () => result.current.handleAccept());
    expect(localStorage.getItem(LS_TOS_ACCEPTED_VERSION)).toBe(TOS_VERSION);
    expect(result.current.consentOpen).toBe(false);
    expect(popupSignIn).toHaveBeenCalledWith("microsoft");
  });

  it("cancel closes and writes nothing; a later bare accept does nothing", async () => {
    const { result } = setup();
    act(() => result.current.handleGoogleClick());
    act(() => result.current.handleCancel());
    expect(result.current.consentOpen).toBe(false);
    await act(async () => result.current.handleAccept());
    expect(popupSignIn).not.toHaveBeenCalled();
    expect(localStorage.getItem(LS_TOS_ACCEPTED_VERSION)).toBeNull();
  });

  it("a failed popup's code and provider come back as `failure`, and the next attempt clears it", async () => {
    localStorage.setItem(LS_TOS_ACCEPTED_VERSION, TOS_VERSION);
    vi.mocked(popupSignIn).mockResolvedValueOnce({ code: "auth/popup-blocked", provider: "google" });
    const { result } = setup();
    await act(async () => result.current.handleGoogleClick());
    expect(result.current.failure).toEqual({ code: "auth/popup-blocked", provider: "google" });
    await act(async () => result.current.handleGoogleClick());
    expect(result.current.failure).toBeNull();
  });
});
