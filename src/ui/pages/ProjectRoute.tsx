// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useParams } from "react-router-dom";
import { ProjectPage } from "./ProjectPage";

/**
 * The route of a project's page: each project gets a page of its own. Going straight from one project to another, as a
 * jump in the browser's history does, leaves the first page and opens the second, exactly as going through the project
 * list does. React Router by itself would keep the one page and only change its id.
 */
export function ProjectRoute() {
  const { id } = useParams<{ id: string }>();
  return <ProjectPage key={id} />;
}
