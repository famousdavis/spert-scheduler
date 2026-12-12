// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useId } from "react";
import { CLOSE, KEEP_A_COPY, KEEP_A_COPY_NOTE, couldNotMoveText, movedText } from "@ui/helpers/spert-account";
import { SCH_WORDS, keepCopyMixedLine, settingsLine } from "../words";
import { summariseUpload } from "./upload-summary";
import type { UploadResultRow } from "./types";
import { BTN_PRIMARY, MUTED, TEXT } from "./styles";

export interface UploadResultProps {
  rows: readonly UploadResultRow[];
  email: string;
  /** "Keep a copy in this browser": unticked at first (the default is not to keep one). */
  keep: boolean;
  onKeepChange: (keep: boolean) => void;
  onClose: () => void;
}

/**
 * The move's result (ACCOUNT-CONTRACT §7.4, with Scheduler's choices, BUILD-PLAN §1.6): "Moved ‹N› …"; "Keep a copy in
 * this browser" and its note only when at least one moved row is `local` (it keeps only those), with approved line #15
 * when the move also took held rows or holds; approved line #1 after every move with at least one moved; the projects
 * that couldn't be moved, each with its reason (D15); "Close". The caller removes the moved copies at Close, on a
 * fingerprint match only.
 */
export function UploadResult({ rows, email, keep, onKeepChange, onClose }: Readonly<UploadResultProps>) {
  const keepId = useId();
  const noteId = useId();
  const mixedId = useId();
  const s = summariseUpload(rows);
  const mixed = s.movedHeld > 0;
  return (
    <div className={`space-y-3 ${TEXT}`} data-testid="upload-result">
      {s.moved > 0 && <p role="status">{movedText(s.moved, email, SCH_WORDS)}</p>}
      {s.movedLocal > 0 && (
        <div className="flex items-start gap-2" data-testid="upload-keep">
          <input
            id={keepId}
            type="checkbox"
            name="keepCopy"
            checked={keep}
            onChange={(e) => onKeepChange(e.target.checked)}
            aria-describedby={mixed ? `${noteId} ${mixedId}` : noteId}
            className="mt-1 text-blue-600"
          />
          <div>
            <label htmlFor={keepId} className="cursor-pointer">
              {KEEP_A_COPY}
            </label>
            <span id={noteId} className={`block ${MUTED}`}>
              {KEEP_A_COPY_NOTE}
            </span>
            {mixed && (
              <span id={mixedId} className={`block mt-1 ${MUTED}`} data-testid="upload-keep-mixed">
                {keepCopyMixedLine(s.movedLocal)}
              </span>
            )}
          </div>
        </div>
      )}
      {s.moved > 0 && <p data-testid="upload-settings-line">{settingsLine(s.moved)}</p>}
      {s.failed.length > 0 && (
        <div role="alert" data-testid="upload-failed">
          <p>{couldNotMoveText(s.failed.length, SCH_WORDS)}</p>
          <ul className="list-disc pl-5">
            {s.failed.map((f) => (
              <li key={f.key}>
                {f.name}: {f.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex justify-end">
        <button type="button" onClick={onClose} className={BTN_PRIMARY}>
          {CLOSE}
        </button>
      </div>
    </div>
  );
}
