// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { formatDateISO } from "@core/calendar/calendar";

/** The panel's "code was used" line: `at` is this browser's clock when it heard of the use, null when not known. */
export interface CodeUse {
  at: Date | null;
}

const ENDING = "If you didn't give it the code, press Disconnect.";
const TIME: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };
const DAY: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };

/**
 * The one sentence, in the browser's own format for the time and the date. The date is added once the day of the use
 * is no longer `today` (`YYYY-MM-DD`, local); no time is given when none is known, as after a reload.
 */
export function codeUsedSentence({ at }: CodeUse, today: string): string {
  if (!at) return `An AI assistant has used your code. ${ENDING}`;
  const time = new Intl.DateTimeFormat(undefined, TIME).format(at);
  if (formatDateISO(at) === today) return `An AI assistant used your code at ${time}. ${ENDING}`;
  const day = new Intl.DateTimeFormat(undefined, DAY).format(at);
  return `An AI assistant used your code on ${day} at ${time}. ${ENDING}`;
}
