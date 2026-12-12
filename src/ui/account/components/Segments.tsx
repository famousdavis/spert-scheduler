// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { Fragment } from "react";
import { LEGAL_URLS, type Segments as SegmentList } from "@ui/helpers/spert-account";

/**
 * The one renderer of the account module's segments (ACCOUNT-CONTRACT §13): text as text; every ® and ™ as the
 * frame's INLINE mark, `.sf-mark.sf-mark--inline` (stylesheet v5, D17), never the bare `.sf-mark`, which is the brand
 * title's raised 12 / 9 px mark (frame-check's `account.mark`); each legal link at the module's own address
 * (`LEGAL_URLS`), in a new tab. `linkClassName` lets a dialog colour its links on its own ground.
 */
export function Segments({ value, linkClassName }: Readonly<{ value: SegmentList; linkClassName?: string }>) {
  return (
    <>
      {value.map((seg, i) => {
        if (typeof seg === "string") return <Fragment key={i}>{seg}</Fragment>;
        if ("mark" in seg) {
          return (
            <span key={i} className="sf-mark sf-mark--inline">
              {seg.mark}
            </span>
          );
        }
        return (
          <a key={i} href={LEGAL_URLS[seg.link]} target="_blank" rel="noopener noreferrer" className={linkClassName}>
            {seg.text}
          </a>
        );
      })}
    </>
  );
}
