// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Privacy Policy 1.5 §2.8 says page addresses reach Vercel Web Analytics "with any query string or project identifier
 * removed". Vercel sends the address as the browser has it, so every event passes through `redactEvent` first
 * (`SiteAnalytics`, mounted once in `main.tsx`).
 *
 * The router (`src/app/router.tsx`) has one static segment at most, always the first, and one identifier position:
 * `/project/:id`. So the path is redacted by route shape, not by guessing what an ID looks like: a first segment the
 * router names is kept, and EVERY other segment becomes `[id]`. An address the router does not know (a typo, an old
 * link, `/project/<id>/<anything>`) therefore fails safe: it is counted, with nothing of it but known words.
 *
 * The query string goes whole: it carries `?invite=<token>` and `/calendar?project=<id>`. So does the fragment: the
 * app routes by path (`createBrowserRouter`), never by hash.
 */
export const ID_PLACEHOLDER = "[id]";

/** The router's first-segment words. `project` is kept as the word; the segment after it is the project's ID. */
const KNOWN_FIRST_SEGMENTS = new Set(["projects", "project", "calendar", "settings", "about", "changelog"]);

/** A path with every segment but a known first one replaced by `[id]`. React Router matches case-insensitively. */
export function redactPath(pathname: string): string {
  const segments = pathname.split("/").filter((segment) => segment !== "");
  const kept = segments.map((segment, index) => {
    const word = segment.toLowerCase();
    return index === 0 && KNOWN_FIRST_SEGMENTS.has(word) ? word : ID_PLACEHOLDER;
  });
  return `/${kept.join("/")}`;
}

/** The address with its query string and fragment dropped and its identifiers replaced. */
export function redactUrl(href: string): string {
  const url = new URL(href);
  url.search = "";
  url.hash = "";
  url.pathname = redactPath(url.pathname);
  return url.toString();
}

/** Vercel's `beforeSend`: every event type, never `null`, so the visit is still counted. */
export function redactEvent<T extends { url: string }>(event: T): T {
  return { ...event, url: redactUrl(event.url) };
}
