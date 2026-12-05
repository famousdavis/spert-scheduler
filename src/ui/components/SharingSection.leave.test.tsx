// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * v0.91.5 (A-01): the Leave confirmation's sentence. It used to end "The owner can invite you again later.", which
 * describes an invitation, but an owner can add an existing user directly, without asking them. The sentence is now
 * the six other SPERT® Suite apps' Leave wording, with the project's name.
 *
 * Rendered through the real `SharingSection` as a signed-in, cloud-mode member who is NOT the owner, the only person
 * the Leave button is offered to. The sentence is read as the dialog's accessible description, which is what a
 * screen reader announces with it.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const env = vi.hoisted(() => ({
  user: { uid: "member-uid" } as { uid: string } | null,
  projects: [] as Array<{ id: string; name: string; owner: string | null }>,
}));

vi.mock("@ui/providers/AuthProvider", () => ({ useAuth: () => ({ user: env.user }) }));
vi.mock("@ui/providers/StorageProvider", () => ({ useStorage: () => ({ mode: "cloud" }) }));
vi.mock("@ui/hooks/use-project-store", () => {
  const state = () => ({ projects: env.projects, removeProjectLocally: vi.fn() });
  const useProjectStore = (selector: (s: ReturnType<typeof state>) => unknown) => selector(state());
  useProjectStore.getState = state;
  return { useProjectStore };
});
vi.mock("@ui/hooks/use-cloud-sync", () => ({
  getCloudSyncDriver: () => ({ listPendingInvites: async () => [], leaveProject: vi.fn() }),
}));
vi.mock("@infrastructure/firebase/firestore-sharing", () => ({
  getProjectMembers: async () => [],
  updateMemberRole: vi.fn(),
}));
vi.mock("@infrastructure/firebase/firebase", () => ({ getSendInvitationEmail: () => null }));
vi.mock("react-router-dom", () => ({ useNavigate: () => vi.fn() }));

import { SharingSection } from "./SharingSection";

const PROJECT_ID = "p1";

beforeEach(() => {
  env.user = { uid: "member-uid" };
  env.projects = [{ id: PROJECT_ID, name: "Cloud ERP Rollout", owner: "owner-uid" }];
});
afterEach(cleanup);

function openLeave() {
  render(<SharingSection projectId={PROJECT_ID} embedded />);
  fireEvent.click(screen.getByRole("button", { name: "Leave project" }));
  return screen.getByRole("dialog", { name: "Leave this project?" });
}

describe("the Leave confirmation (v0.91.5, A-01)", () => {
  it("says the owner can add you back without asking, and names the project in curly quotes", () => {
    expect(openLeave()).toHaveAccessibleDescription(
      "You will no longer see “Cloud ERP Rollout” or be able to open it. Its owner can add you back at any time, without asking you.",
    );
  });

  it("is not offered to the owner (the premise: the member above is not the owner)", () => {
    env.user = { uid: "owner-uid" };
    render(<SharingSection projectId={PROJECT_ID} embedded />);
    expect(screen.queryByRole("button", { name: "Leave project" })).toBeNull();
  });
});
