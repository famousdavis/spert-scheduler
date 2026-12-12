// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import {
  CandidatesLineNotice, MovedLineNotice, SignedOutElsewhereNotice, TermsSignOutNotice,
} from "./AccountNotices";

/**
 * The account's notices (ACCOUNT-CONTRACT §8.2, §8.3 with D20, §7.4, §7.2; the order is §11.1's, the caller's).
 *
 * Falsifiers (E9), each run once:
 *   F-AN1  `AccountNotices.tsx` `SignedOutElsewhereNotice`: drop `{held && …}` → "the kept addendum" red.
 *   F-AN2  `AccountNotices.tsx` `MovedLineNotice`: `onClick={onGotIt}` → `onClick={() => undefined}` → "Got it" red.
 */

const TERMS =
  "You were signed out because the Terms of Service or Privacy Policy changed. Sign in again to review them. Your " +
  "projects in your account are safe.";
const ELSEWHERE = "You were signed out. Sign in again to see the projects in your account.";
const KEPT = "Changes made in this tab that hadn't reached your account are kept in this browser for you.";
const LOST = "Some changes in this tab weren't saved.";

afterEach(cleanup);

/** The notice's sentence and its one button, by test id; the frame's notice classes. */
function notice(testId: string): { text: string; button: HTMLElement } {
  const n = screen.getByTestId(testId);
  expect(n).toHaveClass("sf-notice");
  const button = within(n).getByRole("button");
  expect(button).toHaveClass("sf-notice-dismiss");
  return { text: n.querySelector("p")?.textContent ?? "", button };
}

describe("notice 3: Terms sign-out (§8.2)", () => {
  it("the words, and Got it dismisses", () => {
    const onGotIt = vi.fn();
    render(<TermsSignOutNotice lost={false} onGotIt={onGotIt} />);
    const n = notice("account-notice-terms");
    expect(n.text).toBe(TERMS);
    expect(n.button).toHaveTextContent(/^Got it$/);
    fireEvent.click(n.button);
    expect(onGotIt).toHaveBeenCalledTimes(1);
  });

  it("with something not held: the not-saved addendum", () => {
    render(<TermsSignOutNotice lost onGotIt={vi.fn()} />);
    expect(notice("account-notice-terms").text).toBe(`${TERMS} ${LOST}`);
  });
});

describe("notice 4: signed out elsewhere (§8.3, D20)", () => {
  it.each([
    [false, false, ELSEWHERE],
    [true, false, `${ELSEWHERE} ${KEPT}`],
    [false, true, `${ELSEWHERE} ${LOST}`],
    [true, true, `${ELSEWHERE} ${KEPT} ${LOST}`],
  ] as const)("held %s, lost %s", (held, lost, expected) => {
    const onGotIt = vi.fn();
    render(<SignedOutElsewhereNotice held={held} lost={lost} onGotIt={onGotIt} />);
    const n = notice("account-notice-elsewhere");
    expect(n.text).toBe(expected);
    fireEvent.click(n.button);
    expect(onGotIt).toHaveBeenCalledTimes(1);
  });
});

describe("notice 6: the moved line (§7.4)", () => {
  it("names no project and no account; Got it dismisses", () => {
    const onGotIt = vi.fn();
    render(<MovedLineNotice n={3} date="12/12/2026" onGotIt={onGotIt} />);
    const n = notice("account-notice-moved");
    expect(n.text).toBe("3 projects were moved from this browser into an account on 12/12/2026.");
    expect(n.button).toHaveTextContent(/^Got it$/);
    fireEvent.click(n.button);
    expect(onGotIt).toHaveBeenCalledTimes(1);
  });

  it("one: the singular", () => {
    render(<MovedLineNotice n={1} date="12/12/2026" onGotIt={vi.fn()} />);
    expect(notice("account-notice-moved").text).toBe("1 project was moved from this browser into an account on 12/12/2026.");
  });
});

describe("notice 7: the candidates line (§7.2)", () => {
  it("the count, Review…, and Don't show again for these", () => {
    const onReview = vi.fn();
    const onDismiss = vi.fn();
    render(<CandidatesLineNotice count={2} onReview={onReview} onDismiss={onDismiss} />);
    const n = screen.getByTestId("account-notice-candidates");
    expect(n.querySelector("p")).toHaveTextContent(/^This browser has 2 projects that aren't in your account\. Review…$/);
    fireEvent.click(within(n).getByRole("button", { name: "Review…" }));
    expect(onReview).toHaveBeenCalledTimes(1);
    const dismiss = within(n).getByRole("button", { name: "Don't show again for these" });
    expect(dismiss).toHaveClass("sf-notice-dismiss");
    fireEvent.click(dismiss);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
