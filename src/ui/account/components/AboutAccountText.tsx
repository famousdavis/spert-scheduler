// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { aboutHeldText, aboutUntilSignInText, aboutWhenSignedInText } from "@ui/helpers/spert-account";
import { SCH_WORDS } from "../words";
import { Segments } from "./Segments";

/**
 * The About page's "Your data and storage" paragraphs once Scheduler has adopted the account contract (§11.3; FRAME §7
 * item 6): the two shared paragraphs, the first with Connect AI's clause (Scheduler has Connect AI), then the third that
 * only an app holding work for an account shows. Three `<p>`, for the page's section after its `h2`; the page puts
 * `data-sf-account="1"` on `.sf-about`.
 */
export function AboutAccountText() {
  return (
    <>
      <p>
        <Segments value={aboutUntilSignInText(SCH_WORDS, true)} />
      </p>
      <p>
        <Segments value={aboutWhenSignedInText(SCH_WORDS)} />
      </p>
      <p>{aboutHeldText(SCH_WORDS)}</p>
    </>
  );
}
