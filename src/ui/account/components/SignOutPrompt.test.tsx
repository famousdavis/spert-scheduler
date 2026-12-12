// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { AccountDialog, type AccountDialogProps } from "./AccountDialog";
import { SignOutPrompt } from "./SignOutPrompt";
import type { UnsentQuestion } from "./types";

/**
 * §8.1's question: "Some changes haven't reached your account yet." with three choices, "Stay signed in" the default.
 *
 * Falsifiers (E9), each run once:
 *   F-SO1  `SignOutPrompt.tsx`: delete the effect that focuses "Stay signed in" → "Stay signed in is the default" red.
 *   F-SO2  `AccountDialog.tsx` `onEscapeKeyDown`: drop the `p.unsent` branch → "Escape chooses Stay signed in" red.
 */

const BOTH: UnsentQuestion = { canKeep: true, lost: false };

afterEach(cleanup);

describe("§8.1: the three choices", () => {
  it("the prompt and the three choices, in order, each reported", () => {
    const onChoose = vi.fn();
    render(<SignOutPrompt question={BOTH} busy={false} onChoose={onChoose} />);
    const group = screen.getByRole("group", { name: "Some changes haven't reached your account yet." });
    const names = within(group).getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual(["Stay signed in", "Keep them in this browser and sign out", "Sign out anyway"]);
    for (const [name, choice] of [
      ["Stay signed in", "stay"],
      ["Keep them in this browser and sign out", "keep"],
      ["Sign out anyway", "anyway"],
    ] as const) {
      fireEvent.click(within(group).getByRole("button", { name }));
      expect(onChoose).toHaveBeenLastCalledWith(choice);
    }
    expect(screen.queryByText("Some changes in this tab weren't saved.")).toBeNull();
  });

  it("'Stay signed in' is the default: it has focus when the question appears", () => {
    render(<SignOutPrompt question={BOTH} busy={false} onChoose={vi.fn()} />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Stay signed in" }));
  });

  it("nothing can be held: no 'Keep them…'; something lost: the lost-changes line", () => {
    render(<SignOutPrompt question={{ canKeep: false, lost: true }} busy={false} onChoose={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Keep them in this browser and sign out" })).toBeNull();
    expect(screen.getByText("Some changes in this tab weren't saved.")).toBeInTheDocument();
  });

  it("busy: every choice disabled", () => {
    render(<SignOutPrompt question={BOTH} busy onChoose={vi.fn()} />);
    for (const b of screen.getAllByRole("button")) expect(b).toBeDisabled();
  });
});

describe("§8.1 in the Account dialog", () => {
  function dialog(over: Partial<AccountDialogProps>) {
    const p: AccountDialogProps = {
      open: true,
      onClose: vi.fn(),
      user: { displayName: "Pat Lee", email: "pat@example.com" },
      firebaseAvailable: true,
      signingIn: null,
      failure: null,
      onSignIn: vi.fn(),
      candidates: [],
      onReview: vi.fn(),
      signingOut: false,
      onSignOut: vi.fn(),
      unsent: BOTH,
      onUnsentChoice: vi.fn(),
      ...over,
    };
    render(<AccountDialog {...p} />);
    return p;
  }

  it("the question replaces Sign out", () => {
    dialog({});
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
    expect(screen.getByTestId("account-sign-out-prompt")).toBeInTheDocument();
  });

  it("Escape chooses Stay signed in and keeps the dialog open", () => {
    const p = dialog({});
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(p.onUnsentChoice).toHaveBeenCalledWith("stay");
    expect(p.onClose).not.toHaveBeenCalled();
  });

  it("× chooses Stay signed in and closes the dialog", () => {
    const p = dialog({});
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(p.onUnsentChoice).toHaveBeenCalledWith("stay");
    expect(p.onClose).toHaveBeenCalledTimes(1);
  });
});
