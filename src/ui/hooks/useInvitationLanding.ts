// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useEffect, useState } from "react";
import { useAuth } from "@ui/providers/AuthProvider";
import { useStorage } from "@ui/providers/StorageProvider";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { INVITE_SESSION_KEY } from "@app/constants";
import {
  INVITE_CLAIM_SETTLED_EVENT,
  type InviteClaimSettledDetail,
  type SpertModelsChangedDetail,
} from "@infrastructure/firebase/invitation-types";
import { THIS_APP_ID, UNTITLED, appDisplayName } from "@ui/helpers/claim-wording";

/**
 * Drives the `?invite=<token>` landing flow (six states since v0.91.1, WI-3):
 *
 *   idle               — nothing to show
 *   pre_auth           — invite token captured; not signed in yet
 *   claiming           — signed in; AuthProvider has asked the server to claim ("Verifying invitation…")
 *   claimed            — rows for this app ("You now have access to: …")
 *   claimed_elsewhere  — rows, none for this app (accepted in another SPERT app)
 *   failed             — no rows, refused, or no answer within 30 s; `settled` says which (null: the timer)
 *
 * How the answer reaches this hook: AuthProvider's onAuthStateChanged fires the claim
 * (`providers/claim-pending-invitations.ts`) after the profile write and the Terms check, and BEFORE `setUser`. Its
 * answer arrives as one of two window events, possibly while this hook is still `pre_auth`. So the gate on every
 * outcome is the invite KEY, never the state (as before WI-3 for the success event; WI-3 ruling R1 keeps that), and
 * only `pre_auth` moves to `claiming`, so a settled `failed` is never overwritten by the sign-in.
 *
 *  - **Module-level URL capture** (runs synchronously when the module first
 *    loads, BEFORE React rendering): reads `?invite=` from
 *    `window.location.search`, strips it via `history.replaceState`, stashes
 *    the token in `sessionStorage[INVITE_SESSION_KEY]`, and stores it in a
 *    module-local sentinel. This is a v0.42.2 fix for a React effect-ordering
 *    bug: the router's `<Navigate to="/projects" replace />` index redirect
 *    fires its own `useEffect` deepest-first (children before parents), so
 *    by the time Layout's Effect 1 ran, the URL had already been replaced
 *    and the token was gone. Capturing at module load decouples from React's
 *    render/effect ordering entirely.
 *  - **Effect 1** (mount-only): if the module-level capture fired, transition
 *    to `pre_auth`. Pure React-state transition — no side effects on URL or
 *    sessionStorage (those are owned by the IIFE). It reads the module sentinel, never the key, so a reload of the
 *    tab does NOT bring the banner back, though the key survives it; a later sign-in from the header then shows the
 *    claim's outcome with no banner before it. Kept so (WI-3 ruling R19): that person did arrive by invite.
 *  - **Effect 2** ([state]): when entering `pre_auth`, auto-switches to cloud
 *    storage mode IFF Firebase is available AND there are zero local projects.
 *    Lesson 28: never wipe local data — if local projects exist, the user gets
 *    a Settings hint in the `claimed` banner instead.
 *  - **The sign-in edges** (`authEdge`) are applied during render, not in an effect, so they cost no
 *    `react-hooks/set-state-in-effect` warning (WI-3 contract note 20): `pre_auth` → `claiming` once a user is
 *    signed in; `claiming` → `idle`, the key consumed, when the user signs out (R2).
 *  - **Effect 3** ([]): `spert:models-changed` → `claimed` or `claimed_elsewhere` (`fileClaimedRows`). Gated on the
 *    `INVITE_SESSION_KEY` so a normal sign-in by a user with pending invitations doesn't flash a banner — only
 *    post-invite-link arrivals trigger this state.
 *  - **Effect 4** ([]): `spert:invite-claim-settled` → `failed`, gated on the key the same way.
 *  - **Effect 5** ([state]): the 30-second last resort, from `claiming`: `failed` with the timeout wording. Not the
 *    failure channel; every answer the server gives settles through Effect 3 or 4.
 *
 * Every outcome, the timer, sign-out during `claiming` and `dismiss()` consume the key before setting state (Lesson 59),
 * so a late event cannot bring a banner back.
 *
 * Lifted to `Layout.tsx` (single call site) so the state machine is one
 * instance and `state` can gate the other banners' visibility — a per-banner
 * call would create two independent listeners and dismiss states.
 */

