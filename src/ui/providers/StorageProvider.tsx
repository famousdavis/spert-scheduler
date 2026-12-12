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
 * ⚠️ `persistedMode` and `switchMode` are RETIRED (the storage-mode choice is gone): kept only so the callers WP4c
 * removes still compile — `StorageLoginModal.tsx`, `StorageModeSection.tsx` and `use-storage-mode-switch.ts`.
 * `persistedMode` reads `mode`; `switchMode` does nothing.
 */

export type StorageMode = "local" | "cloud";

interface StorageContextValue {
  mode: StorageMode;
  isCloudAvailable: boolean;
  storageReady: boolean;
  /** @deprecated retired at v0.93.0 (reads `mode`); removed with its callers by WP4c. */
  persistedMode: StorageMode;
  /** @deprecated retired at v0.93.0 (does nothing); removed with its callers by WP4c. */
  switchMode: (mode: StorageMode) => void;
}

const switchMode = (): void => {};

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
    return { mode, isCloudAvailable: isFirebaseAvailable, storageReady: !restoring, persistedMode: mode, switchMode };
  }, [signedIn, restoring]);
}
