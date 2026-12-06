// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it, expect } from "vitest";
import { redactEvent, redactPath, redactUrl } from "@ui/helpers/analytics-redaction";

/**
 * Privacy Policy 1.5 §2.8: page addresses reach Vercel "with any query string or project identifier removed". If an
 * identifier gets through, the policy is false. Every address below carries an ID, a query string and a fragment.
 */
const ORIGIN = "https://scheduler.spertsuite.com";
const PROJECT_ID = "k3J9xQ2mZ7pL4vR8tN1w"; // a Firestore-style auto ID
const LOCAL_ID = "3f2b8c1e-9d4a-4e6b-8a7c-1f0e2d3c4b5a"; // a crypto.randomUUID() project ID

describe("analytics redaction: every address that carries an identifier", () => {
  it.each([
    // /project/:id, the only identifier position in the router
    [`/project/${PROJECT_ID}?invite=abc123#gantt`, "/project/[id]"],
    [`/project/${LOCAL_ID}?tab=2`, "/project/[id]"],
    [`/Project/${PROJECT_ID}`, "/project/[id]"],
    // ?invite=<token>, the invitation landing (useInvitationLanding), on any page
    ["/?invite=AbCdEf0123456789&x=1#top", "/"],
    ["/projects?invite=AbCdEf0123456789", "/projects"],
    // /calendar?project=<id>, the project page's calendar link
    [`/calendar?project=${encodeURIComponent(PROJECT_ID)}#month`, "/calendar"],
    // addresses the router does not know fail safe: nothing of them but known words
    [`/project/${PROJECT_ID}/extra?x=1`, "/project/[id]/[id]"],
    [`/projects/${PROJECT_ID}`, "/projects/[id]"],
    [`/${PROJECT_ID}?invite=abc123#x`, "/[id]"],
    [`/share/${PROJECT_ID}/view`, "/[id]/[id]/[id]"],
  ])("%s → %s", (path, expected) => {
    expect(redactUrl(`${ORIGIN}${path}`)).toBe(`${ORIGIN}${expected}`);
  });
});

describe("analytics redaction: addresses with nothing to remove", () => {
  it.each(["/", "/projects", "/calendar", "/settings", "/about", "/changelog"])("%s is unchanged", (path) => {
    expect(redactUrl(`${ORIGIN}${path}`)).toBe(`${ORIGIN}${path}`);
  });

  it("the root keeps its slash", () => {
    expect(redactPath("/")).toBe("/");
    expect(redactUrl(`${ORIGIN}`)).toBe(`${ORIGIN}/`);
  });
});

describe("analytics redaction: the event", () => {
  it("redacts a page view and a custom event alike, and never cancels either", () => {
    const view = redactEvent({ type: "pageview" as const, url: `${ORIGIN}/project/${PROJECT_ID}?invite=abc123#x` });
    const event = redactEvent({ type: "event" as const, url: `${ORIGIN}/calendar?project=${PROJECT_ID}` });
    expect(view).toEqual({ type: "pageview", url: `${ORIGIN}/project/[id]` });
    expect(event).toEqual({ type: "event", url: `${ORIGIN}/calendar` });
  });
});

describe("analytics redaction: the router's own route shapes", () => {
  // Every `path:` in the router, its params filled with an ID. A new static route missing from the redaction's word
  // list is counted as `/[id]` (safe, but useless): this test names it. A param in first position would fail too.
  const router = readFileSync(join(process.cwd(), "src", "app", "router.tsx"), "utf8");
  const paths = [...router.matchAll(/\bpath:\s*"([^"]+)"/g)].map((m) => m[1] ?? "").filter((p) => p !== "" && p !== "/" && p !== "*");

  it("finds the router's routes (must-find control)", () => {
    expect(paths).toEqual(expect.arrayContaining(["projects", "project/:id", "calendar"]));
  });

  it.each(paths)("%s keeps its words and loses its identifiers", (path) => {
    const filled = path.split("/").map((seg) => (seg.startsWith(":") ? PROJECT_ID : seg));
    const expected = path.split("/").map((seg) => (seg.startsWith(":") ? "[id]" : seg));
    expect(redactPath(`/${filled.join("/")}`)).toBe(`/${expected.join("/")}`);
  });
});

describe("analytics redaction: where the SDK is mounted", () => {
  const SRC = join(process.cwd(), "src");
  function filesUnder(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? filesUnder(path) : [path];
    });
  }

  it("the app root mounts the redacting wrapper, never a bare <Analytics />", () => {
    const main = readFileSync(join(SRC, "main.tsx"), "utf8");
    expect(main).toContain("<SiteAnalytics />");
    expect(main).not.toMatch(/<Analytics\b/);
    expect(main).not.toContain("@vercel/analytics");
  });

  it("the wrapper hands every event to redactEvent", () => {
    const wrapper = readFileSync(join(SRC, "ui", "components", "SiteAnalytics.tsx"), "utf8");
    expect(wrapper).toContain("<Analytics beforeSend={redactEvent} />");
  });

  it("@vercel/analytics is imported in SiteAnalytics.tsx and nowhere else", () => {
    const importers = filesUnder(SRC)
      .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith(".test.ts") && !f.endsWith(".test.tsx"))
      .filter((f) => /from\s+["']@vercel\/analytics/.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f));
    expect(importers).toEqual([join("ui", "components", "SiteAnalytics.tsx")]);
  });
});
