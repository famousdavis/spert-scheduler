// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect } from "vitest";
import { CLOUD_CREATE_WAIT_NOTE, SAMPLE_NOT_ADDED_MESSAGE } from "./cloud-create-gate";
import { PROJECT_SIGNED_OUT_LINE } from "./cloud-load-words";

/**
 * APPROVED-WORDS #17–#19 (William, `review-sch1b/APPROVED-WORDS-sch-v0.93.0-amend2.md`), typed out here verbatim with
 * STRAIGHT apostrophes, as every approved v0.93.0 line. Falsifier: any changed character (a curly ’ included) fails.
 */
describe("approved lines #17–#19", () => {
  it("#17, the New Project window's line while the account loads", () => {
    expect(CLOUD_CREATE_WAIT_NOTE).toBe("A new project can't be created until your account's projects load.");
  });

  it("#18, the Load Sample refusal", () => {
    expect(SAMPLE_NOT_ADDED_MESSAGE).toBe(
      "The sample wasn't added because your account's projects hadn't loaded. Press Load Sample again when they have.",
    );
  });

  it("#19, a project's page signed out", () => {
    expect(PROJECT_SIGNED_OUT_LINE).toBe(
      "It isn't among the projects this browser can open while you're signed out. If it's in your account, sign in with the account that has it.",
    );
  });
});
