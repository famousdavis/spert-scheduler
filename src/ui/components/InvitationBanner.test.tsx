// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * WI-3 (v0.91.1): what the invitation banner shows in each state, and that it stays ONE node — its polite live region —
 * from the first visible state to the last (contract note 1, R8), including `pre_auth` with a signed-in user, which it
 * shows as `claiming` (R10). The hook is stubbed: the banner takes its result as props, so these tests drive the states
 * directly (note 20: with the sign-in edge applied in the hook, only a stubbed hook can show `pre_auth` with a user).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { UseInvitationLandingResult } from "@ui/hooks/useInvitationLanding";

const env = vi.hoisted(() => ({
  user: null as { uid: string } | null,
  firebaseAvailable: true,
  mode: "local" as "local" | "cloud",
}));

vi.mock("@ui/providers/AuthProvider", () => ({
  useAuth: () => ({ user: env.user, firebaseAvailable: env.firebaseAvailable }),
}));
vi.mock("@ui/providers/StorageProvider", () => ({ useStorage: () => ({ mode: env.mode }) }));

import { InvitationBanner } from "./InvitationBanner";

const props = (over: Partial<UseInvitationLandingResult>): UseInvitationLandingResult => ({
  state: "idle",
  claimedNames: [],
  elsewhereApps: [],
  settled: null,
  dismiss: vi.fn(),
  ...over,
});

const root = () => document.querySelector("[data-invitation-state]") as HTMLElement | null;

beforeEach(() => {
  env.user = null;
  env.firebaseAvailable = true;
  env.mode = "local";
});
afterEach(cleanup);

