// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  CLOSE, MOVING, NOT_NOW, SELECT_ALL, createdOn, firstVisitText, fromSharedItem, moveButton, uploadText, uploadTitle,
} from "@ui/helpers/spert-account";
import { SCH_WORDS, labelText } from "../words";
import type { Candidate } from "../core/candidates";
import { Segments } from "./Segments";
import { UploadResult } from "./UploadResult";
import type { UploadResultRow } from "./types";
import { BTN_PRIMARY, BTN_SECONDARY, CLOSE_X, MUTED, OVERLAY, PANEL_WIDE, TEXT, TITLE } from "./styles";

/** "Created ‹date›" in the browser's locale; Scheduler keeps no edit time (§7.3). The caller may pass its own format. */
export type FormatDate = (iso: string) => string | null;

const localeDate: FormatDate = (iso) => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString() : null;
};

export interface UploadDialogProps {
  open: boolean;
  /** The signed-in person's email, in the text and the result's moved line. */
  email: string;
  /** Every candidate, dismissed ones included (Review… lists them all, §7.1). */
  candidates: readonly Candidate[];
  /** D10: the first visit after the release adds the first-visit line. */
  firstVisit: boolean;
  /** The move is running: "Moving…", and the dialog cannot be closed. */
  moving: boolean;
  /** The move's outcome: the result screen. Null while choosing or moving. */
  result: readonly UploadResultRow[] | null;
  /** "Move ‹N› …": the ticked candidates, in the dialog's order. */
  onMove: (ticked: readonly Candidate[]) => void;
  /** "Not now", ×, Escape or the backdrop before a move. */
  onNotNow: () => void;
  /** The result screen's Close (and ×, Escape, the backdrop there), with "Keep a copy in this browser"'s state. */
  onCloseResult: (keep: boolean) => void;
  /** Where focus goes when the dialog closes (the Review… button, the line's, or the chip). */
  returnFocusTo?: () => HTMLElement | null;
  formatDate?: FormatDate;
}

/** The row's title and its details: the date and, where it applies, its label (§7.3; approved lines #2–#5). */
function rowText(c: Candidate, formatDate: FormatDate): { title: string; details: string[] } {
  const date = formatDate(c.createdAt);
  const details = date ? [createdOn(date)] : [];
  if (c.label === "unsent") {
    if (c.sharedAlso) details.push(fromSharedItem(SCH_WORDS));
    return { title: labelText("unsent", c.name) ?? c.name, details };
  }
  const label = labelText(c.label, c.name);
  if (label) details.push(label);
  return { title: c.name, details };
}

function Row(props: Readonly<{ c: Candidate; id: string; checked: boolean; disabled: boolean; onToggle: () => void; formatDate: FormatDate }>) {
  const { title, details } = rowText(props.c, props.formatDate);
  return (
    <li className="flex items-start gap-2 py-1" data-testid="upload-row">
      <input
        id={props.id}
        type="checkbox"
        name="moveProject"
        checked={props.checked}
        onChange={props.onToggle}
        disabled={props.disabled}
        className="mt-1 text-blue-600"
      />
      <label htmlFor={props.id} className={`${TEXT} cursor-pointer`}>
        <span className="font-medium">{title}</span>
        {details.map((d) => (
          <span key={d} className={`block ${MUTED}`}>
            {d}
          </span>
        ))}
      </label>
    </li>
  );
}

function Choose({ p, ticked, setTicked }: Readonly<{ p: UploadDialogProps; ticked: ReadonlySet<string>; setTicked: (s: ReadonlySet<string>) => void }>) {
  const baseId = useId();
  const all = p.candidates.length > 0 && ticked.size === p.candidates.length;
  const toggle = (key: string) => {
    const next = new Set(ticked);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setTicked(next);
  };
  return (
    <>
      {p.firstVisit && (
        <p className={TEXT} data-testid="upload-first-visit">
          <Segments value={firstVisitText(SCH_WORDS)} />
        </p>
      )}
      <p className={TEXT}>{uploadText(p.email, SCH_WORDS, false)}</p>
      <div className="flex items-center gap-2">
        <input
          id={`${baseId}-all`}
          type="checkbox"
          name="selectAll"
          checked={all}
          onChange={(e) => setTicked(e.target.checked ? new Set(p.candidates.map((c) => c.key)) : new Set())}
          disabled={p.moving || p.candidates.length === 0}
          className="text-blue-600"
        />
        <label htmlFor={`${baseId}-all`} className={`${TEXT} cursor-pointer`}>
          {SELECT_ALL}
        </label>
      </div>
      <ul className="max-h-72 overflow-y-auto">
        {p.candidates.map((c, i) => (
          <Row
            key={c.key}
            c={c}
            id={`${baseId}-${i}`}
            checked={ticked.has(c.key)}
            disabled={p.moving}
            onToggle={() => toggle(c.key)}
            formatDate={p.formatDate ?? localeDate}
          />
        ))}
      </ul>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={p.onNotNow} disabled={p.moving} className={BTN_SECONDARY}>
          {NOT_NOW}
        </button>
        <button
          type="button"
          onClick={() => p.onMove(p.candidates.filter((c) => ticked.has(c.key)))}
          disabled={p.moving || ticked.size === 0}
          className={BTN_PRIMARY}
        >
          {p.moving ? MOVING : moveButton(ticked.size, SCH_WORDS)}
        </button>
      </div>
    </>
  );
}