// v0.42.2 fix — module-level URL capture. See top-of-file JSDoc for rationale.
// Idempotent across re-imports (HMR) and reloads: runs the read once when the
// module first evaluates; subsequent module re-evaluations find the URL
// already-stripped and become no-ops. Guarded for SSR.
let capturedTokenThisLoad: string | null = null;
(function captureInviteTokenEarly(): void {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  const token = params.get("invite");
  if (!token) return;
  params.delete("invite");
  const newSearch = params.toString();
  const newUrl =
    window.location.pathname +
    (newSearch ? `?${newSearch}` : "") +
    window.location.hash;
  window.history.replaceState(null, "", newUrl);
  sessionStorage.setItem(INVITE_SESSION_KEY, token);
  capturedTokenThisLoad = token;
})();

export type InvitationLandingState =
  | "idle"
  | "pre_auth"
  | "claiming"
  | "claimed"
  | "claimed_elsewhere"
  | "failed";

export interface UseInvitationLandingResult {
  state: InvitationLandingState;
  /** `claimed`: this app's claimed project names, a blank one as "Untitled" (R9). Empty in every other state. */
  claimedNames: string[];
  /** `claimed_elsewhere`: the other apps' display names, de-duplicated in claim order. Empty in every other state. */
  elsewhereApps: string[];
  /** `failed`: the settlement, or null when the 30-second timer fired. Null in every other state. */
  settled: InviteClaimSettledDetail | null;
  dismiss: () => void;
}

/** The hook's whole state, one value, so a transition can never leave a field from the previous state behind. */
export type Landing =
  | { state: "idle" | "pre_auth" | "claiming" }
  | { state: "claimed"; names: string[] }
  | { state: "claimed_elsewhere"; apps: string[] }
  | { state: "failed"; settled: InviteClaimSettledDetail | null };

type ClaimedRow = Partial<SpertModelsChangedDetail["claimed"][number]>;

/**
 * Files a `spert:models-changed` answer. The server claims every SPERT app's pending invitations for the address and
 * returns them all, so the filter key is the callable's appId (`THIS_APP_ID`, "spertscheduler"), never the consent id
 * ("spert-scheduler") or Connect AI's ("scheduler"). Any row for this app is `claimed`, a blank or missing name showing
 * as "Untitled" (WI-3 ruling R9); otherwise `claimed_elsewhere`, its apps de-duplicated in claim order. `null` for no
 * rows at all.
 */
export function fileClaimedRows(rows: readonly ClaimedRow[]): Landing | null {
  if (rows.length === 0) return null;
  const mine = rows.filter((r) => r.appId === THIS_APP_ID);
  if (mine.length > 0) {
    return {
      state: "claimed",
      names: mine.map((r) => (typeof r.modelName === "string" && r.modelName.trim() ? r.modelName : UNTITLED)),
    };
  }
  return { state: "claimed_elsewhere", apps: [...new Set(rows.map((r) => appDisplayName(String(r.appId))))] };
}

/**
 * The sign-in edges: `pre_auth` → `claiming` when a user is signed in; `claiming` → `idle` when the user signs out
 * (WI-3 ruling R2). Anything else stays, so a settlement that arrived while still `pre_auth` is never overwritten.
 */
export function authEdge(landing: Landing, signedIn: boolean): Landing | null {
  if (landing.state === "pre_auth" && signedIn) return { state: "claiming" };
  if (landing.state === "claiming" && !signedIn) return { state: "idle" };
  return null;
}

function hasInviteKey(): boolean {
  return sessionStorage.getItem(INVITE_SESSION_KEY) !== null;
}

function consumeInviteKey(): void {
  sessionStorage.removeItem(INVITE_SESSION_KEY);
}

