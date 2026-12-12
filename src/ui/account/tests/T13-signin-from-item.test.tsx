// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T13: signing in from inside a browser item (ACCOUNT-CONTRACT §6.2 steps 1–4; design 1d §7.1 T13, 1c I12), through
 * the REAL `AccountProvider`, controller and project store. A field of a `local` project is focused with an unsaved
 * draft that commits on blur, as the app's buffered fields do; then an interactive sign-in settles.
 *
 * - The draft lands in `spert:project:local:*` (the target is still `local` when the blur commits).
 * - No write reaches `spertscheduler_projects` or `spertscheduler_settings`; the only `spertscheduler_*` write is the
 *   profile (`spertscheduler_profiles/{uid}`, §6.3 "Profile writes", after settling).
 * - The collection screen; no "no longer have access" notice.
 * - A restore with the hint on `/project/:id` keeps the URL (no navigation).
 *
 * Falsifiers (each run once; `wp4b/REPORT.md`): T13-F1 switch the target before the blur (`setStoreWriteTarget(
 * "signedIn")` first in `becomeSignedInFromBrowser`) → "the draft lands" red; T13-F2 go to the collection screen on a
 * restore with the hint (`goToCollection()` in `settleSignedIn` for every settle) → "a restore keeps the URL" red.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { useState } from "react";

vi.mock("firebase/auth", async () => (await import("./fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule);

import { useProjectStore } from "@ui/hooks/use-project-store";
import { useNotificationStore } from "@ui/hooks/use-notification-store";
import { AccountProvider } from "../AccountProvider";
import { HINT_KEY, projectKey } from "../core/keys";
import { popupSignIn } from "../session/controller";
import { storeAcceptance } from "../session/terms";
import { useSessionStore } from "../session/session-store";
import { fakeAuth } from "./fakes/auth";
import { fakeFirestore } from "./fakes/firestore";
import { makeProject, put } from "./support";
import { A, log, newPage, recordOnServer, settle } from "./session-support";

/** A buffered name field: the draft lives in the component and commits to the store on blur. */
function NameField({ id }: { id: string }) {
  const [draft, setDraft] = useState("Draft not yet committed");
  return (
    <input
      aria-label="Project name"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => useProjectStore.getState().renameProject(id, draft)}
    />
  );
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("T13: a sign-in from inside a browser item", () => {
  it("the draft lands in spert:project:local:*, nothing reaches the account's projects or settings, the collection screen", async () => {
    newPage({ status: "signedOut", listen: false });
    const p = makeProject("Browser item", 1);
    put(localStorage, "local", p);
    useProjectStore.getState().loadProjects();
    render(
      <AccountProvider>
        <NameField id={p.id} />
      </AccountProvider>,
    );
    fakeAuth.report(null);
    await act(() => settle());
    const field = document.querySelector<HTMLInputElement>("input[aria-label='Project name']")!;
    act(() => field.focus());
    expect(document.activeElement).toBe(field);

    storeAcceptance();
    fakeAuth.ctl.popup = A;
    await act(async () => {
      await popupSignIn("google");
    });
    await act(() => settle());

    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(JSON.parse(localStorage.getItem(projectKey("local", p.id))!).name).toBe("Draft not yet committed");
    const accountWrites = fakeFirestore.writes.filter((w) => w.path.startsWith("spertscheduler_"));
    expect(accountWrites.map((w) => w.path)).toEqual([`spertscheduler_profiles/${A.uid}`]);
    expect(log).toContain("nav:/projects");
    expect(useProjectStore.getState().projects).toEqual([]);
    expect(useNotificationStore.getState().notifications.map((n) => n.message)).not.toContainEqual(
      expect.stringMatching(/no longer have access/),
    );
  });

  it("a restore with the hint on /project/:id keeps the URL", async () => {
    newPage({ status: "restoring", listen: false });
    localStorage.setItem(HINT_KEY, "1");
    recordOnServer(A.uid);
    window.history.replaceState(null, "", "/project/p-123");
    render(<AccountProvider>{null}</AccountProvider>);
    fakeAuth.report(A);
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(log.filter((l) => l.startsWith("nav:"))).toEqual([]);
    expect(window.location.pathname).toBe("/project/p-123");
    window.history.replaceState(null, "", "/");
  });
});
