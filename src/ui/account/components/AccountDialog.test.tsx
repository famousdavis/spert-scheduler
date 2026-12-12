// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { AccountDialog, type AccountDialogProps } from "./AccountDialog";
import { TermsDialog } from "./TermsDialog";
import { candidate } from "./test-support";

/**
 * The Account dialog (ACCOUNT-CONTRACT §5) as frame-check's account screen reads it, and both views.
 *
 * Falsifiers (E9), each run once:
 *   F-AD1  `AccountDialog.tsx` `onOpenAutoFocus`: focus the title only at the FIRST opening (a global flag) →
 *          "focus starts on the title at EVERY opening" goes red.
 *   F-AD2  `AccountDialog.tsx`: drop `aria-modal="true"` → "role, aria-modal, data-sf" goes red.
 *   F-AD3  `AccountDialog.tsx` `CandidatesSummary`: `{n > 0 && …}` → always show the count → "Review… alone" goes red.
 */

function props(over: Partial<AccountDialogProps> = {}): AccountDialogProps {
  return {
    open: true,
    onClose: vi.fn(),
    user: null,
    firebaseAvailable: true,
    signingIn: null,
    failure: null,
    onSignIn: vi.fn(),
    candidates: [],
    onReview: vi.fn(),
    signingOut: false,
    onSignOut: vi.fn(),
    unsent: null,
    onUnsentChoice: vi.fn(),
    ...over,
  };
}

const SIGNED_IN = { displayName: "Davis, William W.", email: "william@example.com" };

/** Radix registers its outside-pointer listener a macrotask after mount. */
const tick = () => act(() => new Promise<void>((r) => setTimeout(r, 0)));

afterEach(cleanup);

