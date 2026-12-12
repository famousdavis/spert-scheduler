// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * WI-3 (v0.91.1), end to end in jsdom: the REAL AuthProvider fires the REAL claim module, whose event drives the REAL
 * landing hook and banner. Only Firebase's edges are replaced: the auth listener (driven by hand) and the claim callable
 * (each test sets its answer). Firebase is configured with no Firestore handle, so the profile write and the Terms check
 * return at once.
 *
 * Every test lands on `/?invite=tok-1` signed out, and the auth listener first reports `null`, as Firebase does on every
 * signed-out load (WI-3 contract note 23, condition 16): in Scheduler that startup null runs no cleanup, so the invite
 * key survives it. Then an UNVERIFIED Microsoft user signs in, as every microsoft.com sign-in is.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ComponentType } from "react";
import type { UseInvitationLandingResult } from "@ui/hooks/useInvitationLanding";

interface FakeUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  photoURL: string | null;
  providerData: { providerId: string }[];
}

const edges = vi.hoisted(() => ({
  emit: null as ((user: FakeUser | null) => Promise<void>) | null,
  answer: null as (() => Promise<unknown>) | null,
  calls: 0,
}));

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth: unknown, listener: (user: FakeUser | null) => Promise<void>) => {
    edges.emit = listener;
    return () => {
      edges.emit = null;
    };
  },
  signInWithPopup: () => Promise.resolve(),
  signOut: () => Promise.resolve(),
  GoogleAuthProvider: class {},
  OAuthProvider: class {
    setCustomParameters() {}
  },
}));

vi.mock("@infrastructure/firebase/firebase", () => ({
  auth: {},
  db: null,
  isFirebaseAvailable: true,
  getClaimPendingInvitations: () => () => {
    edges.calls += 1;
    return edges.answer ? edges.answer() : new Promise(() => {});
  },
  getSendInvitationEmail: () => null,
  getRevokeInvite: () => null,
  getResendInvite: () => null,
  getTeardownAiSession: () => null,
  getGeneratePairingCode: () => null,
}));

vi.mock("@infrastructure/firebase/firestore-driver", () => ({ FirestoreDriver: class {} }));

const INVITE_KEY = "spert:scheduler:invite-token";

const MICROSOFT_UNVERIFIED: FakeUser = {
  uid: "ms-1",
  email: "student@ufl.edu",
  emailVerified: false,
  displayName: "Student, Una",
  photoURL: null,
  providerData: [{ providerId: "microsoft.com" }],
};

/** Land on `/?invite=tok-1` and load the real providers, hook and banner fresh, so the URL capture runs. */
async function land(search = "?invite=tok-1") {
  window.history.replaceState(null, "", `/${search}`);
  vi.resetModules();
  const { AuthProvider, _resetSignOutFlagsForTests } = await import("@ui/providers/AuthProvider");
  const { StorageProvider } = await import("@ui/providers/StorageProvider");
  const { useInvitationLanding } = await import("@ui/hooks/useInvitationLanding");
  const { InvitationBanner } = await import("@ui/components/InvitationBanner");
  const { useNotificationStore } = await import("@ui/hooks/use-notification-store");
  _resetSignOutFlagsForTests();

  const Banner = InvitationBanner as ComponentType<UseInvitationLandingResult>;
  function Harness() {
    const invite = useInvitationLanding();
    return (
      <>
        <Banner {...invite} />
        <p data-testid="state">{invite.state}</p>
      </>
    );
  }
  render(
    <AuthProvider>
      <StorageProvider>
        <Harness />
      </StorageProvider>
    </AuthProvider>,
  );
  return { useNotificationStore };
}

async function authReports(user: FakeUser | null) {
  await act(async () => {
    await edges.emit?.(user);
  });
}

const state = () => screen.getByTestId("state").textContent;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  edges.emit = null;
  edges.answer = null;
  edges.calls = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "debug").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("WI-3 wiring: the real AuthProvider, claim module, hook and banner", () => {
  it("condition 16: a startup null keeps the key; then an unverified Microsoft sign-in claims, and the banner says so", async () => {
    edges.answer = () =>
      Promise.resolve({ data: { claimed: [{ appId: "spertscheduler", modelId: "p1", modelName: "Apollo" }] } });
    await land();
    expect(state()).toBe("pre_auth");

    await authReports(null);
    expect(state()).toBe("pre_auth");
    expect(sessionStorage.getItem(INVITE_KEY)).toBe("tok-1");
    // v0.93.0 (ACCOUNT-CONTRACT §10): the signed-out banner's sentence and its two sign-in buttons.
    expect(screen.getByRole("button", { name: "Sign in with Microsoft" })).toBeInTheDocument();

    await authReports(MICROSOFT_UNVERIFIED);
    await waitFor(() => expect(state()).toBe("claimed"));
    expect(edges.calls).toBe(1);
    expect(screen.getByText("You now have access to: Apollo")).toBeInTheDocument();
    expect(sessionStorage.getItem(INVITE_KEY)).toBeNull();
  });

  it("while the claim is in flight the banner says 'Verifying invitation…'", async () => {
    await land();
    await authReports(null);
    await authReports(MICROSOFT_UNVERIFIED);
    expect(state()).toBe("claiming");
    expect(screen.getByText("Verifying invitation…")).toBeInTheDocument();
    expect(edges.calls).toBe(1);
  });

  it("no rows: failed, naming the address the user signed in with", async () => {
    edges.answer = () => Promise.resolve({ data: { claimed: [] } });
    await land();
    await authReports(null);
    await authReports(MICROSOFT_UNVERIFIED);
    await waitFor(() => expect(state()).toBe("failed"));
    expect(screen.getByText(/No pending invitation was found for student@ufl.edu\./)).toBeInTheDocument();
  });

  it("another app's rows: accepted elsewhere, not a success naming another app's project", async () => {
    edges.answer = () =>
      Promise.resolve({ data: { claimed: [{ appId: "spertstorymap", modelId: "s1", modelName: "Backlog" }] } });
    await land();
    await authReports(null);
    await authReports(MICROSOFT_UNVERIFIED);
    await waitFor(() => expect(state()).toBe("claimed_elsewhere"));
    expect(screen.getByText(/accepted in SPERT Story Map, not in SPERT Scheduler/)).toBeInTheDocument();
    expect(screen.queryByText(/Backlog/)).toBeNull();
  });

  it("condition 12: a failed-precondition refusal shows the banner's words and NO toast (the personal-account toast is gone)", async () => {
    edges.answer = () => Promise.reject(Object.assign(new Error("refused"), { code: "functions/failed-precondition" }));
    const { useNotificationStore } = await land();
    await authReports(null);
    await authReports(MICROSOFT_UNVERIFIED);
    await waitFor(() => expect(state()).toBe("failed"));
    expect(screen.getByText(/can't be accepted with this sign-in method/)).toBeInTheDocument();
    expect(useNotificationStore.getState().notifications).toEqual([]);
    expect(screen.queryByText(/personal accounts/)).toBeNull();
    expect(console.error).not.toHaveBeenCalledWith("claimPendingInvitations failed:", "functions/failed-precondition");
  });

  it("R1: a sign-in without the invite link sees no banner, whatever the claim answers", async () => {
    edges.answer = () => Promise.resolve({ data: { claimed: [] } });
    await land("");
    await authReports(null);
    await authReports(MICROSOFT_UNVERIFIED);
    await act(async () => {
      await Promise.resolve();
    });
    expect(edges.calls).toBe(1);
    expect(state()).toBe("idle");
    expect(document.querySelector("[data-invitation-state]")).toBeNull();
  });
});
