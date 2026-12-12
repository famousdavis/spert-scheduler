// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SETUP_FAILED, type Provider } from "@ui/helpers/spert-account";
import { AccountDialog, type AccountDialogProps } from "./AccountDialog";
import { SignInChoices } from "./SignInChoices";
import type { SignInFailure } from "./sign-in-error";

/**
 * T11 (ACCOUNT-CONTRACT §6.3, §14): one set of sign-in errors, from the module, through ONE hook
 * (`useSignInErrorMessage`, rendered by `SignInError`) wherever a sign-in can start: the Account dialog and the
 * invitation banner's slot (`SignInChoices`, which WP4c puts in the banner). Every §6.3 code, both providers, against
 * the contract's table typed out here (never computed by the module), and the two surfaces' alerts byte-identical.
 *
 * Falsifiers (E9), each run once:
 *   F-T11a `sign-in-error.ts`: `failure.provider` → `"google"` → every Microsoft closed-popup row goes red.
 *   F-T11b `SignInChoices.tsx`: `role="alert"` → `role="status"` → every row with a message goes red.
 */

const CLOSED_MS =
  "If Microsoft showed an error or asked for an administrator's approval, your organization may not allow this app. " +
  "You can sign in with Google instead.";

/** §6.3's table, typed out: [code, provider, expected alert text or null for nothing]. */
const TABLE: readonly (readonly [string, Provider, string | null])[] = [
  ["auth/popup-closed-by-user", "google", null],
  ["auth/cancelled-popup-request", "google", null],
  ["auth/user-cancelled", "google", null],
  ["auth/popup-closed-by-user", "microsoft", CLOSED_MS],
  ["auth/cancelled-popup-request", "microsoft", CLOSED_MS],
  ["auth/user-cancelled", "microsoft", CLOSED_MS],
  ...(["google", "microsoft"] as const).flatMap((p) => [
    ["auth/popup-blocked", p, "Your browser blocked the sign-in window. Allow pop-ups for this site and try again."] as const,
    [
      "auth/account-exists-with-different-credential",
      p,
      "This email address already signs in with the other button. Use the one you used the first time: Google or Microsoft.",
    ] as const,
    ["auth/network-request-failed", p, "Sign-in couldn't reach the server. Check your connection and try again."] as const,
    ["auth/too-many-requests", p, "Too many sign-in attempts. Wait a few minutes and try again."] as const,
    ["auth/unauthorized-domain", p, "Sign-in isn't set up for this web address."] as const,
    [
      SETUP_FAILED,
      p,
      "Signed in, but your agreement to the Terms couldn't be recorded. SPERT® Scheduler will try again next time.",
    ] as const,
    ["auth/internal-error", p, "Sign-in failed. Please try again."] as const,
  ]),
];

function dialogProps(failure: SignInFailure | null): AccountDialogProps {
  return {
    open: true,
    onClose: vi.fn(),
    user: null,
    firebaseAvailable: true,
    signingIn: null,
    failure,
    onSignIn: vi.fn(),
    candidates: [],
    onReview: vi.fn(),
    signingOut: false,
    onSignOut: vi.fn(),
    unsent: null,
    onUnsentChoice: vi.fn(),
  };
}

/** The alert's text with its mark, and its markup, or null when nothing is shown. */
function alertIn(container: ParentNode): { text: string; html: string } | null {
  const alerts = [...container.querySelectorAll('[role="alert"]')];
  expect(alerts.length).toBeLessThanOrEqual(1);
  const a = alerts[0];
  return a ? { text: a.textContent ?? "", html: a.outerHTML } : null;
}

afterEach(cleanup);

describe("T11: every §6.3 code, in the Account dialog and in the banner's slot, the same words", () => {
  it.each(TABLE)("%s (%s)", (code, provider, expected) => {
    const failure = { code, provider };
    render(<AccountDialog {...dialogProps(failure)} />);
    const dialog = screen.getByRole("dialog");
    const inDialog = alertIn(dialog);
    cleanup();
    const { container } = render(
      <SignInChoices firebaseAvailable signingIn={null} failure={failure} onSignIn={vi.fn()} />,
    );
    const inBanner = alertIn(container);
    if (expected === null) {
      expect(inDialog).toBeNull();
      expect(inBanner).toBeNull();
      return;
    }
    expect(inDialog?.text).toBe(expected);
    expect(inBanner?.text).toBe(expected);
    expect(inBanner?.html).toBe(inDialog?.html);
  });

  it("the setup failure shows in the signed-in view too, with the title's mark inline", () => {
    render(
      <AccountDialog
        {...dialogProps({ code: SETUP_FAILED, provider: "google" })}
        user={{ displayName: "Pat Lee", email: "pat@example.com" }}
      />,
    );
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Signed in, but your agreement to the Terms couldn't be recorded.");
    expect(alert.querySelector(".sf-mark.sf-mark--inline")).toHaveTextContent("®");
  });

  it("errors sit under the note, and the next attempt (failure cleared) removes them", () => {
    const failure = { code: "auth/popup-blocked", provider: "google" as const };
    const { rerender } = render(<AccountDialog {...dialogProps(failure)} />);
    const note = screen.getByText("Microsoft sign-in requires a work or school account. For a personal account, use Google.");
    const alert = screen.getByRole("alert");
    expect(note.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    rerender(<AccountDialog {...dialogProps(null)} signingIn="google" />);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
