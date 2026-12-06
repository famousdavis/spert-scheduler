// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Smoke tests for SignOutConfirmModal (v0.47.2).
 *
 * The modal interrupts user-initiated sign-out to inform the user that the
 * v0.42.6 M4 local-cache wipe is about to run. These tests lock the five
 * behaviors the modal must guarantee:
 *
 * TC-A — modal renders title + body when open
 * TC-B — Cancel fires onOpenChange(false) and does NOT fire onConfirm
 * TC-C — Sign out fires onConfirm
 * TC-D — Cancel is default-focused (non-destructive choice)
 * TC-E — it says what stays in this browser: the projects and settings it keeps
 *        for use without signing in, back as soon as the sign-out is done (WI-113)
 * TC-F/G — ACCT26 (v0.92.2): the words in each storage mode, whole. With local
 *        storage a sign-out removes nothing (owner ruling, 2026-12-06 (ACCT26 D5));
 *        cloud storage keeps every word it had.
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SignOutConfirmModal } from "./SignOutConfirmModal";

describe("SignOutConfirmModal", () => {
  it("TC-A: renders the title and body when open", () => {
    render(
      <SignOutConfirmModal
        open
        storage="cloud"
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    expect(screen.getByText("Sign out of cloud storage?")).toBeInTheDocument();
    expect(
      screen.getByText(/Your projects on this device will be removed/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/What gets removed:/i)).toBeInTheDocument();
    expect(screen.getByText(/What stays safe:/i)).toBeInTheDocument();
  });

  it("TC-B: Cancel fires onOpenChange(false) without onConfirm", () => {
    const onOpenChange = vi.fn();
    const onConfirm = vi.fn();
    render(
      <SignOutConfirmModal
        open
        storage="cloud"
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("TC-C: Sign out fires onConfirm", () => {
    const onOpenChange = vi.fn();
    const onConfirm = vi.fn();
    render(
      <SignOutConfirmModal
        open
        storage="cloud"
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("TC-D: Cancel is default-focused (non-destructive choice)", async () => {
    render(
      <SignOutConfirmModal
        open
        storage="cloud"
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    // Focus is scheduled via setTimeout(..., 0) inside a useEffect — wait
    // for the microtask to flush so the focus has actually landed.
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Cancel" }),
      );
    });
  });

  it("TC-E: says what stays here — this browser's own projects and settings, back as soon as the sign-out is done", () => {
    render(
      <SignOutConfirmModal
        open
        storage="cloud"
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    const stays = screen.getByText("What stays here:");
    const row = stays.parentElement;
    expect(row?.textContent?.replaceAll(/\s+/g, " ").trim()).toBe(
      "What stays here: Any projects and settings this browser keeps for use without signing in. They come back as soon as you have signed out.",
    );
    // The row after "What stays safe:", in the same markup.
    const safe = screen.getByText("What stays safe:");
    expect(safe.parentElement?.nextElementSibling).toBe(row);
    expect(stays.tagName).toBe(safe.tagName);
    expect(stays.className).toBe(safe.className);
    expect(row?.tagName).toBe(safe.parentElement?.tagName);
    expect(row?.className).toBe(safe.parentElement?.className);
  });

  /** The title, the description, then each detail row, as read: whitespace collapsed. */
  function wordsShown(): string[] {
    const flat = (el: Element | null | undefined) => el?.textContent?.replaceAll(/\s+/g, " ").trim() ?? "";
    const dialog = screen.getByRole("dialog");
    const rows = dialog.querySelector("div.space-y-2");
    return [
      flat(dialog.querySelector("h2")),
      flat(dialog.querySelector("p")),
      ...Array.from(rows?.children ?? []).map((row) => flat(row)),
    ];
  }

  it("TC-F: with cloud storage chosen, every word is as before", () => {
    render(<SignOutConfirmModal open storage="cloud" onOpenChange={vi.fn()} onConfirm={vi.fn()} />);
    expect(wordsShown()).toEqual([
      "Sign out of cloud storage?",
      "Your projects on this device will be removed when you sign out. They're safe in cloud storage and will reappear the next time you sign in.",
      "What gets removed: The locally-cached copy of your cloud projects in this browser profile. This prevents the next person who uses this device from reading your data.",
      "What stays safe: Everything in your cloud account. Sign in again on any device and all your projects come back.",
      "What stays here: Any projects and settings this browser keeps for use without signing in. They come back as soon as you have signed out.",
    ]);
  });

  it("TC-G: with local storage chosen, it says nothing is removed and the work saved while signed in stays hidden here", () => {
    render(<SignOutConfirmModal open storage="local" onOpenChange={vi.fn()} onConfirm={vi.fn()} />);
    expect(wordsShown()).toEqual([
      "Sign out?",
      "Nothing is removed when you sign out. The projects and settings you saved in this browser while signed in stay here, hidden, and come back the next time you sign in to this browser with this account.",
      "What stays hidden: The projects and settings you saved while signed in. They are only in this browser, not in cloud storage, so they are not on your other devices, and the next person who uses this device does not see them.",
      "What stays here: Any projects and settings this browser keeps for use without signing in. They come back as soon as you have signed out.",
    ]);
    expect(screen.getByRole("dialog", { name: "Sign out?" })).toBeInTheDocument();
  });
});
