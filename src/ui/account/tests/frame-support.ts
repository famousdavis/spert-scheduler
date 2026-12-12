// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { createElement as h, useEffect } from "react";
import { act, render } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import type { Project } from "@domain/models/types";
import { SCHEMA_VERSION } from "@domain/models/types";
import { Layout } from "@ui/components/Layout";
import { ProjectsPage } from "@ui/pages/ProjectsPage";
import { SettingsPage } from "@ui/pages/SettingsPage";
import { ProjectPage } from "@ui/pages/ProjectPage";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { AccountProvider } from "../AccountProvider";
import { fakeFirestore, projectPath } from "./fakes/firestore";
import type { FakeUser } from "./fakes/auth";
import { A, acceptHere, newPage, restore } from "./session-support";

/**
 * The account tests' frame (v0.93.0, ACCT26 WP4c): the REAL `Layout` (so the real `useCloudSync`, the notices, the
 * bodies and the dialogs) around the real pages, over WP4b's session fakes and WP2's rules-aware Firestore fake. Each
 * test file still writes the three `vi.mock` lines itself (`firebase/auth`, `firebase/firestore`,
 * `@infrastructure/firebase/firebase`).
 */

/** A project document on the server, as the driver writes one. */
export function serverDoc(p: Project, owner: string, members: Record<string, string>): Record<string, unknown> {
  // eslint-disable-next-line sonarjs/no-unused-vars
  const { id: _id, owner: _o, ...rest } = p; // NOSONAR — the document's id is its path
  return { ...JSON.parse(JSON.stringify(rest)), schemaVersion: SCHEMA_VERSION, owner, members };
}

/** `p` on the server, owned by `owner` (default A). */
export function seedOwn(p: Project, owner = A.uid, members: Record<string, string> = { [owner]: "owner" }): void {
  fakeFirestore.seed(projectPath(p.id), serverDoc(p, owner, members));
}

const router: { navigate: (path: string) => void } = { navigate: () => {} };
function Nav() {
  const nav = useNavigate();
  useEffect(() => {
    router.navigate = (path) => void nav(path);
  }, [nav]);
  return null;
}

/** The router's navigation, from a test. */
export function go(path: string): void {
  act(() => router.navigate(path));
}

/** The frame at `at`; with `provider`, inside the real `AccountProvider` (its own auth listener: `newPage({listen:false})`). */
export function mount(at = "/projects", provider = false): void {
  const tree = h(
    MemoryRouter,
    { initialEntries: [at] },
    h(Nav),
    h(
      Routes,
      null,
      h(
        Route,
        { element: h(Layout) },
        h(Route, { path: "/projects", element: h(ProjectsPage) }),
        h(Route, { path: "/settings", element: h(SettingsPage) }),
        h(Route, { path: "/project/:id", element: h(ProjectPage) }),
      ),
    ),
  );
  render(provider ? h(AccountProvider, null, tree) : tree);
}

/** A fresh page with a remembered session of `u` (the server is empty: seed it after this). */
export function freshPage(u: FakeUser = A, opts: { hint?: boolean; listen?: boolean } = {}): void {
  newPage({ hint: opts.hint ?? true, listen: opts.listen });
  fakeFirestore.ctl.uid = u.uid;
  acceptHere();
}

/** The page mounts at `at`, and auth restores `u`. */
export async function restoreAt(at = "/projects", u: FakeUser = A): Promise<void> {
  mount(at);
  await act(async () => {
    await restore(u);
  });
}

export const names = (): string[] => useProjectStore.getState().projects.map((p) => p.name);
export const readsOf = (kind: string): number => fakeFirestore.reads.filter((r) => r.kind === kind).length;