describe("§5: the dialog's frame (frame-check's account screen)", () => {
  it("role, aria-modal, data-sf, labelled by its title inside it; no radios", () => {
    render(<AccountDialog {...props()} />);
    const d = screen.getByRole("dialog", { name: "Sign in" });
    expect(d).toHaveAttribute("aria-modal", "true");
    expect(d).toHaveAttribute("data-sf", "account");
    const title = document.getElementById(d.getAttribute("aria-labelledby")!)!;
    expect(d).toContainElement(title);
    expect(title).toHaveTextContent(/^Sign in$/);
    expect(title).toHaveAttribute("tabindex", "-1");
    expect(d.querySelectorAll('input[type="radio"], [role="radio"]')).toHaveLength(0);
  });

  it("focus starts on the title at EVERY opening, and returns to the chip on close", async () => {
    const chip = document.createElement("button");
    document.body.appendChild(chip);
    const p = props({ returnFocusTo: () => chip });
    const { rerender } = render(<AccountDialog {...p} />);
    expect(document.activeElement).toHaveTextContent(/^Sign in$/);
    expect(document.activeElement).toHaveAttribute("tabindex", "-1");
    rerender(<AccountDialog {...p} open={false} />);
    await tick(); // Radix returns focus a macrotask after the content unmounts
    expect(document.activeElement).toBe(chip);
    rerender(<AccountDialog {...p} open />);
    expect(document.activeElement).toHaveTextContent(/^Sign in$/);
    expect(document.activeElement).toHaveAttribute("tabindex", "-1");
    rerender(<AccountDialog {...p} open={false} />);
    await tick();
    expect(document.activeElement).toBe(chip);
    rerender(<AccountDialog {...p} open />);
    expect(document.activeElement?.tagName).toBe("H2");
    chip.remove();
  });

  it("×, Escape and the backdrop close it", async () => {
    const onClose = vi.fn();
    render(<AccountDialog {...props({ onClose })} />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
    await tick();
    fireEvent.pointerDown(screen.getByTestId("account-backdrop"));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("while a popup is open, Escape and the backdrop do nothing", async () => {
    const onClose = vi.fn();
    render(<AccountDialog {...props({ onClose, signingIn: "microsoft" })} />);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await tick();
    fireEvent.pointerDown(screen.getByTestId("account-backdrop"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("a sign-in inside the open dialog switches its view, and the title takes focus again", () => {
    const p = props();
    const { rerender } = render(<AccountDialog {...p} />);
    screen.getByRole("button", { name: "Sign in with Google" }).focus();
    rerender(<AccountDialog {...p} user={SIGNED_IN} />);
    expect(screen.getByRole("dialog", { name: "Account" })).toBeInTheDocument();
    expect(document.activeElement).toHaveTextContent(/^Account$/);
  });

  it("the Terms dialog opens over it: Escape cancels the Terms only", () => {
    const onClose = vi.fn();
    const onCancel = vi.fn();
    render(<AccountDialog {...props({ onClose, terms: <TermsDialog open onAccept={vi.fn()} onCancel={onCancel} /> })} />);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("§5: signed out", () => {
  it("the text, Google then Microsoft (each named by its text), the note; nothing disabled", () => {
    render(<AccountDialog {...props()} />);
    const d = screen.getByRole("dialog");
    expect(d).toHaveTextContent(
      "When you sign in, SPERT® Scheduler shows the projects in your account. You can then open them on any device and " +
        "share them with other people. The projects saved in this browser stay here, and you can move them into your " +
        "account after you sign in.",
    );
    const g = within(d).getByRole("button", { name: "Sign in with Google" });
    const m = within(d).getByRole("button", { name: "Sign in with Microsoft" });
    expect(g.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(g).toBeEnabled();
    expect(m).toBeEnabled();
    expect(
      within(d).getByText("Microsoft sign-in requires a work or school account. For a personal account, use Google."),
    ).toBeInTheDocument();
    expect(within(d).queryByText("Sign-in isn't available in this build.")).toBeNull();
  });

  it("no Firebase: the title, both buttons disabled, the note, and the no-Firebase line", () => {
    render(<AccountDialog {...props({ firebaseAvailable: false })} />);
    const d = screen.getByRole("dialog", { name: "Sign in" });
    expect(within(d).getByRole("button", { name: "Sign in with Google" })).toBeDisabled();
    expect(within(d).getByRole("button", { name: "Sign in with Microsoft" })).toBeDisabled();
    expect(within(d).getByText(/^Microsoft sign-in requires/)).toBeInTheDocument();
    expect(within(d).getByText("Sign-in isn't available in this build.")).toBeInTheDocument();
  });

  it("while a popup is open both are disabled and the pressed one reads 'Signing in…'", () => {
    const onSignIn = vi.fn();
    const { rerender } = render(<AccountDialog {...props({ onSignIn })} />);
    fireEvent.click(screen.getByRole("button", { name: "Sign in with Microsoft" }));
    expect(onSignIn).toHaveBeenCalledWith("microsoft");
    rerender(<AccountDialog {...props({ onSignIn, signingIn: "microsoft" })} />);
    expect(screen.getByRole("button", { name: "Signing in…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sign in with Google" })).toBeDisabled();
  });
});

describe("§5: signed in", () => {
  it("the identity card (full name in reading order, email), the saved line, Sign out and its hint", () => {
    const onSignOut = vi.fn();
    render(<AccountDialog {...props({ user: SIGNED_IN, onSignOut })} />);
    const d = screen.getByRole("dialog", { name: "Account" });
    const card = within(d).getByTestId("account-identity");
    expect(card).toHaveTextContent("William W. Davis");
    expect(card).toHaveTextContent("william@example.com");
    expect(card.querySelector("[aria-hidden]")).toHaveTextContent(/^W$/);
    expect(within(d).getByText("Your projects are saved to your account.")).toBeInTheDocument();
    fireEvent.click(within(d).getByRole("button", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
    expect(d).toHaveTextContent("When you sign out, SPERT® Scheduler shows the projects saved in this browser.");
    expect(within(d).queryByRole("button", { name: /Sign in with/ })).toBeNull();
  });

  it("'Signing out…' while working, disabled", () => {
    render(<AccountDialog {...props({ user: SIGNED_IN, signingOut: true })} />);
    expect(screen.getByRole("button", { name: "Signing out…" })).toBeDisabled();
  });

  it("counted candidates: the count and Review…; dismissed and uncounted ones are not counted", () => {
    const onReview = vi.fn();
    const candidates = [
      candidate("Alpha"),
      candidate("Beta", { dismissed: true }),
      candidate("Gamma", { counted: false, label: "mayAlready" }),
    ];
    render(<AccountDialog {...props({ user: SIGNED_IN, candidates, onReview })} />);
    const line = screen.getByTestId("account-candidates");
    expect(line).toHaveTextContent(/^This browser has 1 project that isn't in your account\. Review…$/);
    fireEvent.click(within(line).getByRole("button", { name: "Review…" }));
    expect(onReview).toHaveBeenCalledTimes(1);
  });

  it("two counted: the plural", () => {
    render(<AccountDialog {...props({ user: SIGNED_IN, candidates: [candidate("A"), candidate("B")] })} />);
    expect(screen.getByTestId("account-candidates")).toHaveTextContent(
      /^This browser has 2 projects that aren't in your account\. Review…$/,
    );
  });

  it("only uncounted ones (dismissed, or may already be in your account): Review… alone", () => {
    const candidates = [candidate("A", { dismissed: true }), candidate("B", { counted: false, label: "mayAlready" })];
    render(<AccountDialog {...props({ user: SIGNED_IN, candidates })} />);
    expect(screen.getByTestId("account-candidates")).toHaveTextContent(/^Review…$/);
  });

  it("no candidates: no line and no Review…", () => {
    render(<AccountDialog {...props({ user: SIGNED_IN })} />);
    expect(screen.queryByTestId("account-candidates")).toBeNull();
    expect(screen.queryByRole("button", { name: "Review…" })).toBeNull();
  });
});
