// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T13, the URL cases (ACCOUNT-CONTRACT §6.2, §14 T13; v0.93.0 WP9), through the REAL frame: a restore with the hint on
 * `/project/:id` whose id the account refuses (the first load does not list it: the deployed `get` rule refuses a
 * project the person is not a member of, and a missing one alike).
 *
 * - (a) the id is a `spert:project:local:` key: the collection screen, no access-denied notice, no live Connect AI
 *   session;
 * - (b) the same, the id held in a hold of this person;
 * - (c) control: the browser does not hold the id: today's "no longer available" lines, on the project's URL, and the
 *   stored Connect AI session untouched.
 *
 * Falsifiers (each run once; WP9 report): T13U-F1 `refused-url.ts` `browserHolds` · return false → (a) and (b) red (the
 * notice shows, the URL stays); T13U-F2 `refused-url.ts` `leaveRefusedBrowserItem` · drop `endAiSessionForSignOut()` →
 * (a)'s Connect AI assertion red.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, screen } from "@testing-library/react";

vi.mock("firebase/auth", async () => (await import("./fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule);

import { AI_SESSION_ID_KEY } from "@app/ai-connectivity-constants";
import { useNotificationStore } from "@ui/hooks/use-notification-store";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { writeHold } from "../core/holds";
import { useSessionStore } from "../session/session-store";
import { makeProject, put } from "./support";
import { A, settle } from "./session-support";
import { freshPage, names, restoreAt, seedOwn } from "./frame-support";

const V = "uid-v";
const NOT_AVAILABLE = "This project is no longer available.";
const NO_LONGER_SHARED = "It may have been deleted or is no longer shared with you.";
const AI_SESSION = "ai-session-1";

/** The Dashboard (the collection screen) is on show: its heading row's `h1`. */
const onCollection = (): boolean =>
  screen.queryAllByRole("heading", { level: 1 }).some((h) => h.textContent === "Projects");

const toasts = (): string[] => useNotificationStore.getState().notifications.map((n) => n.message);

/** A restore of A with the hint on `/project/:id`, A's own project on the server, and a stored Connect AI session. */
async function restoreOn(id: string): Promise<void> {
  localStorage.setItem(AI_SESSION_ID_KEY, AI_SESSION);
  await restoreAt(`/project/${id}`);
  await act(async () => settle());
  expect(useSessionStore.getState().status).toBe("signedIn");
  expect(useProjectStore.getState().cloudDataLoaded).toBe(true);
}

/** No access-denied notice of either kind: the page's lines and the listener's toast. */
function expectNoAccessNotice(): void {
  expect(screen.queryByText(NOT_AVAILABLE)).toBeNull();
  expect(screen.queryByText(NO_LONGER_SHARED)).toBeNull();
  expect(toasts()).not.toContainEqual(expect.stringMatching(/no longer have access/));
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  freshPage();
  useNotificationStore.setState({ notifications: [] });
  seedOwn(makeProject("Account project", 1));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("T13: a restore with the hint on a URL the account refuses", () => {
  it("(a) the id is a spert:project:local: key: the collection screen, no notice, no live Connect AI session", async () => {
    const p = makeProject("Browser item", 1);
    put(localStorage, "local", p);
    await restoreOn(p.id);
    expectNoAccessNotice();
    expect(onCollection()).toBe(true);
    expect(names()).toEqual(["Account project"]);
    expect(localStorage.getItem(AI_SESSION_ID_KEY)).toBeNull();
  });

  it("(b) the id is a hold's project: the collection screen, no notice, no live Connect AI session", async () => {
    const p = makeProject("Held item", 1);
    expect(writeHold(localStorage, A.uid, { kind: "unsent", project: p, fp: "fp-held", at: 1 }, () => "h1")).not.toBeNull();
    await restoreOn(p.id);
    expectNoAccessNotice();
    expect(onCollection()).toBe(true);
    expect(names()).toEqual(["Account project"]);
    expect(localStorage.getItem(AI_SESSION_ID_KEY)).toBeNull();
  });

  it("(c) control: the browser does not hold the id — today's lines, on the project's URL, the AI session untouched", async () => {
    const p = makeProject("Someone else's", 1);
    seedOwn(p, V); // on the server, another person's: A's get is refused, and the list does not name it
    // Another person's hold of the same id does not count: only this person's holds do.
    expect(writeHold(localStorage, V, { kind: "unsent", project: p, fp: "fp-v", at: 1 }, () => "hv")).not.toBeNull();
    await restoreOn(p.id);
    expect(onCollection()).toBe(false);
    expect(screen.getByText(NOT_AVAILABLE)).toBeInTheDocument();
    expect(screen.getByText(NO_LONGER_SHARED)).toBeInTheDocument();
    expect(localStorage.getItem(AI_SESSION_ID_KEY)).toBe(AI_SESSION);
  });
});
