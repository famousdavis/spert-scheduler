// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// v0.94.0 — falsification spec: Connect AI in the navigation row, the panel's new controls, and the panel's line that
// says the code was used. Each rule undone alone. The filter below runs every test file with "onnect" in its path.
//
//   node scripts/falsify.mjs scripts/falsify-spec-connect-ai-nav.mjs
const at = (path) => new URL(`../src/${path}`, import.meta.url).pathname;
const NAV = at("ui/components/AppNav.tsx");
const ITEM = at("ui/components/ConnectAI/ConnectAiNavItem.tsx");
const STORE = at("ui/hooks/use-connect-ai-nav.ts");
const PAGE = at("ui/pages/ProjectPage.tsx");
const PANEL = at("ui/components/ConnectAI/ConnectAiPanel.tsx");
const HOOK = at("ui/hooks/use-ai-connectivity.ts");
const LINE = at("ui/components/ConnectAI/code-used-line.ts");
const CONSTANTS = at("app/ai-connectivity-constants.ts");

const PLACE = /it is the right group's first item, immediately left of Settings/;
const UNAVAILABLE = /it is unavailable, says why, can still take focus, and does nothing when pressed/;
const LEAVING = /leaving a project's page makes it unavailable again/;
const DOTS = /it reads AI after a dot of its own colour/;
const NEVER = /is never the current page and never carries an aria-label/;
const SAME = /is one and the same button, still focused/;
const FOCUS_DONE = /> Done: Connect AI in the row/;
const FOCUS_DISCONNECT = /> a confirmed Disconnect: Connect AI in the row/;
const SETUP = /the setup line/;

const ITEM_LINE = "          <ConnectAiNavItem />\n";
const ITEMS_LINES = `          {APP_ITEMS.map((item) => (
            <NavItem key={item.path} path={item.path} label={item.label} activePath={activePath} />
          ))}
`;
const DISCONNECT_BUTTON = `              <button
                onClick={() => setConfirmingDisconnect(true)}
                disabled={disconnecting}
                className="px-3 py-1.5 text-sm rounded-md border border-gray-300 text-red-600 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-red-400 dark:hover:bg-gray-700"
              >
                {disconnecting ? "Disconnecting…" : "Disconnect"}
              </button>
`;
const FOCUS_CALL = "            focusConnectAiButton();\n";
const STATUS_OPEN = `              <div role="status" className="min-h-11 pt-1">\n`;
const SPACE = /the sentence's space, two lines and the gap above them/;
const SETUP_OPEN = `              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                First time with this AI?`;
const SETUP_CLOSE = `                  Connect AI setup page
                </NewTab>
              </p>
`;
const EMPTY_STATE = "setSessionState({ sessionActive: false, aiConnected: false, consentRead: false, sessionId: null, notice: null });";
const KEEP_FIELD = "setSessionState((prev) => ({ sessionActive: false, aiConnected: false, consentRead: false, sessionId: null, notice: null, codeUsed: prev.codeUsed }));";

export const testFile = "onnect";

