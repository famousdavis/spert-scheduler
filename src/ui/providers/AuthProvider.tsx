// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useMemo } from "react";
import { isFirebaseAvailable } from "@infrastructure/firebase/firebase";
import { AccountProvider } from "@ui/account/AccountProvider";
import { popupSignIn, signOutByChoice } from "@ui/account/session/controller";
import { useSessionStore } from "@ui/account/session/session-store";
import { resetAccountSessionForTests } from "@ui/account/session/test-reset";

/**
 * v0.93.0 (ACCT26): a thin shim over the ONE session owner, `AccountProvider` (`src/ui/account/AccountProvider.tsx`),
 * for the consumers that read `useAuth()`. `user` is the SETTLED person (null while restoring and signed out);
 * `loading` is "restoring". The sign-in and sign-out logic, the Terms check, the profile writes and the notices all
 * live in `src/ui/account/session/`.
 *
 * ⚠️ Kept for the consumers WP4c rewires: `signInWithGoogle` / `signInWithMicrosoft` open the popup only (the Terms
 * gate is `useSignIn`'s), and `signOut` is the sign-out by choice (it can stop at §8.1's question).
 */

export { AccountProvider as AuthProvider };

/** Tests only (the pre-v0.93.0 name, kept for the existing suites): a new page's session. */
// eslint-disable-next-line react-refresh/only-export-components -- test-only reset, as before v0.93.0
export function _resetSignOutFlagsForTests(): void {
  resetAccountSessionForTests();
}

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  /** Restoring (§9.1). */
  loading: boolean;
  firebaseAvailable: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithMicrosoft: () => Promise<void>;
  signOut: () => Promise<void>;
}

const signInWithGoogle = async () => {
  await popupSignIn("google");
};
const signInWithMicrosoft = async () => {
  await popupSignIn("microsoft");
};
const signOut = async () => {
  await signOutByChoice();
};

// eslint-disable-next-line react-refresh/only-export-components -- useAuth is the shim's whole point
export function useAuth(): AuthContextValue {
  const user = useSessionStore((s) => s.user);
  const restoring = useSessionStore((s) => s.status === "restoring");
  return useMemo(
    () => ({
      user, loading: restoring, firebaseAvailable: isFirebaseAvailable, signInWithGoogle, signInWithMicrosoft, signOut,
    }),
    [user, restoring],
  );
}
