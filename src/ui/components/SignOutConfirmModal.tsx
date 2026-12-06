// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useRef, useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";

interface SignOutConfirmModalProps {
  open: boolean;
  /**
   * ACCT26 (v0.92.2): the storage the user chose. With local storage a sign-out removes nothing (owner ruling,
   * 2026-12-06 (ACCT26 D5)), so the words differ; required, so no caller can leave the choice to a default.
   */
  storage: "local" | "cloud";
  onOpenChange: (open: boolean) => void;
  /** User confirmed — proceed with sign-out. */
  onConfirm: () => void;
}

/**
 * Confirmation modal shown before a user-initiated sign-out (Path 1 in
 * AuthProvider). ACCT26 (v0.92.2): with local storage chosen it says that
 * nothing is removed (`storage`); the rest of this comment is cloud storage's.
 * Surfaces the v0.42.6 M4 local-cache wipe to the user, so that the user's projects leaving this device at
 * sign-out are not surprising, and says what stays here: the projects and
 * settings this browser keeps for use without signing in, which come back as
 * soon as the sign-out is done (WI-113). The wipe itself is unchanged — this
 * modal only informs.
 *
 * Cancel is default-focused (the non-destructive choice), matching the
 * precedent set by KeepOrDiscardLocalModal.
 */
export function SignOutConfirmModal({
  open,
  storage,
  onOpenChange,
  onConfirm,
}: SignOutConfirmModalProps) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  // Default focus on Cancel — the non-destructive choice.
  useEffect(() => {
    if (open) {
      const t = setTimeout(() => cancelButtonRef.current?.focus(), 0);
      return () => clearTimeout(t);
    }
  }, [open]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 w-full max-w-md z-50">
          {storage === "cloud" ? <CloudStorageWords /> : <LocalStorageWords />}

          <div className="mt-4 space-y-2 text-sm text-gray-600 dark:text-gray-400">
            {storage === "cloud" ? (
              <>
                <div>
                  <span className="font-medium text-gray-900 dark:text-gray-100">
                    What gets removed:
                  </span>{" "}
                  The locally-cached copy of your cloud projects in this browser
                  profile. This prevents the next person who uses this device
                  from reading your data.
                </div>
                <div>
                  <span className="font-medium text-gray-900 dark:text-gray-100">
                    What stays safe:
                  </span>{" "}
                  Everything in your cloud account. Sign in again on any device
                  and all your projects come back.
                </div>
              </>
            ) : (
              <div>
                <span className="font-medium text-gray-900 dark:text-gray-100">
                  What stays hidden:
                </span>{" "}
                The projects and settings you saved while signed in. They are
                only in this browser, not in cloud storage, so they are not on
                your other devices, and the next person who uses this device
                does not see them.
              </div>
            )}
            <div>
              <span className="font-medium text-gray-900 dark:text-gray-100">
                What stays here:
              </span>{" "}
              Any projects and settings this browser keeps for use without
              signing in. They come back as soon as you have signed out.
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              ref={cancelButtonRef}
              onClick={() => onOpenChange(false)}
              className="px-4 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="px-4 py-1.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors"
            >
              Sign out
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The title and first sentence with cloud storage chosen: the sign-out removes this browser's copy. */
function CloudStorageWords() {
  return (
    <>
      <Dialog.Title className="text-lg font-semibold text-gray-900 dark:text-gray-100">
        Sign out of cloud storage?
      </Dialog.Title>
      <Dialog.Description className="mt-2 text-sm text-gray-600 dark:text-gray-300">
        Your projects on this device will be removed when you sign out.
        They&apos;re safe in cloud storage and will reappear the next time
        you sign in.
      </Dialog.Description>
    </>
  );
}

/**
 * ACCT26 (v0.92.2): the title and first sentence with local storage chosen, where the sign-out removes nothing and the
 * projects saved while signed in stay hidden in this browser (owner ruling, 2026-12-06 (ACCT26 D5)).
 */
function LocalStorageWords() {
  return (
    <>
      <Dialog.Title className="text-lg font-semibold text-gray-900 dark:text-gray-100">
        Sign out?
      </Dialog.Title>
      <Dialog.Description className="mt-2 text-sm text-gray-600 dark:text-gray-300">
        Nothing is removed when you sign out. The projects and settings you
        saved in this browser while signed in stay here, hidden, and come back
        the next time you sign in to this browser with this account.
      </Dialog.Description>
    </>
  );
}