export const mutations = [
  // -- the place ----------------------------------------------------------------------------------
  { id: "N1  Connect AI comes after Settings and About", file: NAV, find: ITEM_LINE + ITEMS_LINES, replace: ITEMS_LINES + ITEM_LINE, expectFailing: PLACE },
  { id: "N2  missing on one page (Settings)", file: NAV, find: ITEM_LINE, replace: `          {pathname !== "/settings" && <ConnectAiNavItem />}\n`, expectFailing: /at \/settings it is the right group's first item/ },
  { id: "N3  a second element beside it", file: NAV, find: ITEM_LINE, replace: `${ITEM_LINE}          <span hidden />\n`, expectFailing: PLACE },
  { id: "N4  shown in a build without cloud settings", file: ITEM, find: "  if (!isFirebaseAvailable) return null;\n", replace: "", expectFailing: /a build without cloud settings shows no Connect AI at all/ },
  { id: "N5  a class of its own beside sf-tab", file: ITEM, find: 'className="sf-tab"', replace: 'className="sf-tab text-blue-600"', expectFailing: PLACE },
  // -- unavailable --------------------------------------------------------------------------------
  { id: "N6  natively disabled, which Tab skips", file: ITEM, find: "aria-disabled={session ? undefined : true}", replace: "disabled={!session}", expectFailing: UNAVAILABLE },
  { id: "N7  unavailable without a reason", file: ITEM, find: "title={session ? connectTitle : NO_PROJECT}", replace: "title={connectTitle}", expectFailing: UNAVAILABLE },
  { id: "N8  not marked unavailable", file: ITEM, find: "      aria-disabled={session ? undefined : true}\n", replace: "", expectFailing: UNAVAILABLE },
  { id: "N9  the row keeps the session when its page goes", file: STORE, find: "  useLayoutEffect(() => () => useConnectAiNavStore.setState({ session: null }), []);\n", replace: "", expectFailing: LEAVING },
  { id: "N10 the row keeps the session when the project is missing", file: STORE, find: "session: projectOpen ? { sessionActive, aiConnected, press } : null", replace: "session: { sessionActive, aiConnected, press }", expectFailing: /the open project going away, on its own page/ },
  // -- the element and its states -----------------------------------------------------------------
  { id: "N11 another element when it becomes available", file: ITEM, find: '      type="button"\n', replace: '      key={session ? "on" : "off"}\n      type="button"\n', expectFailing: SAME },
  { id: "N12 another element when it goes live", file: ITEM, find: '      type="button"\n', replace: '      key={live ? "live" : "idle"}\n      type="button"\n', expectFailing: SAME },
  { id: "N13 the dot's colours are swapped", file: ITEM, find: "session.aiConnected ? DOT_ACTIVE : DOT_QUIET", replace: "session.aiConnected ? DOT_QUIET : DOT_ACTIVE", expectFailing: DOTS },
  { id: "N14 the quiet dot pulses too", file: ITEM, find: '"bg-[var(--sf-text-muted)]"', replace: '"bg-[var(--sf-text-muted)] animate-pulse"', expectFailing: /with the assistant quiet/ },
  { id: "N15 marked as the current page while live", file: ITEM, find: '      className="sf-tab"\n', replace: '      className="sf-tab"\n      aria-current={live ? "page" : undefined}\n', expectFailing: NEVER },
  { id: "N16 an aria-label that is not the visible words", file: ITEM, find: '      className="sf-tab"\n', replace: '      className="sf-tab"\n      aria-label="Connect an AI assistant"\n', expectFailing: NEVER },
  // -- the press ----------------------------------------------------------------------------------
  { id: "N17 the press does nothing", file: ITEM, find: "      onClick={() => session?.press()}\n", replace: "", expectFailing: /pressing Connect AI in the row/ },
  { id: "N18 without a stored consent the window is skipped", file: PAGE, find: "    } else {\n      setShowAiConsent(true);\n    }", replace: "    } else {\n      startSession(false).catch(console.error);\n    }", expectFailing: /with no stored consent it opens the consent window/ },
  { id: "N19 a stored consent is asked again", file: PAGE, find: "stored?.version === AI_CONSENT_VERSION && storedSessionId", replace: "stored?.version === -1 && storedSessionId", expectFailing: /with a stored consent and session it starts silently/ },
  { id: "N20 with a live session the panel does not open", file: PAGE, find: "    if (sessionState.sessionActive) {\n      setShowAiPanel(true);\n      return;", replace: "    if (sessionState.sessionActive) {\n      return;", expectFailing: /with a live session it opens the panel/ },
  // -- the panel ----------------------------------------------------------------------------------
  { id: "P1  Done also disconnects", file: PANEL, find: '                type="button"\n                onClick={onClose}\n', replace: '                type="button"\n                onClick={() => { void onDisconnect(); onClose(); }}\n', expectFailing: /Done closes the panel, and the AI session stays/ },
  { id: "P2  Disconnect is not left of Done", file: PANEL, find: `            <div className="flex items-center justify-between pt-2">\n${DISCONNECT_BUTTON}`, replace: `            <div className="flex flex-row-reverse items-center justify-between pt-2"><span />\n${DISCONNECT_BUTTON}`, expectFailing: /Disconnect and Done share the panel's last line/ },
  { id: "P3  Disconnect no longer asks", file: PANEL, find: "onClick={() => setConfirmingDisconnect(true)}", replace: "onClick={handleDisconnect}", expectFailing: /Disconnect asks first/ },
  { id: "P4  focus goes nowhere, however the panel closes", file: PANEL, find: FOCUS_CALL, replace: "", expectFailing: FOCUS_DONE },
  { id: "P5  focus goes nowhere after Disconnect alone", file: PANEL, find: FOCUS_CALL, replace: "            if (sessionId) focusConnectAiButton();\n", expectFailing: FOCUS_DISCONNECT },
  { id: "P6  focus goes nowhere after Done alone", file: PANEL, find: FOCUS_CALL, replace: "            if (!sessionId) focusConnectAiButton();\n", expectFailing: FOCUS_DONE },
  { id: "P7  the row takes focus after the project's page is left", file: STORE, find: "  if (useConnectAiNavStore.getState().session) navButton?.focus();", replace: "  navButton?.focus();", expectFailing: /once no project is open, focus is left where it is/ },
  { id: "P8  the whole setup sentence is the link", file: PANEL, find: SETUP_CLOSE, replace: SETUP_CLOSE.replace("Connect AI setup page", "First time with this AI? See the Connect AI setup page"), expectFailing: SETUP },
  { id: "P9  the setup line goes while the code loads", file: PANEL, find: SETUP_OPEN, replace: SETUP_OPEN.replace("<p ", "<p hidden={codeLoading} ").replace("First time with this AI?", "{!codeLoading && <>First time with this AI?</>}"), expectFailing: /the setup line is there while the code loads/ },
  { id: "P10 the setup line goes when the code fails", file: PANEL, find: SETUP_OPEN, replace: SETUP_OPEN.replace("First time with this AI?", "{!codeError && <>First time with this AI?</>}"), expectFailing: /the setup line is there after the code fails/ },
  { id: "P11 the setup link goes elsewhere", file: CONSTANTS, find: "https://spertsuite.com/help/connect-ai", replace: "https://spertsuite.com/help/scheduler", expectFailing: SETUP },
  // -- the code was used --------------------------------------------------------------------------
  { id: "U1  a use is never noticed", file: HOOK, find: "  if (mark === null || mark === seen.current) return false;", replace: "  if (mark !== seen.current || mark === seen.current) return false;", expectFailing: /says nothing until the code is used, and then says when/ },
  { id: "U2  every answer of the listener is a new use", file: HOOK, find: "  if (mark === null || mark === seen.current) return false;", replace: "  if (mark === null) return false;", expectFailing: /keeps that time while nothing new is used/ },
  { id: "U3  only the first pairing is noticed", file: HOOK, find: "  if (mark === null || mark === seen.current) return false;", replace: "  if (mark === null || seen.current !== null) return false;", expectFailing: /a second pairing replaces it with the new time/ },
  { id: "U4  a session carried on with says nothing of an earlier use", file: HOOK, find: "const codeUsed = claimMarkRef.current ? { at: null } : null;", replace: "const codeUsed = null;", expectFailing: /whose code was used before says so without a time/ },
  { id: "U5  an earlier use is given this moment's time", file: HOOK, find: "      claimMarkRef.current = sessionId === resolved.sessionId ? resolved.claimMark : null;\n      const codeUsed = claimMarkRef.current ?", replace: "      claimMarkRef.current = null;\n      const codeUsed = resolved.claimMark ?", expectFailing: /whose code was used before says so without a time/ },
  { id: "U6  a replaced session's use is said of the new one", file: HOOK, find: "claimMarkRef.current = sessionId === resolved.sessionId ? resolved.claimMark : null;", replace: "claimMarkRef.current = resolved.claimMark;", expectFailing: /says nothing of that one's code/ },
  { id: "U7  the first use only sets the baseline, so it has no time", file: HOOK, find: "  seen.current = mark;\n  return true;", replace: "  const first = seen.current === null;\n  seen.current = mark;\n  return !first;", expectFailing: /the first use shows its time even in the listener's first answer/ },
  { id: "U8  a reconnecting listener forgets what it knew", file: HOOK, find: "    sessionUnsubRef.current?.();\n    const { onNext, onError } = makeSessionHandlers(sessionId);", replace: "    sessionUnsubRef.current?.();\n    if (sessionRetryCountRef.current > 0) claimMarkRef.current = null;\n    const { onNext, onError } = makeSessionHandlers(sessionId);", expectFailing: /keeps the time it had: the same use is not said again/ },
  { id: "U9  a use missed while reconnecting is not said", file: HOOK, find: "      sessionRetryCountRef.current = 0;\n      const data", replace: "      const reconnected = sessionRetryCountRef.current > 0;\n      sessionRetryCountRef.current = 0;\n      const data", also: { find: "isNewCodeUse(claimMarkRef, data) ?", replace: "isNewCodeUse(claimMarkRef, data) && !reconnected ?" }, expectFailing: /shows a use it missed in between/ },
  { id: "U10 Disconnect leaves the line", file: HOOK, find: `    localStorage.removeItem(AI_CONSENT_KEY);\n    ${EMPTY_STATE}`, replace: `    localStorage.removeItem(AI_CONSENT_KEY);\n    ${KEEP_FIELD}`, expectFailing: /Disconnect takes the line away/ },
  { id: "U11 the document going away leaves the line", file: HOOK, find: `        localTeardown();\n        ${EMPTY_STATE}`, replace: `        localTeardown();\n        ${KEEP_FIELD}`, expectFailing: /the session's document going away takes it away too/ },
  { id: "U12 closing the panel takes the line away", file: HOOK, find: "(prev.notice ? { ...prev, notice: null } : prev)", replace: "({ ...prev, notice: null, codeUsed: null })", expectFailing: /closing the panel \(clearNotice\) does not take it away/ },
  { id: "U13 the mark is logged", file: HOOK, find: "  seen.current = mark;\n  return true;", replace: "  seen.current = mark;\n  console.info(mark);\n  return true;", expectFailing: /the mark itself is never written, stored, logged/ },
  { id: "U14 the panel shows no line", file: PANEL, find: "                {codeUsed && (", replace: "                {false && codeUsed && (", expectFailing: /the sentence sits directly under the status line/ },
  { id: "U15 the line only while the AI is connected", file: PANEL, find: "                {codeUsed && (", replace: "                {sessionState.aiConnected && codeUsed && (", expectFailing: /directly under the status line \(Waiting for AI…\)/ },
  { id: "U16 the status element comes with the sentence, so it is not announced", file: PANEL, find: STATUS_OPEN, replace: STATUS_OPEN.replace(`role="status"`, `role={codeUsed ? "status" : undefined}`), expectFailing: /the status element is there, empty, before any use/ },
  { id: "U17 the date is never added", file: LINE, find: "  if (formatDateISO(at) === today) return", replace: "  if (today) return", expectFailing: /once the day has turned: the date and the time/ },
  { id: "U18 the day does not turn while the panel is open", file: PANEL, find: "codeUsedSentence(codeUsed, today)", replace: `codeUsedSentence(codeUsed, codeUsed.at ? today && "2026-12-22" : today)`, expectFailing: /gains the date by itself when the day turns/ },
  { id: "U19 seconds in the time", file: LINE, find: `minute: "2-digit" }`, replace: `minute: "2-digit", second: "2-digit" }`, expectFailing: /gives no seconds and no year/ },
  { id: "U20 the sentence's space is not kept, so its coming moves the copy buttons", file: PANEL, find: STATUS_OPEN, replace: STATUS_OPEN.replace("min-h-11 ", ""), expectFailing: SPACE },
  { id: "U21 the space comes only with the sentence", file: PANEL, find: STATUS_OPEN, replace: STATUS_OPEN.replace(`className="min-h-11 pt-1"`, `className={codeUsed ? "min-h-11 pt-1" : ""}`), expectFailing: SPACE },
];
