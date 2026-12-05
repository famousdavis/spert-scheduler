// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// v0.91.6 (A-01) — falsification spec: Leave on the Dashboard tile, in Delete's corner.
// F1–F6 break the tile: its slot, its gate, the one-control rule and the focus after it.
// L1–L5 break the Leave flow under it: the listener's toast, the listener's teardown, R4 both
// ways (a refusal cancels nothing; a success cancels the save), and the transaction's owner check. Against the whole suite.
//
// F2 as briefed (a gate keyed on a role) cannot be written: the store's Project carries no
// members map (useCloudSync strips `_members`), so no role reaches the Dashboard. F2a and F2b
// break the two other conditions of the gate instead.
//
// ⚠️ Every straw is one needle, with no `also`. `falsify.mjs` passes a straw on ANY named
// match: the `[expect N]` in each id is the count measured when this spec was written.
//
//   node scripts/falsify.mjs scripts/falsify-spec-tile-leave.mjs
const TILE = new URL("../src/ui/components/ProjectTile.tsx", import.meta.url).pathname;
const GATE = new URL("../src/ui/helpers/canLeaveProject.ts", import.meta.url).pathname;
const PAGE = new URL("../src/ui/pages/ProjectsPage.tsx", import.meta.url).pathname;
const SYNC = new URL("../src/ui/hooks/use-cloud-sync.ts", import.meta.url).pathname;
const FLOW = new URL("../src/ui/hooks/leave-shared-project.ts", import.meta.url).pathname;
const DRIVER = new URL("../src/infrastructure/firebase/firestore-driver.ts", import.meta.url).pathname;
const escape = (s) => s.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
const only = (...titles) => new RegExp(`> (?:${titles.map(escape).join("|")})$`);

// ProjectsPage.tile-leave.test.tsx
const MEMBER_SLOT =
  "a member's tile (cloud, signed in, not the owner field) has Leave in Delete's corner, always visible, and no Delete";
const OWNER = "the owner's tile has Delete and no Leave";
const LOCAL = "in local mode a tile has Delete and no Leave, whatever its owner field says";
const NULL_OWNER = "a legacy cloud project with a null owner keeps Delete (it may be the user's own)";
const SUCCESS = "on success: the transaction for that project, the tile gone, “You left”, and focus on the next tile";
const REFUSAL = "a refusal is shown with the suite's reason, the tile stays, and focus returns to its Leave";
// use-cloud-sync.leave.test.ts
const ORDER_1 = "order 1: the denial arrives while the Leave is in flight — no access toast, only “You left”";
const ORDER_2 =
  "order 2: the Leave settles first — the listener is stopped before the mark clears, so no denial can follow";
const R4 = "success cancels the project's pending save (R4)";
const REFUSED_CANCELS_NOTHING = "a refused Leave cancels nothing, removes nothing, keeps the listener, and clears the mark";
// firestore-driver.test.ts
const DRIVER_OWNER = "refuses the owner FIELD, even when its role says otherwise: 'you are its owner'";

const LEAVE_CLASS = `              className={\`absolute top-3 right-3 \${ICON_BTN} hover:text-red-500 dark:hover:text-red-400\`}
              title="Leave project"
`;
const REFUSAL_RETURN = `        toast.error(result.message);
        return;
      }
      queueMicrotask(() => {
`;

export const testFile = "src/";

export const mutations = [
  {
    id: "F1 Leave sits in the hover-revealed row, not Delete's corner [expect 1]",
    file: TILE,
    find: LEAVE_CLASS,
    replace: `              className={\`absolute bottom-3 left-3 \${ICON_BTN} hover:text-red-500 dark:hover:text-red-400 \${REVEAL}\`}
              title="Leave project"
`,
    expectFailing: only(MEMBER_SLOT),
  },
  {
    id: "F2a the gate drops `owner !== null`: a legacy null-owner project offers Leave [expect 1]",
    file: GATE,
    find: `mode === "cloud" && !!userUid && ownerUid !== null && ownerUid !== userUid;`,
    replace: `mode === "cloud" && !!userUid && ownerUid !== userUid;`,
    expectFailing: only(NULL_OWNER),
  },
  {
    id: "F2b the gate drops `mode === \"cloud\"`: local mode offers Leave [expect 1]",
    file: GATE,
    find: `mode === "cloud" && !!userUid && ownerUid !== null && ownerUid !== userUid;`,
    replace: `!!userUid && ownerUid !== null && ownerUid !== userUid;`,
    expectFailing: only(LOCAL),
  },
  {
    id: "F3 the gate drops `owner !== uid`: the owner is offered Leave [expect 2: this row, and WI-112's Delete-focus row, whose tile is the owner's]",
    file: GATE,
    find: `mode === "cloud" && !!userUid && ownerUid !== null && ownerUid !== userUid;`,
    replace: `mode === "cloud" && !!userUid && ownerUid !== null;`,
    expectFailing: only(OWNER),
  },
  {
    id: "F4 both icons in the corner: Delete is rendered beside Leave [expect 1]",
    file: TILE,
    find: `      ) : (
        <ConfirmDialog
`,
    replace: `      ) : null}
      {(
        <ConfirmDialog
`,
    expectFailing: only(MEMBER_SLOT),
  },
  {
    id: "F5 success no longer moves focus to the neighbour [expect 1]",
    file: PAGE,
    find: REFUSAL_RETURN,
    replace: `        toast.error(result.message);
        return;
      }
      void (() => {
`,
    expectFailing: only(SUCCESS),
  },
  {
    id: "F6 a refusal takes the success path's focus move [expect 1]",
    file: PAGE,
    find: REFUSAL_RETURN,
    replace: `        toast.error(result.message);
      }
      queueMicrotask(() => {
`,
    expectFailing: only(REFUSAL),
  },
  {
    id: "L1 the listener's access toast is shown during a Leave [expect 1]",
    file: SYNC,
    find: "            if (!isLeaving(projectId)) {\n",
    replace: "            if (isLeaving(projectId) || !isLeaving(projectId)) {\n",
    expectFailing: only(ORDER_1),
  },
  {
    id: "L2 a successful Leave no longer stops the project's listener [expect 1]",
    file: SYNC,
    find: `Nothing is written.
          unsubscribersRef.current.get(event.projectId)?.();
`,
    replace: `Nothing is written.
`,
    expectFailing: only(ORDER_2),
  },
  {
    id: "L3 the pending save is cancelled before the outcome is known, so a refusal cancels it too [expect 2]",
    file: FLOW,
    find: `    const outcome = await driver.leaveProject(project.id);
    if (!outcome.ok) return { ok: false, message: leaveRefusedMessage(project.name, outcome.reason) };
    driver.cancelPendingSave(project.id);
`,
    replace: `    driver.cancelPendingSave(project.id);
    const outcome = await driver.leaveProject(project.id);
    if (!outcome.ok) return { ok: false, message: leaveRefusedMessage(project.name, outcome.reason) };
`,
    expectFailing: only(REFUSED_CANCELS_NOTHING, REFUSAL),
  },
  {
    id: "L4 the transaction lets the owner leave [expect 1]",
    file: DRIVER,
    find: "        if (data.owner === uid) throw new LeaveRefusal(LEAVE_REASONS.owner);\n",
    replace: "",
    expectFailing: only(DRIVER_OWNER),
  },
  {
    id: "L5 a successful Leave no longer cancels the project's pending save (R4) [expect 1]",
    file: FLOW,
    find: "    driver.cancelPendingSave(project.id);\n",
    replace: "",
    expectFailing: only(R4),
  },
];
