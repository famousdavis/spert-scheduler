// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { AboutAccountText } from "./AboutAccountText";

/**
 * §11.3: the About page's "Your data and storage" paragraphs, typed out from the contract (and frame-check's
 * `ACCOUNT.data` / `ACCOUNT.held` for SPERT® Scheduler, with Connect AI, holding work).
 *
 * Falsifier (E9), run once:
 *   F-AB1  `AboutAccountText.tsx`: `aboutUntilSignInText(SCH_WORDS, true)` → `(SCH_WORDS, false)` → red.
 */

describe("§11.3", () => {
  it("the two shared paragraphs with Connect AI's clause, then the held paragraph; every mark inline", () => {
    const { container } = render(<AboutAccountText />);
    const ps = [...container.querySelectorAll("p")];
    expect(ps.map((p) => p.textContent)).toEqual([
      "Until you sign in, SPERT® Scheduler keeps your projects in this browser, on this device, and sends them to no " +
        "server except through Connect AI, while an assistant is connected. Clearing this site's data deletes them, so " +
        "export a backup from time to time.",
      "When you sign in, with Google or with a Microsoft work or school account, SPERT® Scheduler shows and saves the " +
        "projects in your account in Google Firebase, over encrypted (HTTPS) connections, and you can open them on any " +
        "device and share them with other people. The projects already in this browser stay here until you move them " +
        "into your account, and signing out shows them. Your account's projects need a connection. Export a backup " +
        "before you lose access to a work or school account.",
      "Projects you saved in this browser while signed in are kept for your account, and appear only when you sign in.",
    ]);
    expect(container.querySelectorAll(".sf-mark.sf-mark--inline")).toHaveLength(2);
  });
});
