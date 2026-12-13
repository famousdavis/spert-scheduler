// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useEffect, type ReactNode } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@infrastructure/firebase/firebase";
import { cloudSyncBus } from "@infrastructure/persistence/sync-bus";
import { onAuthReport, settleWithoutFirebase } from "./session/controller";
import { patchSession, useSessionStore } from "./session/session-store";
import { markTouched } from "./session/touched";

/**
 * The ONE session owner (v0.93.0, ACCT26; ACCOUNT-CONTRACT §6, §8, §9; design 1d §3.7). It replaces v0.92.3's
 * `AuthProvider` logic and `StorageProvider`: there is no storage mode. It feeds every auth report to the session
 * controller (`session/controller.ts`), bounds the restore at 8 s, and marks this browser's items touched while signed
 * out. The session's state lives in `useSessionStore` (`session/session-store.ts`); the actions are the controller's
 * functions. `useAuth` and `useStorage` (`@ui/providers/…`) are thin shims over it for the existing consumers.
 */

/** The restore wait's bound (§9.1). */
export const RESTORE_TIMEOUT_MS = 8000;

export function AccountProvider({ children }: { children: ReactNode }) {
  const status = useSessionStore((s) => s.status);
  const attempt = useSessionStore((s) => s.restoreAttempt);

  useEffect(() => {
    if (!auth) {
      settleWithoutFirebase();
      return;
    }
    // The chain's promise is returned for a caller that awaits the listener (a test's fake); the SDK ignores it.
    return onAuthStateChanged(auth, (u) => onAuthReport(u));
  }, []);

  // §9.1: the wait with the hint is bounded; "Try again" starts it again.
  useEffect(() => {
    if (status !== "restoring") return;
    const t = setTimeout(() => patchSession({ restoreTimedOut: true }), RESTORE_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [status, attempt]);

  // §7.2: this browser's items created or edited in this page while signed out.
  useEffect(
    () =>
      cloudSyncBus.subscribe((e) => {
        if (useSessionStore.getState().status !== "signedOut") return;
        if (e.type === "save" || e.type === "create") markTouched(e.projectId);
      }),
    [],
  );

  return <>{children}</>;
}
