// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useEffect, useRef, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ACCOUNT_SIGNED_IN_TITLE, ACCOUNT_SIGNED_OUT_TITLE, CLOSE, REVIEW, SIGN_OUT, SIGNING_OUT, accountFullName,
  accountSavedText, accountSignedOutText, candidatesText, chipFirstName, signOutHint, type Provider,
} from "@ui/helpers/spert-account";
import { SCH_WORDS } from "../words";
import { lineCount, type Candidate } from "../core/candidates";
import type { SignInFailure } from "./sign-in-error";
import { SignInChoices, SignInError } from "./SignInChoices";
import { SignOutPrompt } from "./SignOutPrompt";
import { Segments } from "./Segments";
import type { AccountUser, UnsentChoice, UnsentQuestion } from "./types";
import { BTN_SECONDARY, CLOSE_X, LINK_BUTTON, MUTED, OVERLAY, PANEL, TEXT, TITLE } from "./styles";

/** The avatar's fill, as the chip's: the white initial on it measures 4.55 : 1. */
const AVATAR_FILL = "#0070f3";

export interface AccountDialogProps {
  open: boolean;
  /** × , Escape and the backdrop. The caller closes the dialog. */
  onClose: () => void;
  /** The chip: focus goes back to it when the dialog closes (§5). */
  returnFocusTo?: () => HTMLElement | null;
  /** Signed in: the signed-in view. Null: the signed-out view. */
  user: AccountUser | null;
  firebaseAvailable: boolean;
  signingIn: Provider | null;
  /** Shown in either view: a sign-in error signed out, `spert/setup-failed` once signed in (§6.3). */
  failure: SignInFailure | null;
  onSignIn: (provider: Provider) => void;
  /** The per-account phase's candidates (WP1 `Candidate`). Signed in only. */
  candidates: readonly Candidate[];
  onReview: () => void;
  signingOut: boolean;
  onSignOut: () => void;
  /** §8.1's question, or null. While it is open, Escape, × and the backdrop choose "Stay signed in". */
  unsent: UnsentQuestion | null;
  onUnsentChoice: (choice: UnsentChoice) => void;
  /** The Terms dialog, when open: rendered inside this dialog's tree so Radix layers it over this one (§6.1). */
  terms?: ReactNode;
}

function IdentityCard({ user }: Readonly<{ user: AccountUser }>) {
  const initial = chipFirstName(user.displayName, user.email).charAt(0).toUpperCase();
  return (
    <div className="flex items-center gap-3 rounded-lg bg-gray-50 dark:bg-gray-900 p-3" data-testid="account-identity">
      <span
        aria-hidden="true"
        className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-white text-sm font-medium"
        style={{ backgroundColor: AVATAR_FILL }}
      >
        {initial}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
          {accountFullName(user.displayName, user.email)}
        </p>
        {user.email && <p className={`${MUTED} truncate`}>{user.email}</p>}
      </div>
    </div>
  );
}

/** §5: the count and "Review…" when any candidate counts; "Review…" alone when only uncounted ones; else nothing. */
function CandidatesSummary({ candidates, onReview }: Readonly<{ candidates: readonly Candidate[]; onReview: () => void }>) {
  if (candidates.length === 0) return null;
  const n = lineCount(candidates);
  return (
    <p className={TEXT} data-testid="account-candidates">
      {n > 0 && <>{candidatesText(n, SCH_WORDS)} </>}
      <button type="button" onClick={onReview} className={LINK_BUTTON}>
        {REVIEW}
      </button>
    </p>
  );
}

function SignedInView({ p, user }: Readonly<{ p: AccountDialogProps; user: AccountUser }>) {
  return (
    <>
      <IdentityCard user={user} />
      <p className={TEXT}>{accountSavedText(SCH_WORDS)}</p>
      <CandidatesSummary candidates={p.candidates} onReview={p.onReview} />
      <SignInError failure={p.failure} />
      {p.unsent ? (
        <SignOutPrompt question={p.unsent} busy={p.signingOut} onChoose={p.onUnsentChoice} />
      ) : (
        <div className="space-y-2">
          <button type="button" onClick={p.onSignOut} disabled={p.signingOut} className={BTN_SECONDARY}>
            {p.signingOut ? SIGNING_OUT : SIGN_OUT}
          </button>
          <p className={MUTED}>
            <Segments value={signOutHint(SCH_WORDS)} />
          </p>
        </div>
      )}
    </>
  );
}

function SignedOutView({ p }: Readonly<{ p: AccountDialogProps }>) {
  return (
    <>
      <p className={TEXT}>
        <Segments value={accountSignedOutText(SCH_WORDS)} />
      </p>
      <SignInChoices
        firebaseAvailable={p.firebaseAvailable}
        signingIn={p.signingIn}
        failure={p.failure}
        onSignIn={p.onSignIn}
      />
    </>
  );
}

/**
 * The Account dialog (ACCOUNT-CONTRACT §5), the chip's one dialog: `role="dialog"`, `aria-modal="true"`, labelled by
 * its title, `data-sf="account"` (frame-check's account screen). **Focus starts on the title (`tabIndex={-1}`) at EVERY
 * opening** (Radix's `onOpenAutoFocus` fires at each mount of the content), and returns to the chip on close. ×,
 * Escape and the backdrop close it. No radios and no settings.
 *
 * While a popup is open or a sign-out runs, Escape and the backdrop do nothing. While §8.1's question is open, Escape
 * chooses "Stay signed in" and keeps the dialog open; × and the backdrop choose it and close the dialog.
 */
export function AccountDialog(p: Readonly<AccountDialogProps>) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const busy = p.signingIn !== null || p.signingOut;
  const user = p.user;
  const signedIn = user !== null;

  // A sign-in or sign-out inside the open dialog switches its view and removes the button that had focus: the title
  // takes it again. Openings are `onOpenAutoFocus`'s; this runs only when the view changes.
  const seenView = useRef(signedIn);
  useEffect(() => {
    if (seenView.current === signedIn) return;
    seenView.current = signedIn;
    titleRef.current?.focus();
  }, [signedIn]);

  const dismiss = () => {
    if (p.unsent) p.onUnsentChoice("stay");
    p.onClose();
  };

  return (
    <Dialog.Root open={p.open} onOpenChange={(next) => !next && dismiss()}>
      <Dialog.Portal>
        <Dialog.Overlay className={OVERLAY} data-testid="account-backdrop" />
        <Dialog.Content
          aria-modal="true"
          aria-describedby={undefined}
          data-sf="account"
          className={PANEL}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            titleRef.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            p.returnFocusTo?.()?.focus();
          }}
          onEscapeKeyDown={(e) => {
            if (busy) e.preventDefault();
            else if (p.unsent) {
              e.preventDefault();
              p.onUnsentChoice("stay");
            }
          }}
          onInteractOutside={(e) => {
            if (busy) e.preventDefault();
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title ref={titleRef} tabIndex={-1} className={TITLE}>
              {user ? ACCOUNT_SIGNED_IN_TITLE : ACCOUNT_SIGNED_OUT_TITLE}
            </Dialog.Title>
            <Dialog.Close aria-label={CLOSE} className={CLOSE_X}>
              ×
            </Dialog.Close>
          </div>
          {user ? <SignedInView p={p} user={user} /> : <SignedOutView p={p} />}
          {p.terms}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