const GRACE_TIMEOUT_MS = 30_000;

export function useInvitationLanding(): UseInvitationLandingResult {
  const { switchMode } = useStorage();
  const { user, firebaseAvailable } = useAuth();
  const [landing, setLanding] = useState<Landing>({ state: "idle" });
  const state = landing.state;

  // The sign-in edges, adjusted during render (React's "storing information from previous renders" pattern): the
  // condition is false again once the new state is in, so this settles in one extra render. Sign-out during
  // `claiming` consumes the key (R2), which is idempotent under StrictMode's double render.
  const edge = authEdge(landing, user !== null);
  if (edge !== null) {
    if (edge.state === "idle") consumeInviteKey();
    setLanding(edge);
  }

  // Effect 1 — pre_auth transition. Pure state-transition; the URL strip and
  // sessionStorage write are owned by the module-level IIFE (v0.42.2 fix).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (capturedTokenThisLoad) setLanding({ state: "pre_auth" });
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Effect 2 — Auto-flip to cloud mode when entering pre_auth, but only if the
  // user has no local projects (Lesson 28: never wipe local data on invite-link
  // arrival). SD-6 (v0.79.8 audit): only for a SIGNED-OUT user — a crafted invite
  // link on an empty-list page (/about, /changelog) must not silently switch a
  // signed-in user's storage mode and skip the migration confirmation.
  // Imperative project-count read — does NOT re-fire on count changes by design.
  useEffect(() => {
    if (state !== "pre_auth") return;
    if (!firebaseAvailable) return;
    if (user !== null) return;
    const localProjectCount = useProjectStore.getState().projects.length;
    if (localProjectCount > 0) return;
    switchMode("cloud");
  }, [state, firebaseAvailable, user, switchMode]);

  // Effect 3 — rows claimed. Gated on the SESSION_KEY so a normal sign-in
  // (not via invite link) won't flash the banner even if the user has pending
  // invitations on the backend. Registered once at mount; never re-registered.
  useEffect(() => {
    const onChanged = (e: Event) => {
      if (!hasInviteKey()) return;
      const detail = (e as CustomEvent<{ claimed?: ClaimedRow[] } | null>).detail;
      const filing = fileClaimedRows(detail?.claimed ?? []);
      if (filing === null) return;
      consumeInviteKey();
      setLanding(filing);
    };
    window.addEventListener("spert:models-changed", onChanged);
    return () => window.removeEventListener("spert:models-changed", onChanged);
  }, []);

  // Effect 4 — no rows, or refused: gated on the invite KEY, never on the state, because the claim fires before
  // setUser, so the answer can arrive while this hook is still `pre_auth`.
  useEffect(() => {
    const onSettled = (e: Event) => {
      if (!hasInviteKey()) return;
      const detail = (e as CustomEvent<InviteClaimSettledDetail | null>).detail;
      if (!detail) return;
      consumeInviteKey();
      setLanding({ state: "failed", settled: detail });
    };
    window.addEventListener(INVITE_CLAIM_SETTLED_EVENT, onSettled);
    return () => window.removeEventListener(INVITE_CLAIM_SETTLED_EVENT, onSettled);
  }, []);

  // Effect 5 — the 30-second last resort, from `claiming`: the claim never answered (Functions unreachable, a call that
  // never returned), and the banner says so rather than vanishing. Lesson 59: consume the key before setting state, so
  // a late answer cannot bring a second banner. A settlement leaves `claiming`, and this effect's cleanup clears the
  // timeout.
  useEffect(() => {
    if (state !== "claiming") return;
    const t = setTimeout(() => {
      consumeInviteKey();
      setLanding({ state: "failed", settled: null });
    }, GRACE_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [state]);

  return {
    state,
    claimedNames: landing.state === "claimed" ? landing.names : [],
    elsewhereApps: landing.state === "claimed_elsewhere" ? landing.apps : [],
    settled: landing.state === "failed" ? landing.settled : null,
    dismiss: () => {
      consumeInviteKey();
      setLanding({ state: "idle" });
    },
  };
}
