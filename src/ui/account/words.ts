// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import {
  MAY_ALREADY_BE_IN_ACCOUNT, SAVED_WHILE_SIGNED_IN, TRY_AGAIN, fromSharedItem, pluralNoun, settingChangedText,
  unreachableText, unsentChangesTo, type AppWords, type Segments,
} from "@ui/helpers/spert-account";
import type { CandidateLabel } from "./core/candidates";

/**
 * Scheduler's words for the account model (v0.93.0). Every line is William's, approved 2026-12-12
 * (`APPROVED-WORDS-sch-v0.93.0.md`), verbatim; the suite's own lines come from the vendored module
 * (`spert-account.ts`), which is never edited. Counted lines inflect for one item, as the module's do.
 */

/** The words the module's functions take. `dataPhrase` is the Terms sentence's, as `ConsentModal.tsx` says it today. */
export const SCH_WORDS: AppWords = {
  title: "SPERT® Scheduler",
  noun: "project",
  nouns: "projects",
  Nouns: "Projects",
  dataPhrase: "project planning data",
};

/** The setting that changes a moved project's meaning (contract §3.4; W-S2). */
export const SCH_SETTING_PHRASE = "work week and holidays";

/** #1: the result screen, after every move with at least one item moved. */
export function settingsLine(n: number): string {
  return settingChangedText(n, SCH_SETTING_PHRASE, SCH_WORDS);
}

/** #2–#5 (contract words): a candidate row's label. `name` is the project's, for an unsent hold. */
export function labelText(label: CandidateLabel, name: string): string | null {
  switch (label) {
    case "mayAlready":
      return MAY_ALREADY_BE_IN_ACCOUNT;
    case "shared":
      return fromSharedItem(SCH_WORDS);
    case "savedWhileSignedIn":
      return SAVED_WHILE_SIGNED_IN;
    case "unsent":
      return unsentChangesTo(name);
    default:
      return null;
  }
}

/** #7: the Dashboard, while the account loads. */
export const CREATE_WAITS_FOR_ACCOUNT =
  "New Project, Load Sample and Clone are unavailable until your account's projects load.";

/** #8: the loading line. */
export const ACCOUNT_LOADING_LINE = "Loading your account's projects…";

/** #9: Import Projects, while the account loads. */
export const PROJECT_IMPORT_WAITS_FOR_ACCOUNT = "Projects can't be imported until your account's projects load.";
/** #9: Import Activities, while the account loads. */
export const ACTIVITY_IMPORT_WAITS_FOR_ACCOUNT = "Activities can't be imported until your account's projects load.";

/** #10: Settings, account settings greyed out while the account loads. */
export const ACCOUNT_SETTINGS_WAIT_LINE = "These settings can be changed once your account has loaded.";
/** #11: Calendar, Company Holidays greyed out while the account loads: the same line as #10. */
export const COMPANY_HOLIDAYS_WAIT_LINE = ACCOUNT_SETTINGS_WAIT_LINE;

/**
 * #12: Import's preview, for file projects whose id is already stored in this browser but not shown. Approved as
 * "2 projects will be imported as copies, because …"; for one, "1 project will be imported as a copy, because …".
 */
export function importAsCopiesLine(n: number): string {
  return (
    `${n} ${pluralNoun(n, SCH_WORDS.noun, SCH_WORDS.nouns)} will be imported as ${pluralNoun(n, "a copy", "copies")}, ` +
    "because a project with the same ID is already stored in this browser."
  );
}

/** #13: storage full, while projects are held for an account. */
export const STORAGE_FULL_WITH_HOLDS =
  "Storage full. Some space is held for projects saved here while someone was signed in; they appear when that " +
  "person signs in.";

/** #14 (contract): the account can't be reached, with "Try again". */
export const ACCOUNT_UNREACHABLE: Segments = unreachableText(SCH_WORDS);
export const ACCOUNT_UNREACHABLE_ACTION = TRY_AGAIN;

/**
 * #15: under "Keep a copy in this browser" when the move also took projects held for the account. `n` is the number
 * of moved `local` rows, the ones the option keeps.
 */
export function keepCopyMixedLine(n: number): string {
  return (
    `Only the ${n} ${pluralNoun(n, SCH_WORDS.noun, SCH_WORDS.nouns)} shown here when you're signed out can be kept. ` +
    "The others leave this browser."
  );
}

/** #16a: Settings' "Storage" section title, signed in and out. */
export const STORAGE_SECTION_TITLE = "Storage in this browser";
/** #16b: its description, signed in. */
export const STORAGE_SECTION_DESCRIPTION_SIGNED_IN =
  "Your projects are saved in your account. This browser keeps the projects you use while signed out.";
/** #16b: signed out, today's line stays. */
export const STORAGE_SECTION_DESCRIPTION_SIGNED_OUT = "Manage how project data is stored locally.";
/** #16c: the "Store full simulation data" help, signed in and out. */
export const STORE_FULL_DATA_HELP =
  "When enabled, raw simulation samples are saved in this browser with each project's results while you're signed " +
  "out. This uses significantly more storage.";
