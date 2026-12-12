// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * Scheduler's account words against `APPROVED-WORDS-sch-v0.93.0.md` (William, 2026-12-12), typed out here from that
 * file, never computed from `words.ts`.
 *
 * Falsifier (run once, see the WP1 report): F-W1, change one character of #13 → its row goes red.
 */

import { describe, expect, it } from "vitest";
import { plainText } from "@ui/helpers/spert-account";
import {
  ACCOUNT_LOADING_LINE, ACCOUNT_SETTINGS_WAIT_LINE, ACCOUNT_UNREACHABLE, ACCOUNT_UNREACHABLE_ACTION,
  ACTIVITY_IMPORT_WAITS_FOR_ACCOUNT, COMPANY_HOLIDAYS_WAIT_LINE, CREATE_WAITS_FOR_ACCOUNT, PROJECT_IMPORT_WAITS_FOR_ACCOUNT,
  SCH_WORDS, STORAGE_FULL_WITH_HOLDS, STORAGE_SECTION_DESCRIPTION_SIGNED_IN, STORAGE_SECTION_DESCRIPTION_SIGNED_OUT,
  STORAGE_SECTION_TITLE, STORE_FULL_DATA_HELP, importAsCopiesLine, keepCopyMixedLine, labelText, settingsLine,
} from "../words";

describe("the approved words, verbatim", () => {
  it("#1 with the count, from the module", () => {
    expect(settingsLine(2)).toBe("2 projects now use your account's work week and holidays.");
    expect(settingsLine(1)).toBe("1 project now uses your account's work week and holidays.");
  });

  it("#2–#5 (contract)", () => {
    expect(labelText("mayAlready", "P")).toBe("May already be in your account");
    expect(labelText("shared", "P")).toBe("From a project shared with you");
    expect(labelText("savedWhileSignedIn", "P")).toBe("Saved here while you were signed in");
    expect(labelText("unsent", "Plan A")).toBe("Unsent changes to Plan A");
    expect(labelText(null, "P")).toBeNull();
  });

  it("#7–#11", () => {
    expect(CREATE_WAITS_FOR_ACCOUNT).toBe(
      "New Project, Load Sample and Clone are unavailable until your account's projects load.");
    expect(ACCOUNT_LOADING_LINE).toBe("Loading your account's projects…");
    expect(PROJECT_IMPORT_WAITS_FOR_ACCOUNT).toBe("Projects can't be imported until your account's projects load.");
    expect(ACTIVITY_IMPORT_WAITS_FOR_ACCOUNT).toBe("Activities can't be imported until your account's projects load.");
    expect(ACCOUNT_SETTINGS_WAIT_LINE).toBe("These settings can be changed once your account has loaded.");
    expect(COMPANY_HOLIDAYS_WAIT_LINE).toBe("These settings can be changed once your account has loaded.");
  });

  it("#12 and #15 read as approved at 2, and inflect for one", () => {
    expect(importAsCopiesLine(2)).toBe(
      "2 projects will be imported as copies, because a project with the same ID is already stored in this browser.");
    expect(importAsCopiesLine(1)).toBe(
      "1 project will be imported as a copy, because a project with the same ID is already stored in this browser.");
    expect(keepCopyMixedLine(2)).toBe(
      "Only the 2 projects shown here when you're signed out can be kept. The others leave this browser.");
    expect(keepCopyMixedLine(1)).toBe(
      "Only the 1 project shown here when you're signed out can be kept. The others leave this browser.");
  });

  it("#13, #14", () => {
    expect(STORAGE_FULL_WITH_HOLDS).toBe(
      "Storage full. Some space is held for projects saved here while someone was signed in; they appear when that " +
        "person signs in.");
    expect(plainText(ACCOUNT_UNREACHABLE)).toBe("Couldn't reach your account. SPERT® Scheduler will keep trying.");
    expect(ACCOUNT_UNREACHABLE_ACTION).toBe("Try again");
  });

  it("#16a–#16c", () => {
    expect(STORAGE_SECTION_TITLE).toBe("Storage in this browser");
    expect(STORAGE_SECTION_DESCRIPTION_SIGNED_IN).toBe(
      "Your projects are saved in your account. This browser keeps the projects you use while signed out.");
    expect(STORAGE_SECTION_DESCRIPTION_SIGNED_OUT).toBe("Manage how project data is stored locally.");
    expect(STORE_FULL_DATA_HELP).toBe(
      "When enabled, raw simulation samples are saved in this browser with each project's results while you're " +
        "signed out. This uses significantly more storage.");
  });

  // The data phrase was checked once against `ConsentModal.tsx` at 7e7de54 ("Cloud Storage stores your project planning
  // data in Firebase/Firestore"); not read here, because v0.93.0's Terms dialog replaces that file's sentence.
  it("SCH_WORDS", () => {
    expect(SCH_WORDS).toEqual({
      title: "SPERT® Scheduler", noun: "project", nouns: "projects", Nouns: "Projects", dataPhrase: "project planning data",
    });
  });
});
