// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { UploadDialog, type UploadDialogProps } from "./UploadDialog";
import { candidate, resultRow } from "./test-support";
import type { UploadResultRow } from "./types";

/**
 * The upload dialog (ACCOUNT-CONTRACT §7.3) with Scheduler's choices (BUILD-PLAN §1.4, §1.6).
 *
 * Falsifiers (E9), each run once:
 *   F-UD1  `UploadDialog.tsx` `UploadBody`: start with every candidate ticked
 *          (`new Set(p.candidates.map((c) => c.key))`) → "nothing is ticked at first" red.
 *   F-UD2  `UploadDialog.tsx` `Choose`: `moveButton(ticked.size, …)` → `moveButton(p.candidates.length, …)` →
 *          "the button counts the ticked rows" red.
 *   F-UD3  `UploadDialog.tsx` `rowText`: drop the `sharedAlso` line → "labels per row kind" red.
 *   F-UD4  `UploadDialog.tsx` `dismiss`: drop `if (p.moving) return;` → "Moving…: it cannot be closed" red.
 *   F-UR1  `UploadResult.tsx`: `{s.movedLocal > 0 && (` → `{s.moved > 0 && (` → "Keep a copy only when at least one MOVED
 *          row is local" red.
 *   F-UR2  `UploadResult.tsx`: `const mixed = s.movedHeld > 0;` → `const mixed = true;` → "a move of local rows" red
 *          (#15 shown outside a mixed move).
 *   F-UR3  `UploadResult.tsx`: the settings line's `s.moved > 0` → `s.movedLocal > 0` → "#1 after every move … from a
 *          held row alone" red.
 */

const EMAIL = "pat@example.com";
const ISO = (d: string) => `${d}T12:00:00.000Z`;

function props(over: Partial<UploadDialogProps> = {}): UploadDialogProps {
  return {
    open: true,
    email: EMAIL,
    candidates: [candidate("Alpha"), candidate("Beta"), candidate("Gamma")],
    firstVisit: false,
    moving: false,
    result: null,
    onMove: vi.fn(),
    onNotNow: vi.fn(),
    onCloseResult: vi.fn(),
    formatDate: (iso) => iso.slice(0, 10),
    ...over,
  };
}

const rows = () => screen.getAllByTestId("upload-row");
const box = (name: RegExp | string) => screen.getByRole("checkbox", { name });
const tick = () => act(() => new Promise<void>((r) => setTimeout(r, 0)));

afterEach(cleanup);

