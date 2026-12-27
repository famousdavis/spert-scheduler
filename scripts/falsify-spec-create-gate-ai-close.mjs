// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// Falsification spec for WI-112 (the controls that create a project are greyed out until the account's first load is
// ready, each create is checked again as it commits, and an answer from a session that has ended cannot open the next
// one's gate) and WI-111 (the Connect AI panel's close button, and the question Disconnect asks first).
//
// Each straw breaks ONE guarantee. S22, S27 and S30 are wrong designs. Each straw names EXACTLY the tests it must fail,
// and no others: read "K failing; named-match K", not merely a non-zero exit, because the runner prints ✔ when ANY
// named test fails.
//
// v0.93.0 (ACCT26) replaced the storage modes by the session, and 17 of the WI-112 straws here then pointed at code
// that had gone or failed no test. On 2026-12-26 their tests were written again for the new model. The tests each straw
// was written to fail were named before its run; the other tests it also fails were then added by name, from a run of
// every test that reaches the broken file (`vitest related`).
//
// NOT HERE, on purpose:
// - S8 (a load that FAILS never ends it): since v0.93.0 a failed load keeps the gate shut (T15-account-load.test.tsx).
// - S10 (the gate without the storage mode): there is no storage mode. S29 (the guard's place inside a try): that code
//   has gone; S28 breaks today's guard.
// - S32, S33 and S36 (focus after a Delete while New Project is greyed out): no tile is on show during the load since
//   v0.93.0, so no test gets there from the page. The page's code for it is still there, held by no test.
// - The empty Dashboard's own New Project and Load Sample: that panel never shows while the gate is shut.
// - Clone's own check at commit in ProjectsPage: the tile's button is disabled (S3), so no click reaches it.
//
// testFile is all of src/, so every straw runs against the whole suite.
const PAGE = new URL("../src/ui/pages/ProjectsPage.tsx", import.meta.url).pathname;
const TILE = new URL("../src/ui/components/ProjectTile.tsx", import.meta.url).pathname;
const DIALOG = new URL("../src/ui/components/NewProjectDialog.tsx", import.meta.url).pathname;
const SECTION = new URL("../src/ui/components/ActivityImportSection.tsx", import.meta.url).pathname;
const WORDS = new URL("../src/ui/helpers/cloud-create-gate.ts", import.meta.url).pathname;
const SYNC = new URL("../src/ui/hooks/use-cloud-sync.ts", import.meta.url).pathname;
const STORE = new URL("../src/ui/hooks/use-project-store.ts", import.meta.url).pathname;
const IMPORT = new URL("../src/ui/hooks/use-import-state.ts", import.meta.url).pathname;
const PANEL = new URL("../src/ui/components/ConnectAI/ConnectAiPanel.tsx", import.meta.url).pathname;

// ProjectsPage.cloud-create-gate.test.tsx
const A1 = "New Project and Load Sample are greyed out and a note says why; when the load ends they come back and the note goes";
const A7 =
  "a New Project window opened signed out: once a sign-in arrives, Create adds nothing, the window says why and keeps the name; after the load the same Create adds the project to the account";
const A8 =
  "Load Sample pressed signed out and landing inside the load adds nothing, and a message says why; pressed after the load, it adds the sample to the account";
const A12 = "is greyed out with a note while the first cloud load runs, Ctrl+Enter adds nothing, and after the load it imports";
const A13 =
  "the first sign-in's settings, arriving while the second sign-in's load runs, leave New Project and Load Sample greyed out until that load ends";
const A14 =
  "the first sign-in's settings, failing while the second sign-in's load runs, leave New Project and Load Sample greyed out until that load ends";
const A15 =
  "pressed signed out, with the Dashboard left before the sign-in: landing inside the load it adds nothing, and a message says why";
const A16 =
  "pressed signed out, with the Dashboard left during the load: landing after the load ends, it adds the sample to the account";
const A20 =
  "after a finished load, a sign-out opens it and a new sign-in greys New Project and Load Sample out again until its own load ends";
