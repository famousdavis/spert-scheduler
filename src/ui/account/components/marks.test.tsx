// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { AboutAccountText } from "./AboutAccountText";
import { AccountDialog } from "./AccountDialog";
import { Segments } from "./Segments";
import { TermsDialog } from "./TermsDialog";
import { UnreachableBody } from "./UnreachableBody";

/**
 * D17 (stylesheet v5; frame-check `account.mark`): every ® and ™ the account surfaces render is the frame's INLINE mark,
 * `.sf-mark.sf-mark--inline`, never the bare `.sf-mark` (the brand title's raised 12 / 9 px mark) and never loose text.
 *
 * Falsifier (E9), run once:
 *   F-MK1  `Segments.tsx`: `className="sf-mark sf-mark--inline"` → `className="sf-mark"` → every case here red.
 */

/** Every mark element, and the count of ® / ™ characters outside one. */
function marksIn(root: ParentNode): { marks: Element[]; loose: number } {
  const marks = [...root.querySelectorAll(".sf-mark")];
  let loose = 0;
  const walker = document.createTreeWalker(root as Node, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.parentElement?.closest(".sf-mark")) continue;
    loose += (n.textContent?.match(/[®™]/g) ?? []).length;
  }
  return { marks, loose };
}

const SIGNED_OUT = {
  open: true, onClose: vi.fn(), user: null, firebaseAvailable: true, signingIn: null, failure: null, onSignIn: vi.fn(),
  candidates: [], onReview: vi.fn(), signingOut: false, onSignOut: vi.fn(), unsent: null, onUnsentChoice: vi.fn(),
} as const;

afterEach(cleanup);

describe("D17: marks are rendered inline", () => {
  it("Segments: a ® and a ™ segment each become .sf-mark.sf-mark--inline", () => {
    const { container } = render(<p><Segments value={["A", { mark: "®" }, " B", { mark: "™" }]} /></p>);
    const { marks, loose } = marksIn(container);
    expect(marks.map((m) => [m.getAttribute("class"), m.textContent])).toEqual([
      ["sf-mark sf-mark--inline", "®"],
      ["sf-mark sf-mark--inline", "™"],
    ]);
    expect(loose).toBe(0);
  });

  it.each([
    ["the signed-out Account dialog (frame-check's screen)", () => render(<AccountDialog {...SIGNED_OUT} />), 1],
    [
      "the signed-in Account dialog",
      () => render(<AccountDialog {...SIGNED_OUT} user={{ displayName: "Pat", email: "p@example.com" }} />),
      1,
    ],
    ["the Terms dialog", () => render(<TermsDialog open onAccept={vi.fn()} onCancel={vi.fn()} />), 1],
    ["the unreachable body", () => render(<UnreachableBody onTryAgain={vi.fn()} />), 1],
    ["the About paragraphs", () => render(<AboutAccountText />), 2],
  ] as const)("%s", (_name, mount, expected) => {
    mount();
    const root = screen.queryByRole("dialog") ?? document.body;
    const { marks, loose } = marksIn(root);
    expect(marks).toHaveLength(expected);
    for (const m of marks) expect(m.getAttribute("class")).toBe("sf-mark sf-mark--inline");
    expect(loose).toBe(0);
  });
});
