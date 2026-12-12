// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useCallback, useState } from "react";
import { useLocation } from "react-router-dom";
import { useShallow } from "zustand/react/shallow";
import { SETUP_FAILED } from "@ui/helpers/spert-account";
import { isFirebaseAvailable } from "@infrastructure/firebase/firebase";
import { useDateFormat } from "@ui/hooks/use-date-format";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { AccountChip } from "./components/AccountChip";
import { AccountDialog } from "./components/AccountDialog";
import { TermsDialog } from "./components/TermsDialog";
import { UploadDialog } from "./components/UploadDialog";
import {
  CandidatesLineNotice, MovedLineNotice, SignedOutElsewhereNotice, TermsSignOutNotice,
} from "./components/AccountNotices";
import { RestoreBody } from "./components/RestoreBody";
import { UnreachableBody } from "./components/UnreachableBody";
import type { SignInFailure } from "./components/sign-in-error";
import { lineCount } from "./core/candidates";
import { readMovedLine, removeMovedLine, type MovedLine } from "./core/records";
import {
  closeAccountDialog, openAccountDialog, useSessionStore,
} from "./session/session-store";
import { continueWithoutSigningIn, resolveUnsent, retryRestore, signOutByChoice } from "./session/controller";
import { useSignIn } from "./session/use-sign-in";
import { COLLECTION_PATH } from "./session/navigation";
import { dismissElsewhereNotice, dismissTermsNotice, useAccountNoticesStore } from "./session/notices";
import { closeUploadDialog, openUpload, useAccountStateStore } from "./session/account-state";
import { closeMoveResult, dismissCountedCandidates, moveTicked } from "./session/account-phase";
import { retryAccountLoad } from "./session/account-load";

/**
 * The account's surfaces, wired (v0.93.0, ACCT26 WP4c; ACCOUNT-CONTRACT §4, §5, §7, §9, §11.1): WP5's presentational
 * components fed from the session (`session-store`), the account's state (`account-state`) and the one sign-in hook.
 * The frame (`Layout`) places them: the chip in the brand row, the dialogs once, the notices in the notices slot in
 * §11.1's order, and the restoring and unreachable bodies.
 */

/** The chip (§4): focus returns to it from the Account dialog (§5). */
const chipElement = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-sf="chip"]');