// ProjectTile.clone-gate.test.tsx and ActivityImportSection.test.tsx: the part no page can show since v0.93.0
const T_CLONE = "with the Dashboard's note given: true, a press clones 0 times";
const T_IMPORT = "importBlocked true: Ctrl+Enter and the button import 0 times";
// ProjectsPage.invitation-refetch.test.tsx (WI-113) — Import Projects
const I_PICKED =
  "a file reaching Import while it waits is refused as it is picked, in the note's words; chosen again after the load, it imports";
const I_LATER_REFETCH =
  "a file confirmed while a later re-fetch runs is refused, with Import greyed out and the note shown; when the re-fetch ends, the file chosen again imports";
const I_CONSTRUCTED =
  "constructed — the cloud sync's own gate shut with the projects loaded, a state no control of the app reaches: Import is greyed out with the note, and the confirm refuses";
// ProjectsPage.invitation-refetch.test.tsx (v0.86.1)
const I_FOCUS_NOTE =
  "v0.86.1: the refusal closed while Import is greyed out sends focus to the note that says why, and on to Import when the load ends";
// ProjectsPage.invitation-refetch.test.tsx and ProjectsPage.cloud-sign-in-display.test.tsx — an answer from a session that ended
const R_EMPTY =
  "with the first load ended empty and the invitation re-fetch still running, the Dashboard says the projects are loading, not that there are none";
const R_LATE = "after a sign-out, a late re-fetch answer leaves this browser's signed-out projects listed, stored and on screen";
const R_LATE_EMPTY = "after a sign-out, a late EMPTY re-fetch answer leaves this browser's list of signed-out projects as it was";
const R_FAILS = "a re-fetch that fails after a sign-out does not end the next sign-in's load";
const R_ANSWERS =
  "a re-fetch that answers after a sign-out neither ends the next sign-in's load nor puts its projects on screen";
const D_ENDED =
  "a re-fetch from a session that has ended fails without the line: the next session's Dashboard does not say a load failed";
const D_FIRST =
  "control: when the invitation re-fetch answers first, an empty answer from the first load keeps the invited project on show, as before";
const D_PAGE =
  "while an invitation re-fetch runs after the first load, the page of a project not yet listed says the projects are loading, until the re-fetch brings it";
const D_FAILED =
  "a failed first load while the invitation re-fetch still runs: the page says the projects are loading, not that a load failed, until the re-fetch answers — and then, the line gone, today's two lines";
// T15-account-load.test.tsx, T15-settings-gate.test.tsx — the account's one first load
const T15_LIST =
  "the list read refused: ONE unreachable — #14 with Try again, the list empty, every account-held writer disabled";
const T15_SETTINGS =
  "the settings read refused: ONE unreachable — #14 with Try again, the list empty, every account-held writer disabled";
const T15_PENDING =
  "pending: #8 on the Dashboard, the create gate (#7) and the account-held writers disabled; per-device editable";
const T1_LIST = "lists the account's projects (own and shared), in projectOrder, and nothing of anyone else's";
const G_SETTINGS = "Settings: every account-held Preferences control is disabled and described by the one #10 line";
const G_CALENDAR = "Calendar: the Company Holidays editor is disabled under the one #11 line";
// CloneScenarioDialog.test.tsx, UnifiedActivityGrid.section-limit.test.tsx
const C_DATE = "an empty date: Clone is off and the line beside it says why; unticking turns Clone back on";
const C_SECTION = "is off at 50, and the line under it, tied to the button, says why and what to do";
// import-row-numbers-and-messages.test.tsx
const M_ROW =
  "(b) while Import is greyed out for the cloud load, the row counts the activities but does not say 'ready to import'";
// ConnectAiPanel.test.tsx
const P1 = "the title row's Close button closes the panel, and the AI session stays";
const P2 = "Disconnect asks first: nothing is ended until the question is answered";
const P3 = "Cancel keeps the panel open and the session connected, and puts focus back on Disconnect";
const P4 = "Esc on the question closes only the question, and puts focus back on Disconnect";
const P5 = "confirming ends the session once, then closes the panel";
const P6 = "control: Esc closes the panel, and the AI session stays";
const P7 = "control: a press outside the panel closes it, and the AI session stays";


