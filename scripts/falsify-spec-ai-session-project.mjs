// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// Falsification spec: a Connect AI session stays with the project it was started in. Each rule undone alone. The filter
// below runs every test file with "ai-connectivity" in its path: the hook's, and the project route's.
//
//   node scripts/falsify.mjs scripts/falsify-spec-ai-session-project.mjs
const at = (path) => new URL(`../src/${path}`, import.meta.url).pathname;
const HOOK = at("ui/hooks/use-ai-connectivity.ts");
const ROUTE = at("ui/pages/ProjectRoute.tsx");
const ROUTER = at("app/router.tsx");

const OWN_COPY = "    if (project.id !== boundProjectIdRef.current) return; // the session's copy is its own project's\n";
const DRAIN = "if (opsTargetWrongProject(boundProjectIdRef.current, current.id)) {";
const RESUME = "if (prevConsentRead !== null && !storedSessionMatchesProject(resolved.openProductId, project.id)) {";
const BEAT = "          expiresAt: sevenDaysOut(),\n        });\n      } catch (err: unknown) {";
const LOOK = "          browserConnectedAt: serverTimestamp(),\n        }).catch(() => {});";
const NAMES_OPEN = "          openProductId: productRef.current?.id ?? null,\n";

export const testFile = "ai-connectivity";

export const mutations = [
  // -- the page -----------------------------------------------------------------------------------
  { id: "R1  the page has no key: the move", file: ROUTE, find: "<ProjectPage key={id} />", replace: "<ProjectPage />", expectFailing: /shows no session there, and leaves the session with its own project/ },
  { id: "R2  the page has no key: the way back", file: ROUTE, find: "<ProjectPage key={id} />", replace: "<ProjectPage />", expectFailing: /applies every change that waited/ },
  { id: "R3  the router uses the page itself", file: ROUTER, find: 'import { ProjectRoute } from "@ui/pages/ProjectRoute";', replace: 'import { ProjectPage as ProjectRoute } from "@ui/pages/ProjectPage";', expectFailing: /closes the consent window that was open for the first project/ },
  { id: "R4  the key is the address (control)", file: ROUTE, find: "key={id}", replace: "key={`${id}${window.location.search}`}", expectFailing: /another address of the same project keeps the page/ },
  // -- the copy -----------------------------------------------------------------------------------
  { id: "C1  the copy's project check is dropped", file: HOOK, find: OWN_COPY, replace: "", expectFailing: /when another project is shown before the first copy is written/ },
  { id: "C2  the same, for Read Mode turned on later", file: HOOK, find: OWN_COPY, replace: "", expectFailing: /when Read Mode is turned on while another project is shown/ },
  { id: "C3  no copy at all (control)", file: HOOK, find: OWN_COPY, replace: "    if (project.id) return;\n", expectFailing: /its copy is written to the session/ },
  // -- the project the session says it is for -----------------------------------------------------
  { id: "P1  the heartbeat writes a project id", file: HOOK, find: BEAT, replace: BEAT.replace("        });", `${NAMES_OPEN}        });`), expectFailing: /on a heartbeat while another project is shown/ },
  { id: "P2  the same, with no project open", file: HOOK, find: BEAT, replace: BEAT.replace("        });", `${NAMES_OPEN}        });`), expectFailing: /on a heartbeat while no project is shown/ },
  { id: "P3  the same, after a reload in the other project", file: HOOK, find: BEAT, replace: BEAT.replace("        });", `${NAMES_OPEN}        });`), expectFailing: /after a reload with the other project open/ },
  { id: "P4  onVisible writes a project id", file: HOOK, find: LOOK, replace: LOOK.replace("        })", `${NAMES_OPEN}        })`), expectFailing: /when the tab is looked at again while another project is shown/ },
  { id: "P5  the same, while Connect AI starts", file: HOOK, find: LOOK, replace: LOOK.replace("        })", `${NAMES_OPEN}        })`), expectFailing: /when the tab is looked at while Connect AI starts in another project/ },
  // -- the changes --------------------------------------------------------------------------------
  { id: "O1  the resume's project check is dropped", file: HOOK, find: RESUME, replace: "if (prevConsentRead !== null && !storedSessionMatchesProject(project.id, project.id)) {", expectFailing: /after a reload with the other project open/ },
  { id: "O2  the drain's project check is dropped", file: HOOK, find: DRAIN, replace: "if (opsTargetWrongProject(null, current.id)) {", expectFailing: /rejects a drained batch after the user navigates to another project/ },
  { id: "O3  the drain refuses every change (control)", file: HOOK, find: DRAIN, replace: "if (current.id) {", expectFailing: /its changes are applied to it/ },
  // -- the undo step ------------------------------------------------------------------------------
  { id: "U1  teardown reads the open project's id", file: HOOK, find: "const pid = boundProjectIdRef.current;", replace: "const pid = productRef.current?.id;", expectFailing: /is its own project's while another project is shown/ },
  // -- a start that finishes late -----------------------------------------------------------------
  { id: "S1  the late start's check is dropped", file: HOOK, find: "if (!mountedRef.current) {", replace: "if (mountedRef.current === null) {", expectFailing: /the page goes during the new session's creation/ },
  { id: "S2  the page never notes that it went", file: HOOK, find: "      mountedRef.current = false;\n", replace: "", expectFailing: /the page goes during the stored session being read/ },
];
