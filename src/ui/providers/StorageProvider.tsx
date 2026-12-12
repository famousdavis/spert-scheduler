// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useMemo, type ReactNode } from "react";
import { isFirebaseAvailable } from "@infrastructure/firebase/firebase";
import { useSessionStore } from "@ui/account/session/session-store";

/**
 * v0.93.0 (ACCT26; D1): there is no storage mode. Signing in means the account. This is a thin shim over the session
 * (`src/ui/account/session/session-store.ts`) for the consumers that read `useStorage()`:
 * - `mode` is `"cloud"` iff a person is signed in and settled, else `"local"`;
 * - `storageReady` is "not restoring".
 *
 * The storage-mode choice is gone: `persistedMode` and `switchMode` were removed with their callers (WP4c).
 */

export type StorageMode = "local" | "cloud";

interface StorageContextValue {
  mode: StorageMode;
  isCloudAvailable: boolean;
  storageReady: boolean;
}

/** Kept so the provider tree compiles unchanged; the session lives in `AccountProvider`. */
export function StorageProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

// eslint-disable-next-line react-refresh/only-export-components -- useStorage is the shim's whole point
export function useStorage(): StorageContextValue {
  const signedIn = useSessionStore((s) => s.status === "signedIn");
  const restoring = useSessionStore((s) => s.status === "restoring");
  return useMemo(() => {
    const mode: StorageMode = signedIn ? "cloud" : "local";
    return { mode, isCloudAvailable: isFirebaseAvailable, storageReady: !restoring };
  }, [signedIn, restoring]);
}