const escape = (s) => s.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

/** Matches exactly these test titles, as the verbose reporter prints them. */
const only = (...titles) => new RegExp(`> (?:${titles.map(escape).join("|")})$`);

export const testFile = "src/";
export const mutations = [
  // -- WI-112: the greyed-out controls ---------------------------------------------------------
  {
    id: "S1  the header's New Project is not greyed out  [expect 7: A1, A13, A14, A20, T15_LIST, T15_SETTINGS, T15_PENDING]",
    file: PAGE,
    find: "ref={newProjectRef}\n            onClick={() => setDialogOpen(true)}\n            disabled={createBlocked}",
    replace: "ref={newProjectRef}\n            onClick={() => setDialogOpen(true)}",
    expectFailing: only(A1, A13, A14, A20, T15_LIST, T15_SETTINGS, T15_PENDING),
  },
  {
    id: "S2  the header's Load Sample is not greyed out  [expect 5: A1, A13, A14, A16, A20]",
    file: PAGE,
    find: "onClick={handleLoadSample}\n            disabled={createBlocked}",
    replace: "onClick={handleLoadSample}",
    expectFailing: only(A1, A13, A14, A16, A20),
  },
  {
    id: "S3  a tile's Clone is not greyed out  [expect 1: T_CLONE]",
    file: TILE,
    find: "disabled={cloneUnavailableNoteId !== undefined}",
    replace: "disabled={false}",
    expectFailing: only(T_CLONE),
  },
  {
    id: "S5  the Dashboard's note never shows  [expect 8: A1, A13, A14, A16, A20, T15_LIST, T15_SETTINGS, T15_PENDING]",
    file: PAGE,
    find: "{createBlocked && (\n        // tabIndex -1:",
    replace: "{false && (\n        // tabIndex -1:",
    expectFailing: only(A1, A13, A14, A16, A20, T15_LIST, T15_SETTINGS, T15_PENDING),
  },
  {
    // The helper is shared: the reforecast date (WI-139), the "+ Section" cap (WI-164) and the account's settings use it
    // too. G_SETTINGS and G_CALENDAR each run twice, so 13 names read 15 failing.
    id: "S6  no greyed-out control is described to a screen reader  [expect 15: A1, A7, A12, A13, A14, A16, A20, T_IMPORT, I_FOCUS_NOTE, G_SETTINGS, G_CALENDAR, C_DATE, C_SECTION]",
    file: WORDS,
    find: 'return unavailable ? { "aria-describedby": reasonId } : {};',
    replace: "return {};",
    expectFailing: only(
      A1, A7, A12, A13, A14, A16, A20, T_IMPORT, I_FOCUS_NOTE, G_SETTINGS, G_CALENDAR, C_DATE, C_SECTION,
    ),
  },
  // -- WI-112: the flag ---------------------------------------------------------------------------
  {
    id: "S7  a load that succeeds never ends it  [expect 12: A1, A7, A8, A12, A13, A14, A16, A20, I_PICKED, I_LATER_REFETCH, I_FOCUS_NOTE, T1_LIST]",
    file: SYNC,
    find: "store().setCloudSyncReady(true);",
    replace: "// (never opened)",
    expectFailing: only(
      A1, A7, A8, A12, A13, A14, A16, A20,
      I_PICKED, I_LATER_REFETCH, I_FOCUS_NOTE, T1_LIST,
    ),
  },
  {
    // The guard: without it, the late answer of a session that has ended opens the NEXT sign-in's gate. A late failure
    // (A14) does not: it leaves the gate shut.
    id: "S28 a load abandoned while its preferences load ends the next sign-in's load  [expect 10: A13, R_EMPTY, R_LATE, R_LATE_EMPTY, R_FAILS, R_ANSWERS, D_ENDED, D_FIRST, D_PAGE, D_FAILED]",
    file: SYNC,
    find: "      if (!isCurrent()) return;\n      ctx.openErrorGate();",
    replace: "      ctx.openErrorGate();",
    expectFailing: only(
      A13, R_EMPTY, R_LATE, R_LATE_EMPTY, R_FAILS, R_ANSWERS, D_ENDED, D_FIRST,
      D_PAGE, D_FAILED,
    ),
  },
  {
    // Either reset alone covers for the other; only together do they decide a second sign-in.
    id: "S18 neither place sets the flag false — where a cloud load begins, and where cloud sync stops  [expect 4: A20, T15_LIST, T15_SETTINGS, T15_PENDING]",
    file: SYNC,
    find: "    store.setCloudSyncReady(false);\n",
    replace: "",
    also: { find: "      s.setCloudSyncReady(false);\n", replace: "" },
    expectFailing: only(A20, T15_LIST, T15_SETTINGS, T15_PENDING),
  },
  // -- WI-112: each create checked again as it commits ------------------------------------------
  {
    id: "S11 the New Project window's Create is not checked  [expect 1: A7]",
    file: DIALOG,
    find: "if (name.trim() && !blocked) {",
    replace: "if (name.trim()) {",
    expectFailing: only(A7),
  },
  {
    id: "S12 the New Project window's line never shows  [expect 1: A7]",
    file: DIALOG,
    find: "{blocked && (\n              <p id={blockedId}",
    replace: "{false && (\n              <p id={blockedId}",
    expectFailing: only(A7),
  },
  {
    id: "S13 the sample's build is not checked when it lands  [expect 2: A8, A15]",
    file: STORE,
    find: "if (isRefused?.()) return null;",
    replace: "// (not checked)",
    expectFailing: only(A8, A15),
  },
  {
    id: "S17 Import Projects' Confirm checks cloudDataLoaded alone  [expect 1: I_CONSTRUCTED]",
    file: IMPORT,
    find: "    // importWaitsForCloud: see where it is defined.\n    if (importWaitsForCloud) {",
    replace: '    // importWaitsForCloud: see where it is defined.\n    if (mode === "cloud" && !cloudDataLoaded) {',
    expectFailing: only(I_CONSTRUCTED),
  },
  // -- WI-112: Settings' Import Activities -------------------------------------------------------
  {
    id: "S14 Import Activities is not greyed out  [expect 3: A12, T_IMPORT, M_ROW]",
    file: SECTION,
    find: "disabled={importBlocked}",
    replace: "disabled={false}",
    expectFailing: only(A12, T_IMPORT, M_ROW),
  },
  {
    id: "S15 Import Activities' commit is not checked (Ctrl+Enter)  [expect 2: A12, T_IMPORT]",
    file: SECTION,
    find: "if (importBlocked) return;",
    replace: "// (not checked)",
    expectFailing: only(A12, T_IMPORT),
  },
  {
    id: "S16 Import Activities' line never shows  [expect 2: A12, T_IMPORT]",
    file: SECTION,
    find: "{importBlocked && (\n                    <p id={blockedId}",
    replace: "{false && (\n                    <p id={blockedId}",
    expectFailing: only(A12, T_IMPORT),
  },
  {
    // Every target (owner ruling, 2026-10-09). An earlier build greyed it only for a new project — this puts that back.
    id: "S34 Import Activities is greyed out only for a new project  [expect 1: T_IMPORT]",
    file: SECTION,
    find: "  importBlocked = false,\n}: ActivityImportSectionProps) {",
    replace: "  importBlocked: importBlockedProp = false,\n}: ActivityImportSectionProps) {",
    also: {
      find: "  const preferences = usePreferencesStore((s) => s.preferences);\n",
      replace:
        '  const preferences = usePreferencesStore((s) => s.preferences);\n  const importBlocked = importBlockedProp && targetProjectId === "new";\n',
    },
    expectFailing: only(T_IMPORT),
  },
  // -- WI-112: the sample, ready on another page -----------------------------------------------
  {
    // An earlier design: the landing asks a copy the Dashboard keeps current — which stops updating once
    // the Dashboard is left, frozen at whatever it was then: open (A15) or shut (A16).
    id: "S30 WRONG DESIGN: the sample's landing asks a copy the Dashboard keeps  [expect 2: A15, A16]",
    file: PAGE,
    find: "  const createNoteRef = useRef<HTMLParagraphElement>(null);\n",
    replace:
      "  const createNoteRef = useRef<HTMLParagraphElement>(null);\n  const createBlockedRef = useRef(createBlocked);\n  useEffect(() => {\n    createBlockedRef.current = createBlocked;\n  }, [createBlocked]);\n",
    also: {
      find: "loadSampleProject(newProjectOwner, isCloudCreateBlocked)",
      replace: "loadSampleProject(newProjectOwner, () => createBlockedRef.current)",
    },
    expectFailing: only(A15, A16),
  },
  {
    id: "S31 a refused sample says nothing  [expect 2: A8, A15]",
    file: PAGE,
    find: "        toast.error(SAMPLE_NOT_ADDED_MESSAGE);\n",
    replace: "",
    expectFailing: only(A8, A15),
  },
  {
    // The window's line is a note, like the Dashboard's and Settings'.
    id: "S35 the New Project window's line is not a note  [expect 1: A7]",
    file: DIALOG,
    find: '<p id={blockedId} role="note" className="text-sm text-amber-700 dark:text-amber-300">',
    replace: '<p id={blockedId} className="text-sm text-amber-700 dark:text-amber-300">',
    expectFailing: only(A7),
  },
  // -- WI-111 ----------------------------------------------------------------------------------
  {
    id: "S21 the panel has no Close button  [expect 6: P1, the × census row, Connect AI's four contrast rows]",
    file: PANEL,
    find:
      '            <Dialog.Close asChild>\n              <button\n                type="button"\n                aria-label="Close"\n                className="shrink-0 p-1 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 transition-colors"\n              >\n                <CloseIcon />\n              </button>\n            </Dialog.Close>\n',
    replace: "",
    expectFailing: only(
      P1,
      "the buttons labelled Close in a window are exactly the three checked below",
      "ConnectAiPanel.tsx — light, at rest",
      "ConnectAiPanel.tsx — light, on hover",
      "ConnectAiPanel.tsx — dark, at rest",
      "ConnectAiPanel.tsx — dark, on hover",
    ),
  },
  {
    id: "S22 WRONG DESIGN: the Close button also ends the session  [expect 1: P1]",
    file: PANEL,
    find: 'aria-label="Close"',
    replace: 'aria-label="Close"\n                onClick={() => {\n                  void onDisconnect();\n                }}',
    expectFailing: only(P1),
  },
  {
    id: "S23 Disconnect ends the session at once, without asking  [expect 4: P2, P3, P4, P5]",
    file: PANEL,
    find: "onClick={() => setConfirmingDisconnect(true)}",
    replace: "onClick={handleDisconnect}",
    expectFailing: only(P2, P3, P4, P5),
  },
  {
    id: "S24 Cancel and Esc on the question end the session too  [expect 2: P3, P4]",
    file: PANEL,
    find: 'confirmLabel="Disconnect"\n            destructive',
    replace: 'confirmLabel="Disconnect"\n            onCancel={() => {\n              void handleDisconnect();\n            }}\n            destructive',
    expectFailing: only(P3, P4),
  },
  {
    id: "S25 confirming the question does nothing  [expect 1: P5]",
    file: PANEL,
    find: "onConfirm={() => {\n              void handleDisconnect();\n            }}",
    replace: "onConfirm={() => {}}",
    expectFailing: only(P5),
  },
  {
    id: "S26 the question says something else  [expect 1: P2]",
    file: PANEL,
    find: '"The AI will no longer be able to change this project, and',
    replace: '"The AI can no longer change this project, and',
    expectFailing: only(P2),
  },
  {
    id: "S27 WRONG DESIGN: closing the panel (Esc, outside, ×) ends the session  [expect 3: P1, P6, P7]",
    file: PANEL,
    find: "onOpenChange={(o) => { if (!o) onClose(); }}",
    replace: "onOpenChange={(o) => { if (!o) { void onDisconnect(); onClose(); } }}",
    expectFailing: only(P1, P6, P7),
  },
];
