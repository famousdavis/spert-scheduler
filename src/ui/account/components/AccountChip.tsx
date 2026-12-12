// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Ref } from "react";
import {
  CHIP_LOCAL_ONLY, CHIP_RESTORING_TEXT, CHIP_SIGN_IN, chipAccessibleName, chipFirstName, type ChipState,
} from "@ui/helpers/spert-account";
import type { AccountUser } from "./types";

/** The avatar's fill: the white initial on it measures 4.55 : 1. Used only as the avatar's background. */
const AVATAR_FILL = "#0070f3";

function CloudIcon() {
  // `currentColor`, inside the action segment: the frame's link colour (5.25 / 6.73 : 1 on the page ground).
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path
        d="M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z"
        fill="currentColor"
      />
    </svg>
  );
}

function LockIcon() {
  // `currentColor`: beside "Local only" that is the state segment's muted text. No class, no fixed colour of its own.
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2" stroke="currentColor" strokeWidth="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export interface AccountChipProps {
  state: ChipState;
  /** Read only while signed in. */
  user: AccountUser | null;
  /** False in a build with no Firebase: the chip shows Signed out at once, whatever `state` says (§4). */
  firebaseAvailable: boolean;
  /** Opens the Account dialog. Never called while restoring. */
  onOpen: () => void;
  /** The chip's one button in every state: the Account dialog returns focus to it on close (§5). */
  buttonRef?: Ref<HTMLButtonElement>;
}

/**
 * The account chip (ACCOUNT-CONTRACT §4; FRAME §3, §6, §7 fix its geometry), on the frame's `.sf-chip`, with every
 * frame hook the pre-v0.93.0 chip carried (`data-sf="chip"`, `.sf-chip-state`, `.sf-chip-act`, no inline style but the
 * avatar's fill) and the adoption marker `data-sf-account="1"` (§15.2). ONE button in every state, never hidden, and it
 * never navigates:
 *
 *   Restoring   the box, muted "Account", no icon, no action segment; "Account, checking sign-in"; `aria-disabled`
 *   Signed out  lock · "Local only" │ "Sign in"; named "Sign in"; `aria-haspopup="dialog"`
 *   Signed in   22 px avatar · first name │ cloud; "Signed in as ‹first›. Open account."; `aria-haspopup="dialog"`
 *
 * The lock-icon signed-in state (local storage) is retired.
 */
export function AccountChip({ state, user, firebaseAvailable, onOpen, buttonRef }: Readonly<AccountChipProps>) {
  const shown: ChipState = firebaseAvailable ? state : "signedOut";

  if (shown === "restoring") {
    return (
      <button
        type="button"
        ref={buttonRef}
        aria-disabled="true"
        aria-label={chipAccessibleName("restoring", "")}
        className="sf-chip"
        data-sf="chip"
        data-sf-account="1"
      >
        <span className="sf-chip-state">
          <span>{CHIP_RESTORING_TEXT}</span>
        </span>
      </button>
    );
  }

  if (shown === "signedIn" && user) {
    const first = chipFirstName(user.displayName, user.email);
    return (
      <button
        type="button"
        ref={buttonRef}
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-label={chipAccessibleName("signedIn", first)}
        className="sf-chip"
        data-sf="chip"
        data-sf-account="1"
      >
        {/* State segment: avatar + first name. The avatar is 22 px, to fit the 30 px chip inside its 1 px border. */}
        <span className="sf-chip-state">
          <span
            className="w-[22px] h-[22px] shrink-0 rounded-full flex items-center justify-center text-white text-xs font-medium"
            style={{ backgroundColor: AVATAR_FILL }}
          >
            {first.charAt(0).toUpperCase()}
          </span>
          <span className="font-medium text-gray-900 dark:text-gray-100">{first}</span>
        </span>
        <span className="sf-chip-act">
          <CloudIcon />
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      ref={buttonRef}
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-label={chipAccessibleName("signedOut", "")}
      className="sf-chip"
      data-sf="chip"
      data-sf-account="1"
    >
      <span className="sf-chip-state">
        <LockIcon />
        <span>{CHIP_LOCAL_ONLY}</span>
      </span>
      <span className="sf-chip-act">{CHIP_SIGN_IN}</span>
    </button>
  );
}
