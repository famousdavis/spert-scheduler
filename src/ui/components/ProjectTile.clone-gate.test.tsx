// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ProjectTile } from "./ProjectTile";
import { createProject } from "@app/api/project-service";

/**
 * WI-112: a clone made while the account's projects load would never reach the account. Since v0.93.0 the Dashboard
 * lists no tile meanwhile, so the page cannot show this; the tile's own part is asked here, for a later release that
 * keeps tiles on screen during a load.
 */
describe("WI-112: a tile's Clone while the account's projects load", () => {
  const NOTE = "New Project, Load Sample and Clone are unavailable until your account's projects load.";

  it.each([
    [true, 0],
    [false, 1],
  ])("with the Dashboard's note given: %s, a press clones %i times", (waiting, times) => {
    const project = createProject("Arthur Dent Survey", "2026-10-05");
    const onClone = vi.fn();
    render(
      <>
        <p id="note">{NOTE}</p>
        <ProjectTile
          project={project}
          onNavigate={() => {}}
          onDelete={() => {}}
          onClone={onClone}
          cloneUnavailableNoteId={waiting ? "note" : undefined}
        />
      </>,
    );
    const clone = screen.getByRole("button", { name: "Clone project" });
    if (waiting) {
      expect(clone).toBeDisabled();
      expect(clone).toHaveAccessibleDescription(NOTE);
    } else {
      expect(clone).toBeEnabled();
    }
    fireEvent.click(clone);
    expect(onClone).toHaveBeenCalledTimes(times);
    if (!waiting) expect(onClone).toHaveBeenCalledWith(project.id);
  });
});
