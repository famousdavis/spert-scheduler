// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { RestoreBody } from "./RestoreBody";
import { UnreachableBody } from "./UnreachableBody";

/**
 * The bodies that stand in for a page: restoring (§9.1) and the unreachable account (§9.4, approved line #14).
 *
 * Falsifiers (E9), each run once:
 *   F-B1  `RestoreBody.tsx`: swap the two buttons' handlers → "Try again and Continue without signing in" red.
 *   F-B2  `UnreachableBody.tsx`: `ACCOUNT_UNREACHABLE_ACTION` → `"Retry"` → "with Try again" red.
 */

afterEach(cleanup);

describe("§9.1: restoring", () => {
  // Falsifier: render approved line #8 while restoring (a line that is false if the restore ends signed out).
  it("until the bound: the frame's loading state, with no words and no button", () => {
    render(<RestoreBody timedOut={false} onTryAgain={vi.fn()} onContinue={vi.fn()} />);
    const body = screen.getByTestId("account-restoring");
    expect(body).toHaveAttribute("aria-busy", "true");
    expect(body.textContent).toBe("");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("after the bound: Couldn't check your sign-in, with Try again and Continue without signing in", () => {
    const onTryAgain = vi.fn();
    const onContinue = vi.fn();
    render(<RestoreBody timedOut onTryAgain={onTryAgain} onContinue={onContinue} />);
    const body = screen.getByRole("alert");
    expect(body.querySelector("p")).toHaveTextContent(/^Couldn't check your sign-in\.$/);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onTryAgain).toHaveBeenCalledTimes(1);
    expect(onContinue).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Continue without signing in" }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});

describe("§9.4: the account can't be reached", () => {
  it("approved line #14 with the title's mark inline, with Try again", () => {
    const onTryAgain = vi.fn();
    render(<UnreachableBody onTryAgain={onTryAgain} />);
    const body = screen.getByRole("alert");
    const line = body.querySelector("p")!;
    expect(line).toHaveTextContent(/^Couldn't reach your account\. SPERT® Scheduler will keep trying\.$/);
    expect(line.querySelector(".sf-mark.sf-mark--inline")).toHaveTextContent("®");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onTryAgain).toHaveBeenCalledTimes(1);
  });
});
