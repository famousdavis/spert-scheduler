// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { TermsDialog } from "./TermsDialog";

/**
 * The Terms dialog (ACCOUNT-CONTRACT §6.1), one in all seven apps.
 *
 * Falsifiers (E9), each run once:
 *   F-TD1  `TermsDialog.tsx`: drop `disabled={!agreed}` → "Enable Cloud Storage is disabled until the box is ticked" red.
 *   F-TD2  `Segments.tsx`: drop `target="_blank"` → "the two names are inline links … in a new tab" red.
 */

afterEach(cleanup);

describe("§6.1", () => {
  it("title, the legal sentence with its two links inline, the checkbox, Cancel and Enable Cloud Storage, a ×", () => {
    render(<TermsDialog open onAccept={vi.fn()} onCancel={vi.fn()} />);
    const d = screen.getByRole("dialog", { name: "Enable Cloud Storage" });
    expect(d).toHaveAttribute("aria-modal", "true");
    const sentence = within(d).getByText(/^Cloud Storage stores your/);
    expect(sentence).toHaveTextContent(
      "Cloud Storage stores your project planning data in Firebase/Firestore on Google Cloud. Use is governed by the " +
        "Terms of Service and Privacy Policy for SPERT® Suite web apps.",
    );
    expect(d).toHaveAccessibleDescription(sentence.textContent ?? "");
    expect(sentence.querySelector(".sf-mark.sf-mark--inline")).toHaveTextContent("®");
    expect(within(d).getByRole("checkbox", { name: "I have read and agree to the Terms of Service and Privacy Policy." })).not.toBeChecked();
    expect(within(d).getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    expect(within(d).getByRole("button", { name: "Close" })).toHaveTextContent("×");
  });

  it("the two names are inline links to the suite's documents, in a new tab", () => {
    render(<TermsDialog open onAccept={vi.fn()} onCancel={vi.fn()} />);
    const sentence = screen.getByText(/^Cloud Storage stores your/);
    const tos = within(sentence).getByRole("link", { name: "Terms of Service" });
    const privacy = within(sentence).getByRole("link", { name: "Privacy Policy" });
    expect(tos).toHaveAttribute("href", "https://spertsuite.com/TOS.pdf");
    expect(privacy).toHaveAttribute("href", "https://spertsuite.com/PRIVACY.pdf");
    for (const a of [tos, privacy]) {
      expect(a).toHaveAttribute("target", "_blank");
      expect(a).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("Enable Cloud Storage is disabled until the box is ticked", () => {
    const onAccept = vi.fn();
    render(<TermsDialog open onAccept={onAccept} onCancel={vi.fn()} />);
    const accept = screen.getByRole("button", { name: "Enable Cloud Storage" });
    expect(accept).toBeDisabled();
    fireEvent.click(accept);
    expect(onAccept).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(accept).toBeEnabled();
    fireEvent.click(accept);
    expect(onAccept).toHaveBeenCalledTimes(1);
  });

  it("Cancel, × and Escape cancel; focus opens on Cancel", () => {
    const onCancel = vi.fn();
    render(<TermsDialog open onAccept={vi.fn()} onCancel={onCancel} />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(3);
  });

  it("the box starts unticked at every opening", () => {
    const p = { onAccept: vi.fn(), onCancel: vi.fn() };
    const { rerender } = render(<TermsDialog open {...p} />);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("checkbox")).toBeChecked();
    rerender(<TermsDialog open={false} {...p} />);
    rerender(<TermsDialog open {...p} />);
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });
});
