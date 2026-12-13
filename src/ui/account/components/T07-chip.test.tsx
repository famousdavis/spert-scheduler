// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ChipState } from "@ui/helpers/spert-account";
import { AccountChip } from "./AccountChip";
import type { AccountUser } from "./types";

/**
 * T7 (ACCOUNT-CONTRACT §4, §14): the chip's three states, their names and looks; never hidden; it never navigates; a
 * build with no Firebase shows Signed out at once. Plus the frame hooks the pre-v0.93.0 chip carried
 * (`AuthButton.frame.test.tsx`) and the adoption marker.
 *
 * Falsifiers (E9), each run once:
 *   F-T7a  `AccountChip.tsx`: `const shown: ChipState = firebaseAvailable ? state : "signedOut";` → `= state;`
 *          → "with no Firebase in the build, the chip is Signed out at once" goes red.
 *   F-T7b  `AccountChip.tsx`: the restoring button gains `onClick={onOpen}` → "Restoring … a click does nothing" red.
 */

const USER: AccountUser = { displayName: "Davis, William W.", email: "william@example.com" };

function chip(state: ChipState, opts: { firebase?: boolean; user?: AccountUser | null } = {}) {
  const onOpen = vi.fn();
  render(
    <AccountChip
      state={state}
      user={opts.user === undefined ? USER : opts.user}
      firebaseAvailable={opts.firebase ?? true}
      onOpen={onOpen}
    />,
  );
  return { button: screen.getByRole("button"), onOpen };
}

const inlineStyled = (el: HTMLElement) => [el, ...el.querySelectorAll("*")].filter((e) => e.hasAttribute("style"));

afterEach(cleanup);

describe("T7: the chip's three states", () => {
  it("Restoring: the box, muted 'Account', no icon, no action segment; named 'Account, checking sign-in'; a click does nothing", () => {
    const { button, onOpen } = chip("restoring");
    expect(button).toHaveAccessibleName("Account, checking sign-in");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toHaveAttribute("aria-haspopup");
    expect(button.children).toHaveLength(1);
    expect(button.children[0]!.getAttribute("class")).toBe("sf-chip-state");
    expect(button).toHaveTextContent(/^Account$/);
    expect(button.querySelector("svg")).toBeNull();
    expect(button.querySelector(".sf-chip-act")).toBeNull();
    fireEvent.click(button);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("Signed out: lock · 'Local only' │ 'Sign in'; named 'Sign in'; aria-haspopup=dialog; opens the dialog", () => {
    const { button, onOpen } = chip("signedOut", { user: null });
    expect(button).toHaveAccessibleName("Sign in");
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    expect(button).not.toHaveAttribute("aria-disabled");
    const [state, act] = [...button.children];
    expect(state!.getAttribute("class")).toBe("sf-chip-state");
    expect(state).toHaveTextContent(/^Local only$/);
    expect(act!.getAttribute("class")).toBe("sf-chip-act");
    expect(act).toHaveTextContent(/^Sign in$/);
    const lock = state!.querySelector("svg")!;
    expect(lock).not.toHaveAttribute("class");
    for (const shape of lock.querySelectorAll("[stroke]")) expect(shape.getAttribute("stroke")).toBe("currentColor");
    expect(inlineStyled(button)).toEqual([]);
    fireEvent.click(button);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("Signed in: 22 px avatar · first name in reading order │ cloud; 'Signed in as ‹first›. Open account.'", () => {
    const { button, onOpen } = chip("signedIn");
    expect(button).toHaveAccessibleName("Signed in as William. Open account.");
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    const [state, act] = [...button.children];
    expect(state!.getAttribute("class")).toBe("sf-chip-state");
    expect(state).toHaveTextContent(/^WWilliam$/);
    const avatar = screen.getByText("W");
    expect(inlineStyled(button)).toEqual([avatar]);
    expect(avatar.style.backgroundColor).toBe("rgb(0, 112, 243)");
    expect(avatar).toHaveClass("text-white", "w-[22px]", "h-[22px]");
    expect(act!.getAttribute("class")).toBe("sf-chip-act");
    expect(act!.querySelector("svg path")!.getAttribute("fill")).toBe("currentColor");
    expect(button.querySelector("rect")).toBeNull(); // the retired lock-icon signed-in state
    fireEvent.click(button);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("an email alone gives the first name its local part", () => {
    const { button } = chip("signedIn", { user: { displayName: null, email: "pat@example.com" } });
    expect(button).toHaveAccessibleName("Signed in as pat. Open account.");
  });
});

describe("T7: never hidden, never navigates, and the frame's hooks in every state", () => {
  it.each(["restoring", "signedOut", "signedIn"] as const)("%s", (state) => {
    const before = window.location.href;
    const { button } = chip(state);
    expect(button.tagName).toBe("BUTTON");
    expect(button).toHaveAttribute("type", "button");
    expect(button).toBeVisible();
    expect(button).not.toHaveAttribute("hidden");
    expect(button).not.toHaveAttribute("aria-hidden");
    expect(button.getAttribute("class")).toBe("sf-chip");
    expect(button).toHaveAttribute("data-sf", "chip");
    expect(button).toHaveAttribute("data-sf-account", "1");
    expect(button.closest("a")).toBeNull();
    expect(button.querySelector("a")).toBeNull();
    fireEvent.click(button);
    expect(window.location.href).toBe(before);
  });
});

describe("T7: with no Firebase in the build, the chip is Signed out at once", () => {
  it.each(["restoring", "signedIn", "signedOut"] as const)("asked for %s, it shows Signed out", (state) => {
    const { button } = chip(state, { firebase: false });
    expect(button).toHaveAccessibleName("Sign in");
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    expect(button).not.toHaveAttribute("aria-disabled");
    expect(button).toHaveTextContent("Local only");
  });
});
