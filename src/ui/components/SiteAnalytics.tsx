// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { Analytics } from "@vercel/analytics/react";
import { redactEvent } from "@ui/helpers/analytics-redaction";

/**
 * Vercel Web Analytics (Privacy Policy 1.5 §2.8): page visits, counted, with the address redacted first. This is the
 * only place `@vercel/analytics` is imported (`analytics-redaction.test.ts` holds it there), so no event can skip
 * `redactEvent`.
 *
 * Production builds only. In development the SDK loads a debug script from va.vercel-scripts.com, which the CSP in
 * `index.html` refuses; a production build loads `/_vercel/insights/script.js` from this origin, which it allows.
 */
export function SiteAnalytics() {
  if (!import.meta.env.PROD) return null;
  return <Analytics beforeSend={redactEvent} />;
}