/** A local calendar date, `YYYY-MM-DD`, of an ISO time: the user's Date Format formats it. */
function localDay(iso: string): string | null {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const d = new Date(t);
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The upload dialog's "Created ‹date›" and the moved line's date, in the user's Date Format. */
function useFormatInstant(): (iso: string) => string | null {
  const format = useDateFormat();
  return useCallback(
    (iso: string) => {
      const day = localDay(iso);
      return day ? format(day) : null;
    },
    [format],
  );
}

/** The account chip, in every state (§4). */
export function AccountChipButton() {
  const { status, user } = useSessionStore(useShallow((s) => ({ status: s.status, user: s.user })));
  return (
    <AccountChip
      state={status}
      user={user}
      firebaseAvailable={isFirebaseAvailable}
      onOpen={openAccountDialog}
    />
  );
}

/** §6.3's `spert/setup-failed`, once signed in; a sign-in failure signed out. */
function dialogFailure(signedIn: boolean, setupFailed: boolean, signInFailure: SignInFailure | null) {
  if (!signedIn) return signInFailure;
  return setupFailed ? { code: SETUP_FAILED, provider: "google" as const } : null;
}

/** The Account dialog (§5), the Terms dialog over it (§6.1), and the upload dialog (§7.3, §7.4). */
export function AccountDialogHost() {
  const s = useSessionStore(
    useShallow((x) => ({
      status: x.status, user: x.user, open: x.dialogOpen, signingOut: x.signingOut, unsent: x.unsent,
      setupFailed: x.setupFailed,
    })),
  );
  const signIn = useSignIn();
  const candidates = useAccountStateStore((x) => x.candidates);
  const signedIn = s.status === "signedIn" && s.user !== null;
  return (
    <>
      <AccountDialog
        open={s.open}
        onClose={closeAccountDialog}
        returnFocusTo={chipElement}
        user={signedIn ? s.user : null}
        firebaseAvailable={isFirebaseAvailable}
        signingIn={signIn.signingIn}
        failure={dialogFailure(signedIn, s.setupFailed, signIn.failure)}
        onSignIn={signIn.signIn}
        candidates={signedIn ? candidates : []}
        onReview={() => {
          closeAccountDialog();
          openUpload(false);
        }}
        signingOut={s.signingOut}
        onSignOut={() => void signOutByChoice()}
        unsent={s.unsent}
        onUnsentChoice={(c) => void resolveUnsent(c)}
        terms={
          <TermsDialog open={signIn.termsOpen} onAccept={signIn.acceptTerms} onCancel={signIn.cancelTerms} />
        }
      />
      {signedIn && <UploadHost email={s.user?.email ?? ""} />}
    </>
  );
}

function UploadHost({ email }: Readonly<{ email: string }>) {
  const { candidates, upload } = useAccountStateStore(useShallow((x) => ({ candidates: x.candidates, upload: x.upload })));
  const formatDate = useFormatInstant();
  return (
    <UploadDialog
      open={upload.open}
      email={email}
      candidates={candidates}
      firstVisit={upload.firstVisit}
      moving={upload.moving}
      result={upload.result}
      onMove={(ticked) => void moveTicked(ticked)}
      onNotNow={closeUploadDialog}
      onCloseResult={(keep) => void closeMoveResult(keep)}
      returnFocusTo={chipElement}
      formatDate={formatDate}
    />
  );
}

/** Notices 3 and 4 (§8.2, §8.3): the Terms sign-out, then signed out elsewhere. */
export function SessionNotices() {
  const { terms, elsewhere } = useAccountNoticesStore(useShallow((x) => ({ terms: x.terms, elsewhere: x.elsewhere })));
  return (
    <>
      {terms && <TermsSignOutNotice lost={terms.lost} onGotIt={dismissTermsNotice} />}
      {elsewhere && (
        <SignedOutElsewhereNotice held={elsewhere.held} lost={elsewhere.lost} onGotIt={dismissElsewhereNotice} />
      )}
    </>
  );
}

/** Notice 6 (§7.4, P3): signed out, after a move removed items from this browser and kept none of them. */
export function MovedLineSlot() {
  const signedOut = useSessionStore((x) => x.status === "signedOut");
  // Read at each render: the record is written by a move in this page or another tab, and removed by "Got it".
  const [, setGone] = useState(0);
  const formatDate = useFormatInstant();
  if (!signedOut) return null;
  const line: MovedLine | null = readMovedLine(localStorage);
  if (!line) return null;
  return (
    <MovedLineNotice
      n={line.n}
      date={formatDate(line.date) ?? line.date}
      onGotIt={() => {
        removeMovedLine(localStorage);
        setGone((n) => n + 1);
      }}
    />
  );
}

/** Notice 7 (§7.2): signed in, on the collection screen only, never while the account is unreachable. */
export function CandidatesLineSlot() {
  const { pathname } = useLocation();
  const signedIn = useSessionStore((x) => x.status === "signedIn");
  const unreachable = useProjectStore((x) => x.cloudLoadFailed);
  const count = useAccountStateStore((x) => lineCount(x.candidates));
  if (!signedIn || unreachable || pathname !== COLLECTION_PATH || count === 0) return null;
  return <CandidatesLineNotice count={count} onReview={() => openUpload(false)} onDismiss={dismissCountedCandidates} />;
}

/** §9.1: the body while a session restores with the hint (and during a change of person). */
export function RestoringBody() {
  const timedOut = useSessionStore((x) => x.restoreTimedOut);
  return (
    <RestoreBody timedOut={timedOut} onTryAgain={retryRestore} onContinue={() => void continueWithoutSigningIn()} />
  );
}

/** §9.4: signed in, the account's first load failed; "Try again" retries both reads. */
export function AccountUnreachableBody() {
  return <UnreachableBody onTryAgain={retryAccountLoad} />;
}
