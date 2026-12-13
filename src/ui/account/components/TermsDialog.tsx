// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useId, useRef, useState, type RefObject } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  CLOSE, TERMS_ACCEPT, TERMS_CANCEL, TERMS_CHECKBOX, TERMS_TITLE, termsSentence,
} from "@ui/helpers/spert-account";
import { SCH_WORDS } from "../words";
import { Segments } from "./Segments";
import { BTN_PRIMARY, BTN_SECONDARY, CLOSE_X, LINK, OVERLAY_OVER, PANEL_OVER, TEXT, TITLE } from "./styles";

export interface TermsDialogProps {
  open: boolean;
  /** The box is ticked and "Enable Cloud Storage" pressed: store the acceptance, then open the popup (§6.1). */
  onAccept: () => void;
  /** Cancel, ×, Escape or the backdrop. Shows nothing. */
  onCancel: () => void;
  /** Where focus goes when it closes: the sign-in button that opened it. */
  returnFocusTo?: () => HTMLElement | null;
}

/** The dialog's body, mounted at each opening, so the box starts unticked every time. */
function TermsBody({ onAccept, cancelRef }: Readonly<{ onAccept: () => void; cancelRef: RefObject<HTMLButtonElement | null> }>) {
  const [agreed, setAgreed] = useState(false);
  const boxId = useId();
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <Dialog.Title className={TITLE}>{TERMS_TITLE}</Dialog.Title>
        <Dialog.Close aria-label={CLOSE} className={CLOSE_X}>
          ×
        </Dialog.Close>
      </div>
      <Dialog.Description className={TEXT}>
        <Segments value={termsSentence(SCH_WORDS)} linkClassName={LINK} />
      </Dialog.Description>
      <div className="flex items-start gap-2">
        <input
          id={boxId}
          type="checkbox"
          name="termsAgreement"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 text-blue-600"
        />
        <label htmlFor={boxId} className={`${TEXT} cursor-pointer`}>
          {TERMS_CHECKBOX}
        </label>
      </div>
      <div className="flex justify-end gap-2">
        <Dialog.Close asChild>
          <button ref={cancelRef} type="button" className={BTN_SECONDARY}>
            {TERMS_CANCEL}
          </button>
        </Dialog.Close>
        <button type="button" disabled={!agreed} onClick={onAccept} className={BTN_PRIMARY}>
          {TERMS_ACCEPT}
        </button>
      </div>
    </>
  );
}

/**
 * The Terms dialog (ACCOUNT-CONTRACT §6.1), one in all seven apps, in the module's words: "Enable Cloud Storage"; the
 * legal sentence (O11) with "Terms of Service" and "Privacy Policy" as inline links to `LEGAL_URLS`, in a new tab; the
 * checkbox; "Cancel" and "Enable Cloud Storage", disabled until ticked; a ×. Escape, ×, the backdrop and Cancel cancel.
 * `role="dialog"`, `aria-modal="true"`, one level above the Account dialog (`z-[60]`). Focus opens on Cancel, the safer
 * choice.
 */
export function TermsDialog({ open, onAccept, onCancel, returnFocusTo }: Readonly<TermsDialogProps>) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className={OVERLAY_OVER} data-testid="terms-backdrop" />
        <Dialog.Content
          aria-modal="true"
          className={PANEL_OVER}
          data-testid="terms-dialog"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            cancelRef.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            const to = returnFocusTo?.();
            if (!to) return;
            e.preventDefault();
            to.focus();
          }}
        >
          <TermsBody onAccept={onAccept} cancelRef={cancelRef} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
