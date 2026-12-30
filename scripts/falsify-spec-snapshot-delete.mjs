// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// Falsification spec: ending a Connect AI session asks for its snapshot's delete, does not wait for it, and calls the
// server at once, within the 10 s limit. Each rule undone alone. The filter runs every `ai-session-teardown` test file.
//
//   node scripts/falsify.mjs scripts/falsify-spec-snapshot-delete.mjs
const TEARDOWN = new URL("../src/app/ai-session-teardown.ts", import.meta.url).pathname;
const ASK = "    void askSnapshotDelete(sessionId);\n";
const CALL = "await withTimeout(callable({ sessionId }), TEARDOWN_TIMEOUT_MS);\n    return true;";
const DELETE = "if (db) await deleteDoc(";
const FAILED = "  } catch (err) {\n    console.error(\n      \"[AI] \" + cause";

const waited = (id, name) => ({ id, file: TEARDOWN, find: ASK, replace: "    await askSnapshotDelete(sessionId);\n", expectFailing: name });
const uncaught = (id, name) => ({
  id, file: TEARDOWN, find: ASK,
  replace: '    void deleteDoc(doc(db, AI_SESSIONS_COL, sessionId, "snapshot", "current"));\n', expectFailing: name,
});

export const testFile = "ai-session-teardown";

export const mutations = [
  waited("A1  the delete is waited for: a sign-out", /a sign-out > never answered/),
  waited("A2  the same, Connect AI starting in another project", /in another project > never answered/),
  waited("A3  the same, a later try", /a later try > never answered/),
  uncaught("A4  a refused delete is not handled", /a sign-out > refused/),
  uncaught("A5  a delete that throws at once stops the call", /a sign-out > throws at once/),
  { id: "A6  the delete is not asked for", file: TEARDOWN, find: ASK, replace: "", expectFailing: /a sign-out > never answered/ },
  { id: "A7  the delete is asked for after the call", file: TEARDOWN, find: ASK, replace: "", also: { find: `    ${CALL}`, replace: `    const called = callable({ sessionId });\n${ASK}    await withTimeout(called, TEARDOWN_TIMEOUT_MS);\n    return true;` }, expectFailing: /a sign-out > never answered/ },
  { id: "A8  the call is not bounded", file: TEARDOWN, find: CALL, replace: "await callable({ sessionId });\n    return true;", expectFailing: /at the 10 s limit, not before/ },
  { id: "A9  the call is not waited for", file: TEARDOWN, find: CALL, replace: "callable({ sessionId }).catch(() => {});\n    return true;", expectFailing: /parks a retry marker when the server call fails/ },
  { id: "A10 the delete's own refusal is not caught", file: TEARDOWN, find: `${DELETE}doc(db, AI_SESSIONS_COL, sessionId, "snapshot", "current"));\n  } catch {\n    // non-fatal`, replace: `${DELETE}doc(db, AI_SESSIONS_COL, sessionId, "snapshot", "current"));\n  } catch (e) {\n    throw e;`, expectFailing: /a sign-out > refused/ },
  { id: "A11 a failed call waits for the delete", file: TEARDOWN, find: ASK, replace: "    var asked = askSnapshotDelete(sessionId);\n", also: { find: FAILED, replace: `  } catch (err) {\n    await withTimeout(asked!, TEARDOWN_TIMEOUT_MS).catch(() => {});\n${FAILED.split("\n").slice(1).join("\n")}` }, expectFailing: /the server call fails: it is reported at once/ },
  { id: "A12 a failed call sets no marker", file: TEARDOWN, find: "  if (failed.length > 0) setPendingAiTeardown(failed[0]!.id);\n", replace: "", expectFailing: /the server call fails: it is reported at once/ },
];
