// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useAuth } from "@ui/providers/AuthProvider";
import { useSignIn } from "@ui/account/session/use-sign-in";
import { SignInChoices } from "@ui/account/components/SignInChoices";
import { TermsDialog } from "@ui/account/components/TermsDialog";
import { Segments } from "@ui/account/components/Segments";
import { invitationSignedOutText } from "@ui/helpers/spert-account";
import { SCH_WORDS } from "@ui/account/words";
import type { InvitationLandingState, UseInvitationLandingResult } from "@ui/hooks/useInvitationLanding";
import { CLAIMING_MESSAGE, claimedElsewhereMessage, describeClaimFailure } from "@ui/helpers/claim-wording";

/**
 * Banner shown when the user arrives via an `?invite=<token>` URL.
 *
 * `useInvitationLanding()` is called once in `Layout.tsx` (sole call site) and
 * its result is passed down as props — calling the hook here would create a
 * second state machine with its own listeners and dismiss states.
 *
 * What it shows (v0.91.1, WI-3), as ONE frame notice whose variant follows the state:
 *
 *   invited            — `--info`, `pre_auth` signed out: the sign-in buttons, or "Cloud sign-in is unavailable in this
 *                        build." without Firebase
 *   claiming           — `--info`, "Verifying invitation…". Also `pre_auth` with a signed-in user (WI-3 ruling R10): the
 *                        claim fires before `setUser`, so that pairing lasts a commit; until v0.91.1 it read "Signing
 *                        you in…", and rendering nothing there would unmount the live region
 *   claimed            — `--success`, "You now have access to: …" (v0.93.0: the local-mode Settings hint is deleted, §10)
 *   claimed_elsewhere  — `--success`, the claim landed in another SPERT app
 *   failed             — `--caution`, no invitation found, refused, or no answer (the hook's `settled`)
 *   idle               — nothing
 *
 * The root is the polite live region, and it stays the same node from the first visible state to the last (WI-3
 * contract note 1, ruling R8), only its class changing, so each transition is announced: a claim's result arrives
 * without any page change. The × and the sign-in buttons keep their own look.
 */
type InvitationBannerProps = UseInvitationLandingResult;
type Visible = Exclude<InvitationLandingState, "idle">;
type Shown = "invited" | "claiming" | "claimed" | "claimed_elsewhere" | "failed";

function shownFor(state: Visible, signedIn: boolean): Shown {
  if (state === "pre_auth") return signedIn ? "claiming" : "invited";
  return state;
}

/** Whole class strings per state (the frame's notice variants, plan §3.4): waiting info, successes success, failure caution. */
const ROOT_CLASS: Readonly<Record<Shown, string>> = {
  invited: "sf-notice sf-notice--info relative no-print",
  claiming: "sf-notice sf-notice--info relative no-print",
  claimed: "sf-notice sf-notice--success relative no-print",
  claimed_elsewhere: "sf-notice sf-notice--success relative no-print",
  failed: "sf-notice sf-notice--caution relative no-print",
};

/**
 * Signed out (ACCOUNT-CONTRACT §10, v0.93.0): the contract's sentence, the two sign-in buttons and their note, the Terms
 * gate and §6.3's errors, through the ONE sign-in hook (`useSignIn`) and WP5's `SignInChoices`, as the Account dialog
 * shows them. With no Firebase both buttons are disabled with the no-Firebase line.
 */
function InvitedBody({ firebaseAvailable }: Readonly<{ firebaseAvailable: boolean }>) {
  const signIn = useSignIn();
  return (
    <>
      <p className="font-semibold">
        <Segments value={invitationSignedOutText(SCH_WORDS)} />
      </p>
      <SignInChoices
        firebaseAvailable={firebaseAvailable}
        signingIn={signIn.signingIn}
        failure={signIn.failure}
        onSignIn={signIn.signIn}
      />
      <TermsDialog open={signIn.termsOpen} onAccept={signIn.acceptTerms} onCancel={signIn.cancelTerms} />
    </>
  );
}

interface BodyProps {
  shown: Shown;
  props: InvitationBannerProps;
  firebaseAvailable: boolean;
}

function Body({ shown, props, firebaseAvailable }: Readonly<BodyProps>) {
  switch (shown) {
    case "invited":
      return <InvitedBody firebaseAvailable={firebaseAvailable} />;
    case "claiming":
      return <p>{CLAIMING_MESSAGE}</p>;
    case "claimed":
      return <p className="font-semibold">You now have access to: {props.claimedNames.join(", ")}</p>;
    case "claimed_elsewhere":
      return <p>{claimedElsewhereMessage(props.elsewhereApps)}</p>;
    case "failed":
      return <p>{describeClaimFailure(props.settled)}</p>;
  }
}

export function InvitationBanner(props: Readonly<InvitationBannerProps>) {
  const { user, firebaseAvailable } = useAuth();

  if (props.state === "idle") return null;
  const shown = shownFor(props.state, user !== null);

  // The frame's notice (FRAME26, contract §3 "Notices slot", v0.88.0): full column width, first in the slot. Its
  // colours, padding and radius are the stylesheet's. From v0.42.3 to v0.87.4 it was a centred 512 px card; the frame
  // gives every notice the column's width. `relative` stays: the dismiss × is positioned against the notice.
  return (
    <div role="status" aria-live="polite" className={ROOT_CLASS[shown]} data-invitation-state={shown}>
      <button
        type="button"
        onClick={props.dismiss}
        aria-label="Dismiss invitation banner"
        className="absolute top-2 right-2 text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-200 px-2 py-1 text-lg leading-none"
      >
        ×
      </button>

      {/* pr-6 reserves room for the absolutely-positioned dismiss button so long
          headings/subtitles don't collide with it. */}
      <div className="space-y-3 pr-6">
        <Body shown={shown} props={props} firebaseAvailable={firebaseAvailable} />
      </div>
    </div>
  );
}