describe("§7.3: choosing", () => {
  it("title, text (never allOwnHeld), Select all, one row per candidate; focus on the title", () => {
    render(<UploadDialog {...props()} />);
    const d = screen.getByRole("dialog", { name: "Move Projects into Your Account" });
    expect(d).toHaveAttribute("aria-modal", "true");
    expect(document.activeElement).toHaveTextContent(/^Move Projects into Your Account$/);
    expect(d).toHaveTextContent(
      "These projects are saved in this browser, and anyone who uses it can see them. They may not be yours. Tick " +
        "the ones to move into pat@example.com.",
    );
    expect(box("Select all")).toBeInTheDocument();
    expect(rows()).toHaveLength(3);
    expect(screen.queryByTestId("upload-first-visit")).toBeNull();
  });

  it("nothing is ticked at first; Move is 'Move 0 projects' and disabled", () => {
    render(<UploadDialog {...props()} />);
    for (const r of rows()) expect(within(r).getByRole("checkbox")).not.toBeChecked();
    expect(box("Select all")).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Move 0 projects" })).toBeDisabled();
  });

  it("the button counts the ticked rows, and Select all ticks and unticks every row", () => {
    const onMove = vi.fn();
    render(<UploadDialog {...props({ onMove })} />);
    fireEvent.click(box(/^Alpha/));
    expect(screen.getByRole("button", { name: "Move 1 project" })).toBeEnabled();
    fireEvent.click(box(/^Gamma/));
    fireEvent.click(screen.getByRole("button", { name: "Move 2 projects" }));
    expect(onMove).toHaveBeenCalledWith([expect.objectContaining({ name: "Alpha" }), expect.objectContaining({ name: "Gamma" })]);
    fireEvent.click(box("Select all"));
    expect(screen.getByRole("button", { name: "Move 3 projects" })).toBeEnabled();
    expect(box("Select all")).toBeChecked();
    fireEvent.click(box("Select all"));
    expect(screen.getByRole("button", { name: "Move 0 projects" })).toBeDisabled();
  });

  it("labels per row kind, under the name and 'Created ‹date›'", () => {
    render(
      <UploadDialog
        {...props({
          candidates: [
            candidate("Plain", { createdAt: ISO("2026-01-02") }),
            candidate("Differs", { label: "mayAlready", counted: false, createdAt: ISO("2026-01-03") }),
            candidate("Shared", { source: "held", label: "shared", counted: false, createdAt: ISO("2026-01-04") }),
            candidate("Saved", { source: "held", label: "savedWhileSignedIn", createdAt: ISO("2026-01-05") }),
            candidate("Draft", { source: "hold", srcKey: "h1", label: "unsent", createdAt: ISO("2026-01-06") }),
            candidate("Team", { source: "hold", srcKey: "h2", label: "unsent", sharedAlso: true, createdAt: ISO("2026-01-07") }),
          ],
        })}
      />,
    );
    const text = rows().map((r) => [...r.querySelectorAll("label > span")].map((s) => s.textContent));
    expect(text).toEqual([
      ["Plain", "Created 2026-01-02"],
      ["Differs", "Created 2026-01-03", "May already be in your account"],
      ["Shared", "Created 2026-01-04", "From a project shared with you"],
      ["Saved", "Created 2026-01-05", "Saved here while you were signed in"],
      ["Unsent changes to Draft", "Created 2026-01-06"],
      ["Unsent changes to Team", "Created 2026-01-07", "From a project shared with you"],
    ]);
  });

  it("without a format, the date is the browser's locale date; an unreadable date shows no date", () => {
    render(
      <UploadDialog
        {...props({ formatDate: undefined, candidates: [candidate("A", { createdAt: ISO("2026-05-09") }), candidate("B", { createdAt: "not a date" })] })}
      />,
    );
    const [a, b] = rows();
    expect(a).toHaveTextContent(`Created ${new Date(Date.parse(ISO("2026-05-09"))).toLocaleDateString()}`);
    expect(b).not.toHaveTextContent("Created");
  });

  it("D10: the first-visit line, with the title's mark inline", () => {
    render(<UploadDialog {...props({ firstVisit: true })} />);
    const line = screen.getByTestId("upload-first-visit");
    expect(line).toHaveTextContent(
      "SPERT® Scheduler now shows your account's projects whenever you're signed in. The projects saved in this " +
        "browser are below, and may not all be yours: move the ones you want into your account.",
    );
    expect(line.querySelector(".sf-mark.sf-mark--inline")).toHaveTextContent("®");
  });

  it("Not now, ×, Escape and the backdrop before a move: Not now", async () => {
    const onNotNow = vi.fn();
    render(<UploadDialog {...props({ onNotNow })} />);
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await tick();
    fireEvent.pointerDown(screen.getByTestId("upload-backdrop"));
    expect(onNotNow).toHaveBeenCalledTimes(4);
  });

  it("Moving…: the button reads it, every control is disabled, and it cannot be closed", async () => {
    const onNotNow = vi.fn();
    const p = props({ onNotNow });
    const { rerender } = render(<UploadDialog {...p} />);
    fireEvent.click(box(/^Beta/));
    rerender(<UploadDialog {...p} moving />);
    expect(screen.getByRole("button", { name: "Moving…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Not now" })).toBeDisabled();
    expect(box(/^Beta/)).toBeChecked();
    expect(box(/^Beta/)).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await tick();
    fireEvent.pointerDown(screen.getByTestId("upload-backdrop"));
    expect(onNotNow).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("each opening starts with nothing ticked", () => {
    const p = props();
    const { rerender } = render(<UploadDialog {...p} />);
    fireEvent.click(box(/^Alpha/));
    rerender(<UploadDialog {...p} open={false} />);
    rerender(<UploadDialog {...p} open />);
    expect(box(/^Alpha/)).not.toBeChecked();
  });
});

describe("§7.4: the result screen", () => {
  function result(rs: readonly UploadResultRow[], over: Partial<UploadDialogProps> = {}) {
    const p = props({ result: rs, ...over });
    render(<UploadDialog {...p} />);
    return p;
  }

  it("a move of local rows: the moved line, Keep a copy with its note (unticked), the settings line (#1), Close", () => {
    const p = result([resultRow("Alpha", "local", "moved"), resultRow("Beta", "local", "moved")]);
    expect(screen.getByRole("status")).toHaveTextContent(/^Moved 2 projects into pat@example\.com\.$/);
    const keep = screen.getByRole("checkbox", { name: "Keep a copy in this browser" });
    expect(keep).not.toBeChecked();
    expect(keep).toHaveAccessibleDescription(
      "Anyone who uses this browser can see a copy. Changes you make to a copy don't reach your account.",
    );
    expect(screen.queryByTestId("upload-keep-mixed")).toBeNull();
    expect(screen.getByTestId("upload-settings-line")).toHaveTextContent(
      /^2 projects now use your account's work week and holidays\.$/,
    );
    fireEvent.click(keep);
    fireEvent.click(within(screen.getByTestId("upload-result")).getByRole("button", { name: "Close" }));
    expect(p.onCloseResult).toHaveBeenLastCalledWith(true);
  });

  it("Keep a copy only when at least one MOVED row is local: none for held rows and holds alone", () => {
    result([resultRow("H", "held", "moved"), resultRow("U", "hold", "moved"), resultRow("L", "local", "failed")]);
    expect(screen.queryByTestId("upload-keep")).toBeNull();
    expect(screen.queryByRole("checkbox", { name: "Keep a copy in this browser" })).toBeNull();
    expect(screen.getByTestId("upload-settings-line")).toHaveTextContent(
      /^2 projects now use your account's work week and holidays\.$/,
    );
  });

  it("#15 only in a mixed move: it counts the moved local rows", () => {
    result([resultRow("L", "local", "moved"), resultRow("H", "held", "moved"), resultRow("U", "hold", "moved")]);
    expect(screen.getByTestId("upload-keep-mixed")).toHaveTextContent(
      /^Only the 1 project shown here when you're signed out can be kept\. The others leave this browser\.$/,
    );
    expect(screen.getByRole("checkbox", { name: "Keep a copy in this browser" })).toHaveAccessibleDescription(
      "Anyone who uses this browser can see a copy. Changes you make to a copy don't reach your account. Only the 1 " +
        "project shown here when you're signed out can be kept. The others leave this browser.",
    );
  });

  it("#1 after every move with one moved: singular, and from a held row alone", () => {
    result([resultRow("H", "held", "moved")]);
    expect(screen.getByTestId("upload-settings-line")).toHaveTextContent(
      /^1 project now uses your account's work week and holidays\.$/,
    );
    expect(screen.getByRole("status")).toHaveTextContent(/^Moved 1 project into pat@example\.com\.$/);
  });

  it("partial failure: the three reasons, each by name; nothing moved: no moved line, no Keep a copy, no #1", () => {
    result([
      resultRow("Alpha", "local", "unreachable"),
      resultRow("Beta", "held", "unreadable"),
      resultRow("Gamma", "hold", "failed"),
    ]);
    const failed = screen.getByRole("alert");
    expect(failed).toHaveTextContent("3 projects couldn't be moved. They are still in this browser:");
    expect(within(failed).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Alpha: couldn't reach your account",
      "Beta: couldn't be read in this browser",
      "Gamma: the move didn't go through",
    ]);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByTestId("upload-keep")).toBeNull();
    expect(screen.queryByTestId("upload-settings-line")).toBeNull();
  });

  it("one failure beside a move: the singular", () => {
    result([resultRow("Alpha", "local", "moved"), resultRow("Beta", "local", "failed")]);
    expect(screen.getByRole("alert")).toHaveTextContent("1 project couldn't be moved. It is still in this browser:");
  });

  it("Escape on the result screen closes it as Close does, with Keep a copy's state", () => {
    const p = result([resultRow("Alpha", "local", "moved")]);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(p.onCloseResult).toHaveBeenLastCalledWith(false);
    cleanup();
    const q = result([resultRow("Alpha", "local", "moved")]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Keep a copy in this browser" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(q.onCloseResult).toHaveBeenLastCalledWith(true);
    expect(q.onNotNow).not.toHaveBeenCalled();
  });

  it("the title takes focus when the result replaces the choosing screen", () => {
    const p = props();
    const { rerender } = render(<UploadDialog {...p} />);
    fireEvent.click(box(/^Alpha/));
    screen.getByRole("button", { name: "Move 1 project" }).focus();
    rerender(<UploadDialog {...p} result={[resultRow("Alpha", "local", "moved")]} />);
    expect(document.activeElement).toHaveTextContent(/^Move Projects into Your Account$/);
  });
});
