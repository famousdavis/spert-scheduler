// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { ReactNode } from "react";

/**
 * A link that opens a new tab: "↗" for the eye, "(opens in a new tab)" for screen readers (contract §7 About). `sr` is
 * the whole hidden text, its leading space included: an Open PDF link passes its own, which names the guide.
 */
export function NewTab({ href, children, className, sr = " (opens in a new tab)" }: {
  href: string;
  children: ReactNode;
  className?: string;
  sr?: string;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <span aria-hidden="true"> ↗</span>
      <span className="sf-sr">{sr}</span>
    </a>
  );
}