/** The open dialog's state, mounted at each opening: nothing ticked, no copy kept. */
function UploadBody(props: Readonly<{
  p: UploadDialogProps;
  titleRef: RefObject<HTMLHeadingElement | null>;
  keepRef: RefObject<boolean>;
}>) {
  const { p, titleRef, keepRef } = props;
  const [ticked, setTicked] = useState<ReadonlySet<string>>(() => new Set());
  const [keep, setKeepState] = useState(false);
  const setKeep = (v: boolean) => {
    keepRef.current = v;
    setKeepState(v);
  };
  useEffect(() => {
    keepRef.current = false;
  }, [keepRef]);
  const showingResult = p.result !== null;
  // The Move button leaves with the choosing screen: the title takes focus when the result appears.
  useEffect(() => {
    if (showingResult) titleRef.current?.focus();
  }, [showingResult, titleRef]);
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <Dialog.Title ref={titleRef} tabIndex={-1} className={TITLE}>
          {uploadTitle(SCH_WORDS)}
        </Dialog.Title>
        {!p.moving && (
          <button
            type="button"
            aria-label={CLOSE}
            className={CLOSE_X}
            onClick={() => (p.result ? p.onCloseResult(keep) : p.onNotNow())}
          >
            ×
          </button>
        )}
      </div>
      {p.result ? (
        <UploadResult
          rows={p.result}
          email={p.email}
          keep={keep}
          onKeepChange={setKeep}
          onClose={() => p.onCloseResult(keep)}
        />
      ) : (
        <Choose p={p} ticked={ticked} setTicked={setTicked} />
      )}
    </>
  );
}

/**
 * Moving this browser's projects into the account (ACCOUNT-CONTRACT §7.3; Scheduler's choices, BUILD-PLAN §1.4, §1.6).
 * The title; the D10 first-visit line when asked; the "may not be yours" text (`allOwnHeld` is never true for
 * Scheduler, whose held set may include shared copies); "Select all"; rows with a checkbox, the name, "Created ‹date›"
 * and the row's label (#2–#5); **nothing ticked at first**; "Move ‹N› ‹noun›", disabled at 0; "Not now"; "Moving…",
 * when the dialog cannot be closed. Then the result screen (`UploadResult`). Focus starts on the title at each opening.
 */
export function UploadDialog(p: Readonly<UploadDialogProps>) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  // "Keep a copy"'s state as the open body last set it: Escape and the backdrop on the result screen close it as its
  // Close does. Before a move they are "Not now"; while it runs, nothing.
  const keepRef = useRef(false);
  const dismiss = () => {
    if (p.moving) return;
    if (p.result) p.onCloseResult(keepRef.current);
    else p.onNotNow();
  };
  return (
    <Dialog.Root open={p.open} onOpenChange={(next) => !next && dismiss()}>
      <Dialog.Portal>
        <Dialog.Overlay className={OVERLAY} data-testid="upload-backdrop" />
        <Dialog.Content
          aria-modal="true"
          aria-describedby={undefined}
          data-testid="upload-dialog"
          className={PANEL_WIDE}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            titleRef.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            const to = p.returnFocusTo?.();
            if (!to) return;
            e.preventDefault();
            to.focus();
          }}
          onEscapeKeyDown={(e) => {
            if (p.moving) e.preventDefault();
          }}
          onInteractOutside={(e) => {
            if (p.moving) e.preventDefault();
          }}
        >
          <UploadBody p={p} titleRef={titleRef} keepRef={keepRef} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
