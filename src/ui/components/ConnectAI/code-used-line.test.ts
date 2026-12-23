// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, expect, it } from "vitest";
import { codeUsedSentence } from "./code-used-line";

/** The browser may put a narrow no-break space before "PM"; the eye cannot tell, so neither does the comparison. */
const plain = (s: string) => s.replaceAll(/[\u202F\u00A0]/g, " ");
const AT = new Date(2026, 11, 22, 12, 41, 38);
const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(AT);
const day = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(AT);

describe("the panel's \"code was used\" sentence", () => {
  it("on the day of the use: the time, in the browser's own format", () => {
    expect(codeUsedSentence({ at: AT }, "2026-12-22")).toBe(
      `An AI assistant used your code at ${time}. If you didn't give it the code, press Disconnect.`,
    );
  });

  it("once the day has turned: the date and the time", () => {
    expect(codeUsedSentence({ at: AT }, "2026-12-23")).toBe(
      `An AI assistant used your code on ${day} at ${time}. If you didn't give it the code, press Disconnect.`,
    );
  });

  it("with no time known: that it was used, and no time", () => {
    expect(codeUsedSentence({ at: null }, "2026-12-22")).toBe(
      "An AI assistant has used your code. If you didn't give it the code, press Disconnect.",
    );
  });

  it("gives no seconds and no year, and in US English reads as it was approved", () => {
    const later = codeUsedSentence({ at: AT }, "2026-12-23");
    expect(later).not.toMatch(/38|2026/);
    // Must-find control: the fixture's own hour and day are there.
    expect(later).toMatch(/41/);
    expect(later).toMatch(/22/);
    if (new Intl.DateTimeFormat().resolvedOptions().locale === "en-US") {
      expect(plain(later)).toBe(
        "An AI assistant used your code on Dec 22 at 12:41 PM. If you didn't give it the code, press Disconnect.",
      );
    }
  });
});