describe("each state's notice", () => {
  it("idle renders nothing", () => {
    const { container } = render(<InvitationBanner {...props({ state: "idle" })} />);
    expect(container).toBeEmptyDOMElement();
  });

  // v0.93.0 (ACCOUNT-CONTRACT §10): the signed-out banner says the module's sentence and offers the two sign-in buttons
  // (WP5's SignInChoices, through the one sign-in hook), as the Account dialog does. Rewritten from v0.92.3's "Sign in to
  // claim your invitation." and its three-way buttons. Falsifier: InvitationBanner.tsx · drop `<SignInChoices …/>` → red.
  it("pre_auth, signed out: info, the contract's sentence and the two sign-in buttons", () => {
    render(<InvitationBanner {...props({ state: "pre_auth" })} />);
    expect(root()).toHaveClass("sf-notice", "sf-notice--info");
    expect(root()).toHaveTextContent(
      "You've been invited to a SPERT® Scheduler project. Sign in with the email address that received this invitation.",
    );
    expect(screen.getByRole("button", { name: "Sign in with Google" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Sign in with Microsoft" })).toBeEnabled();
  });

  // v0.93.0: with no Firebase, both buttons stay, disabled, with the module's line (contract §5), as in the dialog.
  // Rewritten from "Cloud sign-in is unavailable in this build." Falsifier: pass `firebaseAvailable` true → red.
  it("pre_auth without Firebase: both sign-in buttons disabled, with the no-Firebase line", () => {
    env.firebaseAvailable = false;
    render(<InvitationBanner {...props({ state: "pre_auth" })} />);
    expect(screen.getByText("Sign-in isn't available in this build.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in with Google" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sign in with Microsoft" })).toBeDisabled();
  });

  it("R10: pre_auth with a signed-in user shows claiming's 'Verifying invitation…', never 'Signing you in…'", () => {
    env.user = { uid: "u1" };
    render(<InvitationBanner {...props({ state: "pre_auth" })} />);
    expect(root()).toHaveAttribute("data-invitation-state", "claiming");
    expect(root()).toHaveClass("sf-notice--info");
    expect(screen.getByText("Verifying invitation…")).toBeInTheDocument();
    expect(screen.queryByText(/Signing you in/)).toBeNull();
  });

  it("claiming: info, 'Verifying invitation…'", () => {
    env.user = { uid: "u1" };
    render(<InvitationBanner {...props({ state: "claiming" })} />);
    expect(root()).toHaveClass("sf-notice--info");
    expect(screen.getByText("Verifying invitation…")).toBeInTheDocument();
  });

  // v0.93.0 (contract §10: every local-mode tail is deleted). Falsifier: put back the hint → red.
  it("claimed signed out: success and the names, with no local-mode Settings hint", () => {
    env.user = { uid: "u1" };
    render(<InvitationBanner {...props({ state: "claimed", claimedNames: ["Apollo", "Gemini"] })} />);
    expect(root()).toHaveClass("sf-notice--success");
    expect(screen.getByText("You now have access to: Apollo, Gemini")).toBeInTheDocument();
    expect(screen.queryByText(/Switch to Cloud Storage/)).toBeNull();
  });

  it("claimed in cloud mode: no hint", () => {
    env.user = { uid: "u1" };
    env.mode = "cloud";
    render(<InvitationBanner {...props({ state: "claimed", claimedNames: ["Apollo"] })} />);
    expect(screen.queryByText(/Switch to Cloud Storage/)).toBeNull();
  });

  it("claimed_elsewhere: success, naming the other app", () => {
    env.user = { uid: "u1" };
    render(<InvitationBanner {...props({ state: "claimed_elsewhere", elsewhereApps: ["SPERT Story Map"] })} />);
    expect(root()).toHaveClass("sf-notice--success");
    expect(
      screen.getByText("Your invitation was accepted in SPERT Story Map, not in SPERT Scheduler. Open SPERT Story Map to see it."),
    ).toBeInTheDocument();
  });

  it("failed: caution, with the settlement's own words", () => {
    env.user = { uid: "u1" };
    const cases: [UseInvitationLandingResult["settled"], RegExp][] = [
      [{ outcome: "none", email: "ford@example.com" }, /No pending invitation was found for ford@example.com/],
      [{ outcome: "error", code: "functions/failed-precondition" }, /can't be accepted with this sign-in method/],
      [null, /couldn't confirm your invitation/],
    ];
    for (const [settled, text] of cases) {
      const { unmount } = render(<InvitationBanner {...props({ state: "failed", settled })} />);
      expect(root()).toHaveClass("sf-notice--caution");
      expect(screen.getByText(text)).toBeInTheDocument();
      unmount();
    }
  });

  it("the × dismisses, and keeps its own look in every state", () => {
    const dismiss = vi.fn();
    env.user = { uid: "u1" };
    render(<InvitationBanner {...props({ state: "failed", dismiss })} />);
    const x = screen.getByRole("button", { name: "Dismiss invitation banner" });
    expect(x).toHaveClass("absolute", "top-2", "right-2", "text-blue-600");
    expect(x).not.toHaveClass("sf-notice-dismiss");
    fireEvent.click(x);
    expect(dismiss).toHaveBeenCalledTimes(1);
  });
});

describe("R10 and R8: one root, one live region, from sign-in to the outcome", () => {
  it("pre_auth signed out → pre_auth signed in → claiming → failed keeps the same node, only its class changing", () => {
    const { rerender } = render(<InvitationBanner {...props({ state: "pre_auth" })} />);
    const first = root();
    expect(first).not.toBeNull();
    expect(first).toHaveAttribute("aria-live", "polite");
    expect(first).toHaveAttribute("role", "status");

    env.user = { uid: "u1" };
    rerender(<InvitationBanner {...props({ state: "pre_auth" })} />);
    expect(root()).toBe(first);
    expect(first).toHaveTextContent("Verifying invitation…");

    rerender(<InvitationBanner {...props({ state: "claiming" })} />);
    expect(root()).toBe(first);

    rerender(<InvitationBanner {...props({ state: "failed", settled: { outcome: "none", email: null } })} />);
    expect(root()).toBe(first);
    expect(first).toHaveClass("sf-notice--caution");
    expect(first).toHaveTextContent(/No pending invitation was found for the account you signed in with/);
  });

  it("claiming → claimed and claiming → claimed_elsewhere keep the node too", () => {
    env.user = { uid: "u1" };
    const { rerender } = render(<InvitationBanner {...props({ state: "claiming" })} />);
    const first = root();
    rerender(<InvitationBanner {...props({ state: "claimed", claimedNames: ["Apollo"] })} />);
    expect(root()).toBe(first);
    rerender(<InvitationBanner {...props({ state: "claimed_elsewhere", elsewhereApps: ["MyScrumBudget"] })} />);
    expect(root()).toBe(first);
  });
});
