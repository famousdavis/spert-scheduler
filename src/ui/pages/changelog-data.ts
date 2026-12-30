// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

export interface ChangelogEntry {
  version: string;
  date: string;
  sections: {
    title: string;
    items: string[];
  }[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "0.94.5",
    date: "2026-12-30",
    sections: [
      {
        title: "Fixed",
        items: [
          "Signing out can finish sooner on a slow connection.",
        ],
      },
    ],
  },
  {
    version: "0.94.4",
    date: "2026-12-29",
    sections: [
      {
        title: "Fixed",
        items: [
          "A Connect AI session stays with the project it was started in. To use Connect AI in another project, press Connect AI there.",
        ],
      },
    ],
  },
  {
    version: "0.94.3",
    date: "2026-12-27",
    sections: [
      {
        title: "Internal",
        items: [
          "Internal only — nothing changes in how the app looks or works.",
          "React and React DOM are updated from 19.3.0 to 19.3.1, React Router from 7.18.4 to 7.18.5, and zod, which checks the data the app reads, from 4.6.6 to 4.6.7.",
          "es-toolkit, a library the charts use, goes from 1.49.0 to 1.53.1, two days short of its 60 days. It was published 2026-10-30 at 15:12 UTC and clears the 60-day window 2026-12-29 at 15:12 UTC. The owner approved taking it at 58 days as a convenience exception, not a security one: it clears one advisory, about code that isn't in the built app. Every other version that moved has cleared the window.",
          "The tools that test and check Scheduler are updated; none of them ships in the app. Vitest and its coverage tool go from 4.1.6 to 4.1.12, `@testing-library/jest-dom` from 6.10.0 to 7.0.1, and `@types/node` from 24.19.1 to 24.19.2. `@types/papaparse` is now pinned exactly to the 5.5.2 already installed; its range admitted a version still inside the window.",
          "Five packages that other packages bring in are updated: protobufjs to 7.6.6, fast-uri to 3.1.9, undici to 7.30.1, qs to 6.17.1 and set-cookie-parser to 2.7.3. The setting that held set-cookie-parser at 2.7.2 is removed. The one that held qs is replaced: typed-rest-client, which Stryker uses, is now held at 2.3.0, because that release accepts a repaired qs and 2.3.1 does not.",
          "The dependency audit now lists 21 distinct advisories, down from 50, and none is added. In packages the app itself installs, it lists 13, down from 18.",
        ],
      },
    ],
  },
  {
    version: "0.94.2",
    date: "2026-12-26",
    sections: [
      {
        title: "Changed",
        items: [
          "If a Scheduler tab has been open since before this release, reload it.",
          "When you sign in, Scheduler asks you to accept the new Terms of Service and Privacy Policy, effective December 31, 2026. If you're already signed in and haven't accepted them, it signs you out the next time you open it, so that you can accept them when you sign in again.",
          "The Connect AI window now says that by pressing Connect, you agree to the Terms of Service. It asks for your consent once more.",
          "If signing out can't end a Connect AI session, the message now gives both limits: seven days after the session was last used, and 30 days after you connected at the latest.",
        ],
      },
    ],
  },
  {
    version: "0.94.1",
    date: "2026-12-22",
    sections: [
      {
        title: "Changed",
        items: [
          "With no project open, Connect AI in the navigation row no longer changes color or shows a hand when you point at it.",
        ],
      },
      {
        title: "Fixed",
        items: [
          'Screen readers now read each guide\'s link on the About page clearly, such as "Open PDF (Quick Reference Guide, opens in a new tab)". Before, it had a stray space and a colon in the middle.',
          "On the About page, a link's arrow (↗) no longer drops onto a line by itself.",
        ],
      },
    ],
  },
  {
    version: "0.94.0",
    date: "2026-12-22",
    sections: [
      {
        title: "Added",
        items: [
          "The Connect AI panel now tells you when an AI assistant has used your code.",
          "The Connect AI panel now links to the Connect AI setup page, for the first time you use an AI assistant.",
          "The Connect AI panel has a Done button. It closes the panel, and your AI session goes on.",
        ],
      },
      {
        title: "Changed",
        items: [
          'Connect AI is now in the navigation row, to the left of Settings, on every page. Open a project to use it. During a session it says "AI", with a dot beside it.',
          'The copy buttons in the Connect AI panel now say "Copy code" and "Copy prompt for your AI".',
        ],
      },
    ],
  },
  {
    version: "0.93.5",
    date: "2026-12-22",
    sections: [
      {
        title: "Changed",
        items: [
          "Signing out now ends Connect AI in every tab of the browser.",
          "Disconnect ends Connect AI in the tab where you click it. Connect AI in your other tabs goes on.",
          "If Connect AI cannot be ended straight away, for example while you are offline, Scheduler tries again the next time it opens or is back online.",
        ],
      },
    ],
  },
  {
    version: "0.93.4",
    date: "2026-12-22",
    sections: [
      {
        title: "Internal",
        items: [
          "The reference-only copy of the Firestore rules is back in step with the canonical one. This project keeps a copy of the suite-wide Firestore security rules. It is never deployed — the canonical file lives in the landing-page project and is released from there — but tests in this project read it from disk, which is why it has to stay in step.",
          "What moved is the rule for a Connect AI session. A session must name its app, which must be one of the apps the rule lists. The app version it carries must be text of at most 64 characters, the open project's id must be empty or text of at most 1,500 characters, and its two activity times must be real timestamps. Landing-page 2.17.1 made this change, and it is already live.",
          "Two code comments about Connect AI sessions were brought up to date.",
          "The copy's deliberate differences from the canonical file are untouched: its own preamble and three comments.",
          "Nothing in this app behaves differently. No Scheduler screen, calculation or stored value is touched.",
        ],
      },
    ],
  },
  {
    version: "0.93.3",
    date: "2026-12-22",
    sections: [
      {
        title: "Changed",
        items: [
          "Connect AI needs a new code once. The first time you use Connect AI after this update, SPERT® Scheduler starts a new session, so give your AI assistant the new code. After that, it reconnects as before.",
        ],
      },
    ],
  },
  {
    version: "0.93.2",
    date: "2026-12-22",
    sections: [
      {
        title: "Internal",
        items: [
          "The reference-only copy of the Firestore rules is back in step with the canonical one. This project keeps a copy of the suite-wide Firestore security rules. It is never deployed — the canonical file lives in the landing-page project and is released from there — but tests in this project read it from disk, which is why it has to stay in step.",
          "What moved is the rule for the project snapshot Connect AI's Read Mode sends. A snapshot write must match what the apps send: it goes to the session's one current snapshot, the session must exist with Read Mode on, only the fields the apps use are accepted, and it must expire within 8 days. Landing-page 2.16.5 made this change, and it is already live.",
          "The copy's deliberate differences from the canonical file are untouched: its own preamble and three comments.",
          "Nothing in this app behaves differently. No Scheduler screen, calculation or stored value is touched.",
        ],
      },
    ],
  },
  {
    version: "0.93.1",
    date: "2026-12-12",
    sections: [
      {
        title: "Fixed",
        items: [
          "Fixed: if your project list was read again from your account (after an invitation was accepted, or after you moved projects into your account) within a moment of a change, the page showed the project without that change, and your next change to that project removed it from your account. Your change is now kept. A project created in that same moment no longer disappears with a message that you no longer have access.",
        ],
      },
    ],
  },
  {
    version: "0.93.0",
    date: "2026-12-12",
    sections: [
      {
        title: "Changed",
        items: [
          "Signing in now shows the projects in your account, and signing out shows the projects saved in this browser. There is no separate storage choice.",
          "The account chip opens one small Account dialog. The choice between local and cloud storage has left Settings.",
          "Projects you saved in this browser while signed in with local storage are shown to you again when you sign in, and you can move them into your account.",
          "Moving projects into your account creates new projects there, and only the ones you tick.",
          "Project changes that haven't reached your account when you sign out can be kept in this browser and moved later.",
          "If your account can't be reached, Scheduler says so and keeps trying.",
          "Your project order now follows your account.",
          "While you're signed in, simulation results last until you reload or sign out.",
          "Simulation results saved in this browser for a signed-in account have been removed to free space; estimates are unchanged.",
          "If a Scheduler tab has been open since before this release, reload it.",
        ],
      },
    ],
  },
  {
    version: "0.92.3",
    date: "2026-12-11",
    sections: [
      {
        title: "Fixed",
        items: [
          "Fixed: when this browser already had cloud storage chosen, signing in, signing out, or choosing Discard on the switch back to local storage deleted the projects you had made here while signed in with local storage. They are now kept in this browser. For now they do not appear on the Projects page. A later release will show them again.",
        ],
      },
    ],
  },
  {
    version: "0.92.2",
    date: "2026-12-06",
    sections: [
      {
        title: "Fixed",
        items: [
          "Signing out with local storage chosen no longer deletes the projects you saved while signed in. While you are signed in, Scheduler keeps your work in this browser under your account, in either storage mode. With local storage chosen, signing out deleted it, and the confirmation said your projects were safe in cloud storage, when they were only in this browser. Now they stay in this browser, hidden from anyone else who uses it, and come back the next time you sign in here with the same account, and the confirmation says so. With cloud storage chosen, signing out still removes this browser's copy of your cloud projects, as before. A session that ends on its own says the same.",
          "Switching from local storage to Cloud now uploads the projects you saved while signed in. Until now the switch uploaded only the projects this browser keeps for use without signing in, and then removed the ones you had saved while signed in. Now those are uploaded too, each once. A copy of a project someone else shared with you is never uploaded as yours.",
        ],
      },
    ],
  },
  {
    version: "0.92.1",
    date: "2026-12-05",
    sections: [
      {
        title: "Changed",
        items: [
          "Leave is now on the project's tile, where Delete is for its owner. In cloud storage, a project someone shared with you now shows Leave, a door with an arrow going out, in the top-right corner of its tile on the Projects page, where its owner sees Delete. Until now that tile offered you Delete, which took the project off your screen before cloud storage refused it. Leave asks first, in the same words as Leave in the project's Sharing section, and then says “You left “‹name›”.”. Focus moves to the next tile, as after a Delete. The owner, local storage, and a project saved before 0.42.0 with no owner on record keep Delete.",
          "The tile's corner icon, Leave or Delete, now turns red when it has keyboard focus, as it does under the mouse, as in the other SPERT® Suite apps.",
          "Leave in the project's Sharing section now ends with the same “You left” notice, and its button reads “Leave project”, as in the other SPERT® Suite apps.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "A Leave that is refused now says why, and nothing is removed. It reads “You couldn’t leave “‹name›”: ‹reason›. Nothing was changed.”, with one of the reasons every SPERT® Suite app uses: you are no longer a member of it, you are its owner, the server refused it, the server could not be reached, or something went wrong. Before, a refusal could show the cloud service's own error text, and when cloud storage was not available a Leave took the project off the list as if it had worked.",
          "After you leave a project, Scheduler no longer also says “A project was removed because you no longer have access.”",
        ],
      },
      {
        title: "Internal",
        items: [
          "Leave now writes in a transaction, as the other six apps do: it reads the project first, refuses a caller who is not a member or who is its owner, and then removes only the caller's own entry, the same one-field change the cloud storage rules allow. After a successful Leave, any change to that project still waiting to be saved is dropped, and the project's live updates are stopped. Tests pin the tile's corner for a member, the owner, local storage and a project with no owner on record; the Leave drawing; the flow and its focus from both places; every refusal reason; and the access message in both orders.",
        ],
      },
    ],
  },
  {
    version: "0.92.0",
    date: "2026-12-05",
    sections: [
      {
        title: "Added",
        items: [
          "Scheduler now counts page visits with Vercel Web Analytics, as Privacy Policy 1.5 §2.8 describes. A page's address is sent without its query string or any project identifier: a project's page is counted as /project/[id], and an invitation link as the page it opens. No cookies are set, and the totals are not linked to your account or your projects.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The address is cleaned before it leaves the browser, and a new test sends every address the app uses that can carry an identifier (a project's page, an invitation link, the Calendar's project link) through that step and checks what comes out. An address the app does not recognise is counted with its unknown parts replaced by [id]. Nothing is counted while the app runs in development.",
        ],
      },
    ],
  },
  {
    version: "0.91.5",
    date: "2026-12-05",
    sections: [
      {
        title: "Changed",
        items: [
          "The Leave confirmation now says that a project's owner can add you back without asking you. When you leave a project someone shared with you, the confirmation used to end “The owner can invite you again later.” That described an invitation, but an owner can add someone who already uses the SPERT® Suite directly, without asking them. The confirmation now names the project, and ends “Its owner can add you back at any time, without asking you.”, the same words as the Leave button in the other SPERT® Suite apps. Leaving works as before.",
        ],
      },
      {
        title: "Internal",
        items: [
          "This repository's copy of the cloud storage access rules now matches the rules live since 2026-12-05 (landing v2.15.14). The copy is a test fixture: two tests read it, and the app does not, so nothing Scheduler does changes. The live rules say that a new project can name only its creator; that from an app a project's member list can only shrink and its owner never changes; and that in six more SPERT® Suite apps a member who is not the owner can remove themselves. Scheduler already allowed that last one, and none of its own updates adds a member or changes an owner.",
          "Two tests now pin the new member-list rule in Scheduler's own projects: the rule an owner's change passes through refuses one that adds a member, and one that changes the owner. Four statements in that test's comments that were not true are corrected. A new test pins the Leave confirmation's sentence.",
        ],
      },
    ],
  },
  {
    version: "0.91.4",
    date: "2026-12-04",
    sections: [
      {
        title: "Fixed",
        items: [
          "A project saved by an older version is now stored in the current format the first time your projects load. When Scheduler loads a project from cloud storage that was saved in an older format, it upgrades the project and saves the upgrade. Until now cloud storage refused that save every time, because it named two internal fields cloud storage does not accept, and the refusal was only logged (0.78.0). So an old project was stored in the current format only when a change to it was next saved, and every time your projects loaded, Scheduler asked cloud storage again for a save it refuses.",
          "The save now leaves those two fields out. The first time an owner or an editor of such a project loads their projects, Scheduler saves it once in the current format; once that save is stored, it is not tried again. The save holds the same project you see on screen; nothing in it changes. A viewer's load does not try the save, since cloud storage would refuse it, and the project still opens as before.",
          "As with any change saved since 0.81.0, a tab still running an older version stops showing such a project once it is saved; reload that tab and the project is back.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The tests that pinned the refused save now pin it being let through for an owner or an editor, naming neither internal field, and not being tried for anyone else. A save that is still refused for some other reason is only logged, never reported, as 0.78.0 decided.",
        ],
      },
    ],
  },
  {
    version: "0.91.3",
    date: "2026-12-03",
    sections: [
      {
        title: "Internal",
        items: [
          "Internal only — no functional, data, or interface changes. The app behaves identically to 0.91.2.",
          "The tools that check, test and build Scheduler are updated; none of them ships in the app. ESLint goes from 10.4.0 to 10.12.0, typescript-eslint from 8.59.4 to 8.71.1, eslint-plugin-react-refresh from 0.5.2 to 0.5.7, globals from 17.6.0 to 17.13.0, fast-check from 4.8.0 to 4.10.2, `@testing-library/react` from 16.3.2 to 16.3.3, `@testing-library/jest-dom` from 6.9.1 to 6.10.0, `@types/node` from 24.12.2 to 24.19.1, and Vite from 7.3.6 to 7.3.7. Each is now pinned exactly; three were ranges, which an install could have moved to a release still inside the 60-day window.",
          "recharts and `@types/react` are now pinned exactly to the versions already installed, 3.10.1 and 19.3.0. They were `^3.10.1` and `^19.3.0`, which admitted 3.11.3 and 19.3.3, both still inside the window. Neither moves.",
          "source-map-js, which the style and test tools use, moves from 1.2.1 to 1.2.2.",
          "The dependency audit now lists 39 distinct advisories, down from 45: Vite's five and source-map-js's one are cleared, and none is added. All six were in development tools; the 11 in packages the app itself installs are unchanged, and none of those 11 reaches the built app.",
          "Two of these arrived shortly before their 60 days, by the owner's decision on 2026-12-03, as in two other SPERT® Suite apps the same night. Vite 7.3.7 was published 2026-10-06 at 05:11:19 UTC and clears the window 2026-12-05 at 05:11 UTC. typescript-eslint 8.71.1 and its ten `@typescript-eslint` packages were published 2026-10-05 between 17:08:04 and 17:09:59 UTC and clear it 2026-12-04 at 17:10 UTC. Both are development tools only. Every other version that moved was published on or before 2026-10-05.",
          "ESLint's result cache moved across major versions with it (file-entry-cache 8 to 11, flat-cache 4 to 6, keyv 4 to 5), bringing nine small packages of its own and dropping json-buffer. This is deliberate: it is what ESLint 10.12.0 asks for.",
          "eslint-plugin-sonarjs stays at 4.0.3. Every release since then adds rules to its recommended set, which this project uses, and on 4.2.2 they report 134 new findings, 131 of them in test files and the other 3 on regular expressions. Whether to adopt those rules is a decision of its own. Lint still reports exactly the three accepted findings.",
        ],
      },
    ],
  },
  {
    version: "0.91.2",
    date: "2026-12-03",
    sections: [
      {
        title: "Internal",
        items: [
          "Internal only — no functional, data, or interface changes. The app behaves identically to 0.91.1.",
          "The reference-only copy of the Firestore rules is back in step with the canonical one. This project keeps a copy of the suite-wide Firestore security rules. It is never deployed — the canonical file lives in the landing-page project and is released from there — but two tests read it from disk, which is why it has to stay in step. It is a test fixture, so this release changes nothing a user sees or does.",
          "Three landing-page rules releases reach the copy. Landing-page 2.15.11 (AI-4) ends a Connect AI session 30 days after it starts and keeps its expiry no more than 8 days ahead. Landing-page 2.15.12 (SH-2) refuses any listing of the eight apps' profile collections. Landing-page 2.15.13 (A-03) lets a signed-in person write their profile only when its email is the one their sign-in carries. All three are already live: production enforces the landing-page file, not this copy.",
          "The copy now carries the canonical file's rule body, comments included, with two deliberate exceptions kept: the comment that sets out the three emulator checks behind the note on writing a missing field as `null`, and 0.91.1's correction to the invitations comment (Firebase reports every Microsoft identity unverified, so the verified-email check is not irrelevant today). The copy's own preamble is unchanged. The comment block that sat in a different place now follows the canonical order.",
        ],
      },
    ],
  },
  {
    version: "0.91.1",
    date: "2026-12-03",
    sections: [
      {
        title: "Fixed",
        items: [
          "People who sign in with a Microsoft work or school account can now accept an invitation to a project. Until now Scheduler never asked to accept it for them, because Microsoft accounts are never reported as having a verified email address; the invitation stayed pending and the project did not appear.",
          "After you sign in from an invitation link, the invitation notice now always says what happened: \"Verifying invitation…\" while it is being accepted (it said \"Signing you in…\"), then that you now have access, or that the invitation was accepted in another SPERT® app (it used to say you had access, naming another app's project), or that no pending invitation was found for your address, or why it could not be accepted. If there is no answer within 30 seconds it says so, instead of disappearing.",
          "An invitation refused because the sign-in's email address is not verified no longer brings a message saying that personal Microsoft accounts are not supported; the invitation notice explains what happened instead.",
        ],
      },
      {
        title: "Internal",
        items: [
          "WI-3 (SPERT® Suite invitation claims, app 5 of 6, after MyScrumBudget v0.38.1, Forecaster, Story Map, AHP, GanttApp and CFD): the `emailVerified` guard is deleted from the claim, and only the guard. The claim moves to `src/ui/providers/claim-pending-invitations.ts`: rows still go out as `spert:models-changed` `{ claimed }`, unchanged and unfiltered; no rows or a refusal goes out as `spert:invite-claim-settled` (declared in `invitation-types.ts`), exactly once, settled with `.then(onAnswer, onRejection)`; only `functions/failed-precondition` is logged at debug; nothing before the call can throw out of it (R11). The personal-account toast is removed (W7).",
          "`useInvitationLanding` has six states (idle, pre_auth, claiming, claimed, claimed_elsewhere, failed). It files rows on the callable's app id `spertscheduler`, never `spert-scheduler` or `scheduler`; a nameless row for this app shows as \"Untitled\" (R9). Both events stay gated on the invite key (R1). The sign-in edges, pre_auth to claiming and claiming to idle on a sign-out (R2), are applied during render, so lint stays at 3. The 30-second timer runs from claiming and now ends in failed. The banner's words and app names are in `src/ui/helpers/claim-wording.ts`; `mapInvitationError` is untouched (W6).",
          "`InvitationBanner` is one notice whose frame variant follows the state, its root the polite live region throughout (R8); pre_auth with a signed-in user shows as claiming (R10). A reload of an invitation tab still does not bring the notice back, as since v0.42.2, though the key survives it (R19, recorded as it is). The `firestore.rules` mirror's comment that the invitation read's `email_verified` gate was \"irrelevant today\" is corrected (comment only).",
          "Tests: 364 files and 5,937 tests before, 368 and 6,006 after. New: `claim-pending-invitations.test.ts`, `claim-wording.test.ts`, `InvitationBanner.test.tsx`, and `integration/invitation-claim-wiring.test.tsx` (the real AuthProvider, claim, hook and banner: a startup null, then an unverified Microsoft sign-in, reaches claimed). The hook test's rows and two `ProjectsPage` suites' claim answers now copy the real row shape; eight fixtures' comments no longer say an unverified email skips the claim.",
        ],
      },
    ],
  },
  {
    version: "0.91.0",
    date: "2026-11-29",
    sections: [
      {
        title: "Changed",
        items: [
          "Starting Connect AI in a different project now ends the earlier project's Connect AI session and deletes its copy of that project from the relay, unless that session is still open in another tab. The Connect AI panel says which project the earlier session was for.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Owner's decision D2, 2026-11-29 (Approval Kit v2.3.0 review): when `startSession` finds a stored session opened for another project, it ends it through `endEarlierAiSession` (`ai-session-teardown.ts`; best effort, like Disconnect) unless a tab holds its Web Lock. A live session holds a shared lock until its local teardown (`ai-session-lock.ts`, ported from SPERT Story Map's B15 R-3); without Web Locks, a heartbeat under 90 s counts as in use. The panel's line is `earlierSessionNotice`, Story Map's B15 R-4 sentences word for word. This makes the AI Privacy Notice's §2.2 (\"switching projects replaces the shared snapshot rather than adding to it\") true for Scheduler.",
          "Tests: 361 files and 5,912 tests before, 364 and 5,937 after: three new files (`use-ai-connectivity.earlier-session`, `ai-connectivity-utils.earlier-session`, `ai-session-lock`) and two new cases in `ConnectAiPanel`. The hook's cases were falsified by five mutations: never end, end the wrong one, no check, no lock held, lock never released.",
        ],
      },
    ],
  },
  {
    version: "0.90.0",
    date: "2026-11-27",
    sections: [
      {
        title: "Changed",
        items: [
          "The About page now has the same sections, in the same order, as every SPERT® app's: what Scheduler is, how it works, Beta-PERT and Parkinson's Law, Connect AI, the guides, your data and storage, and the version and license. It lists all five Help Center guides (it showed three), each with an Open PDF link.",
          "About no longer says that your data never leaves your device: it now says that Connect AI sends your project through the SPERT® Suite relay while an assistant is connected, and how cloud storage keeps it.",
          "Screen readers now hear each message at the bottom right of the screen once, as it appears.",
          "Pressing Load Sample twice quickly now adds one sample (it added two, with the same name) and shows one message.",
          "While you rename a project, its name stays at the page's left edge, and the box is as wide as the heading, so a name that fits there shows in full (it moved 9 pixels to the right, and a name longer than about 20 characters showed only its end).",
          "The © year in the footer and on the About page is the current year.",
        ],
      },
      {
        title: "Internal",
        items: [
          "FRAME26 pass 3 (spert-suite-docs contract `be37884`, frame-check `be37884`). `src/styles/spert-frame.css` is re-vendored at version 4 (md5 `7f8e40a3…`), whose only change is the About page's `.sf-about` classes; `frame-stylesheet.test.ts` moves its pin and version with it.",
          "`AboutPage.tsx` is rebuilt on the frame's `.sf-about` (contract §3 About page, §7 About): seven sections and no utility classes, its five guides copied from the Help Center's `help.ts`. `copyrightYear()` (`copyright-year.ts`) is the one source of the © year for the footer and About.",
          "The toast container (`ToastContainer.tsx`) is always rendered, `role=\"status\"` with `aria-atomic=\"false\"`; a toast (`Toast.tsx`) has no role or `aria-live` of its own, and its icon is `aria-hidden`. `handleLoadSample` ignores every press from the first until the page leaves, and releases the guard only when no sample was added. The rename input in a project's heading gains `-ml-[9px] w-full`.",
          "`falsify-spec-calendar-rows.mjs`: H3's needle is unchanged; the test it names (`Layout.title.test.tsx`) is rewritten for the new page, and `H_ABOUT` follows its title.",
          "Checked with frame-check against a local production build: 0 deviations on Projects, Projects on a first visit, a project's page and, for the first time, About, every size and theme, classic scrollbars included; fifteen further screens read 0. Tests: 360 files and 5,901 tests before, 361 and 5,912 after: one new file (`ToastContainer.live-region`) and new cases in `AboutPage`, `ProjectsPage.load-sample` and `ProjectPage.frame`, each falsified once.",
        ],
      },
    ],
  },
  {
    version: "0.89.0",
    date: "2026-11-26",
    sections: [
      {
        title: "Changed",
        items: [
          "An empty Projects page now welcomes you. On a first visit, or once every project is deleted, a panel says \"Welcome to SPERT® Scheduler\", in a dashed box across the page, with two lines about the app, Create New Project and Load Sample Project, and a note on what the sample holds. It is the same panel as in the other SPERT® apps. It used to say \"No projects yet.\"",
          "Load Sample names each sample \"Sample: Cloud ERP Solution\". Load it again and the copy is \"Sample: Cloud ERP Solution (2)\", then (3), and so on (it was \"Cloud ERP Solution (Sample)\", then \"(Copy)\"). The sample still opens on its project page at once. Screen readers now hear \"Added “Sample: Cloud ERP Solution” to your projects and opened it.\", and the message on screen reads \"Run the simulation to see the buffer.\" Samples you already have keep their names.",
          "When every project is archived, the Projects page says so: \"All projects are archived. Select \"Show archived (N)\" to see them.\" It used to say \"No matching projects. Try a different search term.\", which is the line a search with no match still shows.",
          "A project's name now lines up with every other page heading, at the page's left edge (it sat 4 pixels to the right).",
          "If the app itself fails, it now shows one plain page, \"Something went wrong\" and \"SPERT® Scheduler could not display this page. Reload to try again.\", with a Reload button, in your light or dark theme. A failure inside a page used to show a technical error page with no way back but the browser's own reload; one elsewhere showed a grey page in light mode only.",
          "The \"This project couldn't be displayed\" heading is easier to read in dark mode.",
        ],
      },
      {
        title: "Internal",
        items: [
          "FRAME26 clean-up (spert-suite-docs contract `759c4513`, frame-check `d0fc3ed`). `src/styles/spert-frame.css` is re-vendored at version 3 (md5 `b00d0759…`), whose only change is the Welcome panel's `.sf-empty` classes; `frame-stylesheet.test.ts` moves its pin with it.",
          "Load Sample: `sampleProjectName` (`sample-project-meta.ts`) names a sample against every project, archived ones included, the lowest free number winning; `SAMPLE_PROJECT_NAME` is \"Sample: Cloud ERP Solution\". The sentence is announced in one always-mounted polite line in `Layout` (`use-announcer.ts`), so it outlives the move to the project page. The words are in `sample-words.ts`.",
          "The crash screen is `CrashScreen.tsx`, outside the frame on the page's own ground and text colours, re-applying the stored theme: `ErrorBoundary`'s default fallback (around the providers, in `main.tsx`) and the router's root `errorElement`, which until now fell back to React Router's own page.",
          "`falsify-spec-calendar-rows.mjs` runs whole again: seven straws re-keyed to the code since v0.88.0 (R4a–R4c, R11, H1–H3) and four test titles updated. Tests that quoted \"No projects yet.\" in their titles now name the Welcome panel, with their falsify specs' copies of those titles updated alongside.",
          "Checked with frame-check against a local production build: 0 deviations on Projects, Projects on a first visit (40 on production at 0.88.0) and a project's page, every size and theme, classic scrollbars included; fourteen further screens read 0. Tests: 355 files and 5,870 tests before, 360 and 5,901 after: five new files (`sample-project-meta`, `use-project-store.load-sample`, `ProjectsPage.load-sample`, `ProjectsPage.welcome`, `CrashScreen`) and new cases in `Layout.frame` and `ProjectPage.frame`, each falsified once.",
        ],
      },
    ],
  },
  {
    version: "0.88.0",
    date: "2026-11-23",
    sections: [
      {
        title: "Changed",
        items: [
          "Scheduler now uses the SPERT® Suite's shared page layout, the same as AHP, Forecaster and GanttApp. At the top is a row with the icon, SPERT® Scheduler and a short description of the app, with the theme button and your account on the right. Under it is a row of page links.",
          "The page links are arranged the same way in every SPERT® app: Projects and Calendar on the left, and Settings, About and Help Center on the right. Help Center has moved after About, and it now shows at every window width (until now it was hidden in narrower windows). The page you are on is underlined, instead of shaded.",
          "On a project's page, the row of page links stays at the top of the window as you scroll down; the row above it scrolls away. On every other page nothing stays fixed at the top. Undo and Redo stay on the project's title row, as before, along with their keyboard shortcuts.",
          "Notices, such as the terms notice and the reminder that your data is stored only in this browser, now appear in one place under the page links, across the full width. Their wording is unchanged. An invitation to a shared project now runs the full width too.",
          "The page background is white in light mode (it was a very light grey). Dark mode keeps its background. On wide screens, pages can now use up to 1,536 pixels of width instead of 1,216; on the Projects page that fits four project cards across.",
          "The SPERT® Scheduler title is the same size at every window width, in the same orange gradient.",
          "Projects: the four toolbar buttons are a little taller, and the search box sits just below the Projects heading. A project's page: its name and its actions (Connect AI, Calendar, Print, Undo and Redo) share one row, and a name too long for that row is cut short with \"…\", the full name showing when you point at it.",
          "Settings now uses a narrower column, at most 896 pixels wide. About and the Changelog keep their width but now line up with the left edge of the page instead of sitting in the middle, and their \"Back to Projects\" link now sits just below the page's heading.",
          "An address that does not exist in the app now shows \"Page not found\", with a link back to Projects, inside the app, instead of a technical error page.",
          "Pressing Tab on any page now first offers \"Skip to main content\".",
          "The footer is shorter and runs across the full width; its links and wording are unchanged.",
        ],
      },
      {
        title: "Internal",
        items: [
          "FRAME26 stage 4 (spert-suite-docs contract `4113e0c0`, frame-check `be35e25`). `src/styles/spert-frame.css` is the suite's stylesheet, vendored byte for byte (md5 `69146fd7…`, version \"2\"), imported once in `styles.css`, unlayered, and pinned by `src/integration/frame-stylesheet.test.ts`; never edit it here. The shell is `Layout.tsx` (the `.sf-app` root, the skip link, the notices slot, `main`) with four new components: `AppHeader.tsx` (the brand row), `AppNav.tsx` (the navigation row, sticky on a project's page only: exception X3), `AppFooter.tsx` and `HeadingRow.tsx` (every page's `h1` row). Every frame element carries the contract's `data-sf` hook. `active-nav.ts` gains `navSticks` and `bodyCapped` (X4: Settings, About, the changelog). A catch-all route renders the new `NotFoundPage.tsx` inside the frame.",
          "HDR26 moved onto the frame: the two ramps are `--app-grad-light` and `--app-grad-dark` in `styles.css` (ends unchanged), drawn by the frame's `.sf-grad`; `TITLE_GRADIENT` is gone. On the frame's ground (`#ffffff` / `#101828`) the weakest points are 4.56 and 5.49, against a bar of 3, since the title is now 24 px bold at every width. `Layout.title-gradient.test.ts` was re-pinned to that ground and bar on purpose and falsified once.",
          "The account chip is the frame's `.sf-chip`; the three `.auth-signin-accent` rules in `styles.css` (v0.66.2, v0.87.4) are gone, and \"Sign in\" reads 5.25 / 6.73 at rest and 5.02 / 5.56 on hover. The signed-in avatar is 22 px. The four banners are the frame's `.sf-notice` variants, in a `no-print` slot outside `main`. `APP_TAGLINE` is new; the unused `APP_DESCRIPTION` is removed.",
          "Checked with frame-check against a local production build: 0 deviations on Projects, Projects on a first visit and a project's page, at 1,280, 1,440 and 1,920 pixels, light and dark, with increased contrast and at 125 % and 150 % zoom, falsification 25 of 25 (production at 0.87.4: 371, 357 and 287). Eleven further screens read 0 (Calendar three ways, Settings, About, the changelog, the 404, a missing project, every project archived, and Projects with its notices showing, with and without projects).",
          "Tests: 347 files and 5,788 tests before, 355 and 5,870 after. Nine new files, one of which (`AuthButton.frame`) replaces `AuthButton.contrast`: `frame-stylesheet`, `AppNav.frame`, `Layout.frame`, `AuthButton.frame`, `ThemeToggleButton.frame`, `notices.frame`, `ProjectsPage.frame`, `ProjectPage.frame` and `NotFoundPage`; and two decision tables added to `active-nav.test.ts`. Each was falsified once. Five existing files changed shell markup only, and `Layout.title-gradient.test.ts` was re-pinned.",
        ],
      },
    ],
  },
  {
    version: "0.87.4",
    date: "2026-11-23",
    sections: [
      {
        title: "Fixed",
        items: [
          "Inside a project, the Projects tab in the header now stays highlighted. Until now no tab was highlighted on a project's page, so the header did not show where you were. The same was true of an address typed in other capitals, such as /Projects, which opens the Projects page.",
          "Screen readers are now told which header tab is the current page. The highlighted tab is announced as the current page, and only that tab. The Changelog page, which no header tab leads to, marks none.",
          "\"Sign in\" in the header stays readable when you point at it in light mode. The chip turns a very light grey on hover, and the blue text measured 4.36:1 against it, under the 4.5:1 that small text needs. On hover it now turns a slightly deeper blue, 5.02:1. At rest it is unchanged, and dark mode is unchanged (5.77:1 at rest and on hover).",
        ],
      },
      {
        title: "Internal",
        items: [
          "SCH-1, FRAME26 stage 0. `Layout.tsx` asked `pathname.startsWith(item.path)`, and a project lives at `/project/:id`, singular, so no item matched inside a project; it was also case-sensitive, while React Router matches routes without regard to case. A new helper, `activeNavPath` in `src/ui/helpers/active-nav.ts`, reads the first path segment, lower-cased: `projects` and `project` give Projects; `calendar`, `settings` and `about` give themselves; anything else gives none. The active link now carries `aria-current=\"page\"`, and its pill classes are unchanged. The Help Center link is untouched and never active. A path React Router cannot match still renders its own error page outside the header, as before.",
          "SCH-2, FRAME26 stage 0. `styles.css` gains `html:not(.dark) button:hover .auth-signin-accent { color: #155dfc }`. It is scoped to `html:not(.dark)` because a bare `button:hover` rule, at specificity (0,2,1), would outrank `.dark .auth-signin-accent`, at (0,2,0), and paint the dark chip dark blue. The rest colour stays `#0070f3`, which the avatar shares as a background.",
          "Tests: `active-nav.test.ts` (19, a decision table over every route and the old rule's misses); `Layout.active-nav.test.tsx` (14, the real header at every route: exactly one link with `aria-current=\"page\"` and the pill, none on /changelog, never Help Center); and eight more in `AuthButton.contrast.test.tsx`, which read the stylesheet's three accent rules, check that no hover rule reaches dark mode, pin the chip's hover backgrounds and check each colour pair's WCAG ratio. Each was falsified once: `Layout.tsx` at 0.87.3 failed 9 tests, the helper with the old `startsWith` rule failed 11, and the stylesheet without the hover rule failed 3, each exactly as predicted. Measured in headless Chrome at 1,280 × 800 against 0.87.3 and against this build, in light and dark mode: before, on a project page, 0 items active and 0 with `aria-current`; after, Projects, with `aria-current=\"page\"`, on every project and Projects address, and exactly one item on each of Calendar, Settings and About.",
        ],
      },
    ],
  },
  {
    version: "0.87.3",
    date: "2026-11-22",
    sections: [
      {
        title: "Internal",
        items: [
          "Internal only — no functional, data, or interface changes. The app behaves identically to 0.87.2.",
          "The reference-only copy of the Firestore rules is back in step with the canonical one. This project keeps a copy of the suite-wide Firestore security rules. It is never deployed — the canonical file lives in the landing-page project and is released from there — but two tests read it from disk, which is why it has to stay in step.",
          "What moved belongs to another app. Landing-page 2.14.3 lets SPERT® CFD keep a second key, `projectPrefs`, beside `projectOrder` in each person's own CFD settings document. This copies that one rule line and the comment above it across by hand, and nothing else.",
          "The copy's deliberate differences from the canonical file are untouched: its own preamble, its longer note on why writing a missing field as `null` does not help, and one comment block that sits in a different place.",
          "Nothing in this app behaves differently. No Scheduler rule, screen, calculation or stored value is touched.",
        ],
      },
    ],
  },
  {
    version: "0.87.2",
    date: "2026-11-21",
    sections: [
      {
        title: "Changed",
        items: [
          "The header's SPERT® Scheduler is now in Scheduler's own orange, the colour of its icon, as a gradient. Each word runs from a lighter orange on the left to a darker one on the right, in light and dark mode; the ® between them is unchanged. If your computer is set to increase contrast, the title is drawn in solid dark text instead, or solid light text in dark mode.",
        ],
      },
      {
        title: "Internal",
        items: [
          "`Layout.tsx` gains `TITLE_GRADIENT`, unexported: one literal class string, used on two word spans inside the title's existing wrapper, \"SPERT\" and \"Scheduler\", with the ® span unchanged between them. Light mode runs `#cc4b24` → `#7c2000` and dark mode `#ffc1af` → `#f26035`, derived from the favicon's `#f75b2b`, whose hue both ends keep. The space before \"Scheduler\" is text of the wrapper, not the start of the second span: inside the span, jsdom's accessible-name computation trims it, and `Layout.title.test.tsx` pins the name with its space. The link's classes are unchanged, so the title's size and weight are too.",
          "Two fallbacks draw the words as solid text: under `prefers-contrast: more`, the title's own `gray-900` in light mode and `gray-100` in dark mode; and in print, `gray-900`. Scheduler's print stylesheet hides the header, so the print classes are kept only for consistency with the other SPERT® apps. In the built CSS each fallback comes after the class it overrides, at the same specificity.",
          "Contrast, at every point of each ramp, in Oklab (how Tailwind 4's `bg-gradient-to-r` interpolates) and in sRGB: 4.56:1 in light mode on the white header and 4.54:1 in dark mode on `gray-800` (`#1e2939`), against a bar of 4.5:1, since the title is 18 pixels below 1,024 pixels wide and so is not large text. The solid title measured 17.74:1 and 13.33:1, and the increased-contrast fallback measures the same again.",
          "A new test file, `Layout.title-gradient.test.ts` (13 tests), reads `Layout.tsx`'s source: it finds exactly two gradient spans in the title, holding \"SPERT\" and \"Scheduler\" with no space inside either; checks that both carry the same four end colours and only the gradient's and fallbacks' classes; resolves the header's `bg-white` and `dark:bg-gray-800` through the installed Tailwind's `theme.css` and pins them to `#ffffff` and `#1e2939`; checks that the title link paints no ground of its own and has no hover or opacity class; samples each theme's ramp at 41 points in both spaces against 4.5:1; checks that the fallbacks use the link's own `text-gray-900` and `dark:text-gray-100` and meet the bar; and checks its own instrument against known values. Five known-bads were run against the whole suite, each turning red exactly the tests predicted before it ran: the suite's old blue gradient (2.99:1 in light mode, 2.12:1 in dark), the header's dark background changed to `gray-700`, the second span given a different end, `contrast-more:bg-none` removed, and the space moved inside the second span, which also turns `Layout.title.test.tsx`'s accessible-name test red. Restored, the suite is green: 5,747 tests in 345 files.",
          "Measured in Chrome 154 against v0.87.1, at 768, 1,023 and 1,024 pixels wide, in light and dark mode: the same text, weight 700, word widths (75.02 and 114.19 pixels at 24 pixels; 57.44 and 87.56 at 18), and the ®'s colour and raised position. The space before \"Scheduler\" is 0.02 pixels wider, so at 768 pixels the header has 3.25 pixels to spare against 3.27 by the same instrument; nothing wraps and the page does not scroll sideways. The computed `background-image` names both end colours, `background-clip` is `text` and the fill is transparent, and switching the theme with no reload, both ways, redraws it in the other theme's colours.",
          "`npm run lint` reports the same three accepted findings, and by `npm run cc` `Layout` is unchanged.",
        ],
      },
    ],
  },
  {
    version: "0.87.1",
    date: "2026-11-16",
    sections: [
      {
        title: "Added",
        items: [
          "A Help Center link in the header (in windows at least 1,024 pixels wide) opens the SPERT® Suite Help Center, with every Scheduler guide in one place, in a new tab. It sits just before About.",
        ],
      },
      {
        title: "Internal",
        items: [
          "`Layout.tsx` gains `HelpCenterLink`, unexported: a plain link to `https://spertsuite.com/help/scheduler`, defined once beside it as the unexported `HELP_CENTER_URL`, with `target=\"_blank\"` and `rel=\"noopener noreferrer\"`, and the classes of a nav item that is not the current page, with its leading `inline-flex` made `hidden lg:inline-flex`. It is rendered inside the nav's map, before the item whose path is `/about`. It is not in `NAV_ITEMS`, so the current route never decides anything about it and it never takes the active pill. A screen reader names it \"Help Center (opens in a new tab)\": the ↗ is `aria-hidden` and the new-tab words are `sr-only`, with the spaces between the spans rather than inside them, since the name computation trims a span's own text.",
          "On the owner's ruling the link is hidden below 1,024 pixels wide. It adds 118 pixels to the header, which v0.87.0 fitted at 768 pixels with 3.3 to spare: shown at every width, the header's account chip wrapped onto two lines below about 882 pixels, and at 768 the page scrolled sideways by 19 pixels. Measured in Chrome, signed out, in light and dark mode: at 1,024 pixels the header is one line with 81.5 pixels to spare; at 1,023 and at 768 the link is not displayed, is not in the accessibility tree, and every other control in the header sits exactly where it does with the link removed, with 4.3 pixels to spare at 768.",
          "A new test file, `Layout.help-center.test.tsx` (9 tests), renders the real `Layout` and pins the whole URL against a literal, the new tab and both `rel` tokens, the accessible name with the arrow's `aria-hidden` and the words' `sr-only` class, the link's place immediately before About with the four nav items in their order, the classes `hidden` and `lg:inline-flex` and no bare `inline-flex`, and that it is never styled active at `/projects`, `/calendar`, `/settings` or `/about`. Ten known-bads were run against it, each turning red exactly the tests predicted before it ran: a wrong slug, `target` removed, `rel` reduced to `noopener`, the new-tab words removed, their `sr-only` class dropped, the arrow without `aria-hidden`, the link moved after About, the link given the active pill, `hidden` dropped, and `lg:` changed to `md:`. That file and `AboutPage.test.tsx` now open with a note: a guide added to `public/` also belongs in the landing page's Help Center list.",
          "Measured in Chrome, from the computed colours converted to sRGB: the link is 7.56:1 at rest and 16.13:1 on hover in light mode, and 9.96:1 at rest and 9.36:1 on hover in dark mode; the ↗ measures the same.",
          "`npm run lint` reports the same three accepted findings, and by `npm run cc` `Layout` is unchanged: the link sits in a JSX `&&`.",
        ],
      },
    ],
  },
  {
    version: "0.87.0",
    date: "2026-11-15",
    sections: [
      {
        title: "Changed",
        items: [
          "The Calendar page now shows each calendar as one line, closed, so a project's calendar is quick to find. Company Holidays and each project have a line of their own, and beside each name is what that calendar holds: for Company Holidays, \"12 holidays, through 12/31/2026\"; for a project, \"1 holiday · 2 converted work days\", or \"No changes\". A converted work day that is not currently a work day is counted apart: \"3 converted work days, 1 not in effect\". Click a line to open it, and again to close it; closing it keeps anything you had typed in it. With two or more projects listed, Open all and Close all, beside Project-Specific Non-Work Days, open or close every project's line at once. Each time you open the Calendar page from its tab, every line starts closed, except Company Holidays when you have no projects yet, or only archived ones.",
          "A project's page has a Calendar link, beside Print. It opens the Calendar page with that project's calendar open and in view. An archived project's page has no link, since the Calendar page does not list archived projects.",
          "The header's SPERT® Scheduler is larger on wide windows. From 1,024 pixels wide it is the size of the About page's title. Narrower windows keep the smaller size, because at 768 pixels wide the header has no room to spare.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "The header read \"SPERT®Scheduler\", with no space before \"Scheduler\", and its ® sat level with the letters. It now has the space and a raised ®, as on the About page, at every window width. In dark mode the About page's ® is now faint, as the header's is.",
          "On a project's page, a long project name no longer splits Connect AI over two lines, or Print into an icon above a word. The name wraps instead.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Two new files hold the Calendar page's rows. `src/ui/components/CalendarRow.tsx` is one calendar as a disclosure: a button inside the heading, with a chevron, the name and the summary, and the body below it, which mounts the first time the row opens and is then only hidden. `src/ui/helpers/calendar-summary.ts` holds the words: the Company count and its last date, a project's parts, and the count of converted work days not in effect, decided by `classifyChipStatus`, the rule that strikes a chip through, with the project's own work calendar and holidays, as the chips use them. `CalendarPage.tsx` gains `ProjectCalendarRow` for each project.",
          "A row's open state is derived, never set in an effect: the user's own toggle for that row if there is one, otherwise its default. A project named by `?project=<id>` defaults to open, so it opens even when it arrives after the page mounts, during a cloud first load. Its button is scrolled into view and focused once per arrival, and only while nothing on the page has focus; `scroll-mt-20` lands it 80 pixels from the top, below the 57-pixel header. Company Holidays defaults to open only when no project is listed and no load is pending, by the expression the Dashboard and a project's page already use, `!storageReady || (mode === \"cloud\" && !cloudDataLoaded)`.",
          "Four new test files: `CalendarPage.rows.test.tsx` (28 tests) runs the real page, rows and editors against the real stores, with only the storage mode and the country-list fetch faked; `calendar-summary.test.ts` (19) pins the words as decision tables; `ProjectPage.calendar-link.test.tsx` (5) follows the link from a project's page to its open row; and `Layout.title.test.tsx` (5) pins the header's markup and accessible name and the About page's ®. `CalendarPage.test.tsx` now renders inside a router, with the storage mode faked, and matches the Company heading by its start, since the heading now carries the summary. No other existing test changed. The suite goes from 5,668 tests in 339 files to 5,725 in 343.",
          "A new falsify spec, `scripts/falsify-spec-calendar-rows.mjs`, holds 36 straws, at least one for each of the owner's rulings that a test can see and for each design item a test pins, every straw a single needle. Against the whole suite all 36 turn their named tests red, each exactly as many as predicted when the spec was written, and the suite is green again after. Straw S6 of `falsify-spec-cloud-sign-in-display.mjs`, whose needle is a line of `CalendarPage.tsx` this release keeps unchanged, still turns its test red.",
          "`npm run lint` reports the same three accepted findings, at the same lines. By `npm run cc`, `ProjectPage` stays at 14: the link sits in a JSX `&&`. `CalendarPage` is 3, its two effects 2 and 3, `CalendarRow` 4, and `projectCalendarSummary` 7, the highest of the new functions.",
          "Measured in Chrome 154: the header's title is 24 pixels from 1,024 pixels wide, with a 5.1-pixel space before \"Scheduler\" and the ® raised 4.5 pixels, the same as the About page's title; at 1,023 pixels it is 18 pixels, with a 4.1-pixel space and the ® raised 5 pixels. Signed out at 1,024 pixels, the header row has 198 pixels to spare; at 768 pixels, 3.3. In dark mode the ® in the header and both of the About page's measure `oklch(0.446 0.03 256.802)`. With nine projects, every row on the Calendar page is one line, 24 pixels tall for a project and 28 for Company Holidays. Following a project's Calendar link opened its row, focused its button and put the button's top at 80 pixels. A 59-character project name at 1,024 pixels wraps to two lines, and Connect AI, Calendar and Print stay 28 pixels tall, one line each.",
          "Two limits are accepted. On a direct load of the Calendar page in local storage, the project list is empty for the first render, before the page's own load fills it, so Company Holidays mounts its editor, hidden, and the editor fetches the country list. And the header's Calendar link goes to the Calendar page without a project, so it closes a row that a project's link had opened.",
          "\"Converted Work Days\", in each project's calendar, is now an `h4`, below the project's own `h3`; `WorkDayOverrideEditor` is used only on the Calendar page.",
          "A screen reader reads each row's button by its label, the name and the summary with a comma between each part, such as \"Cloud ERP Solution, 1 holiday, 2 converted work days\"; the visible \"·\" is `aria-hidden`. It is a label rather than commas hidden in the text, because Chrome reads a comma hidden with `sr-only` with a space before it, \"Cloud ERP Solution , 1 holiday\", and a comma at a 0-pixel font size, which Chrome reads exactly, is what the legibility floor test forbids. Chrome names each row's heading by the same label; jsdom names it from the visible text. The project page's link reads \"Calendar for this project\", so it is not confused with the header's Calendar. The header's link reads \"SPERT® Scheduler icon SPERT® Scheduler\" in Chrome 154 and \"SPERT® Scheduler iconSPERT® Scheduler\" in jsdom, which the new test pins.",
          "WI-176 to WI-179, found while reviewing this release and all older than it, are not fixed here; WI-176 is the width of the account chip in the header.",
        ],
      },
    ],
  },
  {
    version: "0.86.9",
    date: "2026-11-14",
    sections: [
      {
        title: "Changed",
        items: [
          "The Distribution Histogram's bars can now be a pixel wider, and the gaps between them a pixel narrower. On the sample project at 1,000 trials the bars are 10 pixels wide with gaps of 2 to 2.7 pixels, where they were 9 pixels wide with gaps of 3 to 3.7. At 10,000 trials they are 9 pixels wide, as before. The bars stand in the same places at the same heights, and each bin's tooltip is unchanged. The change comes with the update to recharts, the library that draws the charts.",
        ],
      },
      {
        title: "Internal",
        items: [
          "recharts is updated from 3.8.1 to 3.10.1, papaparse, which reads imported CSV files, from 5.5.3 to 5.7.0, and Tailwind CSS (`tailwindcss` and `@tailwindcss/vite`, which build the app's styles) from 4.3.0 to 4.3.3, each to a version past the 60-day window. papaparse is now pinned to exactly 5.7.0 (it was `^5.5.3`); both Tailwind packages were already pinned. immer moved with recharts from 10.2.0 to 11.1.18 and reselect from 5.1.1 to 5.2.0, and the separate copy of immer 11.1.8 that Redux Toolkit kept is gone, as it now uses the shared one. enhanced-resolve moved with Tailwind from 5.24.2 to 5.25.1.",
          "Importing activities from a CSV file reads the template, a copy saved with a byte-order mark, and a file with a quoted cell running over two lines just as before: the preview is the same for all three, and importing the third keeps the line break in the activity's name.",
          "`@radix-ui/react-popover` is removed: it was listed from v0.1.0, but nothing in the app has ever imported it. The nine packages only it used went with it, four from Floating UI and five from Radix.",
          "`@radix-ui/react-dialog` stays at 1.1.15, now pinned to it exactly (it was `^1.1.15`, which an install could have moved to a newer release), because from 1.1.17 a dialog waits until a click outside it has finished before it closes, a change in behaviour that gets a release of its own.",
          "Tailwind CSS 4.3.3 writes 27 of the stylesheet's spacing rules more simply, as `var(--spacing)` or `0` instead of `calc(var(--spacing) * 1)` or `calc(var(--spacing) * 0)`. With the font list and Firefox's focus-ring rule, which now skips frames, 30 of its 878 rules changed, and no others.",
          "Tailwind's default font list now starts `-apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto`, where it started `ui-sans-serif, system-ui`. On a Mac the text draws in the same font at the same widths; Windows and Linux were not checked.",
          "Side by side with the previous version at 1,280 pixels, in light and dark, the Projects page, a project's grid and Gantt chart, and its simulation results at 10,000 trials draw pixel for pixel the same, apart from the run time, which varies from run to run. So do the copied chart images and the printed report. The scenario comparison chart's legend sits where it did, below the axis labels.",
          "The dependency audit lists the same 34 advisories before and after: this update clears none and adds none.",
        ],
      },
    ],
  },
  {
    version: "0.86.8",
    date: "2026-11-14",
    sections: [
      {
        title: "Fixed",
        items: [
          "When your browser blocks the sign-in window, Scheduler now says so and stays where you are: \"Your browser blocked the sign-in window. Allow pop-ups for this site and try again.\" The message is red and stays for eight seconds. Before, Scheduler said it was redirecting and took you to Google or Microsoft to sign in on a full page instead. That sign-in cannot finish in current browsers, which keep the sign-in service's stored result apart from this site, so you came back signed out, with no message. When the browser allows the sign-in window, nothing changes.",
        ],
      },
      {
        title: "Internal",
        items: [
          "`AuthProvider` no longer falls back to `signInWithRedirect` when the sign-in popup is blocked, and no longer calls `getRedirectResult` when the app opens. Nothing can start a redirect now, and Firebase still completes any redirect left pending during its own start-up (`initializeCurrentUser` → `tryRedirectSignIn` in `@firebase/auth` 1.13.1). `classifyPopupError` answers `auth/popup-blocked` with `\"blocked\"` (it was `\"redirect\"`); a closed sign-in window, and a sign-in cancelled because a second one started, stay silent, as before. The Content Security Policy is unchanged, since the sign-in window still loads Firebase's helper frame. The same change as SPERT® Forecaster v0.50.10.",
          "A new test, `StorageLoginModal.popup-errors.test.tsx`, drives the real Storage & Sign In window, consent window, sign-in hook, `AuthProvider` and toast, with only Firebase's sign-in library and configuration faked. Its seven cases cover a blocked window for Google and for Microsoft, a first sign-in through the consent window, a second click that cancels a pending sign-in, the two silent cases, and opening the app. Each was checked against the old code, with the expected results written down first: the old fallback turns four of the seven red, the old start-up call one, and the old message four.",
        ],
      },
    ],
  },
  {
    version: "0.86.7",
    date: "2026-11-14",
    sections: [
      {
        title: "Internal",
        items: [
          "React and React DOM are updated to 19.3.0, React Router to 7.18.4 and Zustand to 5.0.15, each to a version past the 60-day window. Nothing changes in how the app looks or works. scheduler, the package React DOM uses to order its work, moved with it from 0.27.0 to 0.28.0, and the React type definitions, used only to build the app, are now 19.3.0.",
          "The dependency audit lists the same 34 advisories before and after: this update clears none and adds none. set-cookie-parser stays at 2.7.2, where the existing override holds it; it is now installed once at the top level instead of inside React Router's own folder.",
        ],
      },
    ],
  },
  {
    version: "0.86.6",
    date: "2026-11-14",
    sections: [
      {
        title: "Fixed",
        items: [
          "A project file holding an extremely long list is now refused straight away. A list running to a million entries could take hundreds of megabytes of memory before the import said what was wrong, and a longer one could fail with an internal error instead; the import now names the list that is too long at once. This was a security advisory in zod, the library that checks imported files, which is now at 4.6.6. Version 0.79.14 had put the update off until it cleared the 60-day soak window, but a measurement showed that each list's length limit did not prevent the problem, so it ships now.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tooling updates, none of which ships in the app, each to a version past the 60-day window: brace-expansion 5.0.12 (and its two older copies, 2.1.7 and 1.1.21), postcss 8.5.28, nanoid 3.3.19, browserslist 4.28.9, baseline-browser-mapping 2.11.23 and undici 7.29.1. With zod, they clear 29 of the dependency audit's 63 advisories and add none. caniuse-lite, electron-to-chromium, node-releases and update-browserslist-db moved with browserslist.",
          "zod is now pinned to exactly 4.6.6 (it was `^4.4.3`), so an install cannot move the app's zod to a newer release still inside the soak window.",
          "A new test builds an import file whose one project holds a million scenarios and checks that the import refuses it, naming the list, in a short message. On zod 4.4.3 it fails: the message runs to about 67 million characters.",
        ],
      },
    ],
  },
  {
    version: "0.86.5",
    date: "2026-11-14",
    sections: [
      {
        title: "Fixed",
        items: [
          "Ctrl+Shift+Z (Cmd+Shift+Z on a Mac) now redoes, as the Keyboard Shortcuts window says. With Shift held, a browser normally reports a capital Z, and the app looked only for a lowercase z, so the key did nothing. Ctrl+Y (Cmd+Y) already redid, and still does.",
          "With Caps Lock on, Ctrl+Z (Cmd+Z) now undoes and Ctrl+Y (Cmd+Y) redoes. Caps Lock normally turns the letters into capitals, so neither did anything. Ctrl+Shift+Y is still not a shortcut, and is left to your browser.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The undo and redo keys are now decided in one place, `undoRedoForKey` in `src/ui/helpers/undo-keys.ts`, pinned by a 19-row table. The page's tests had sent a lowercase z with Shift, which a browser normally does not send, so they passed while the key did nothing; four of them now send a capital Z, and six new page tests cover Cmd+Shift+Z both ways, Caps Lock, Ctrl+Shift+Y and a key press with no key. A new falsify spec, `falsify-spec-redo-key.mjs`, puts the old handler back and breaks the new rule one part at a time, against the whole suite.",
        ],
      },
    ],
  },
  {
    version: "0.86.4",
    date: "2026-11-13",
    sections: [
      {
        title: "Changed",
        items: [
          "The icons on each project tile on the Projects page are a darker grey, the grey GanttApp, SPERT® Forecaster and SPERT® Story Map use on theirs, so they are easier to see. That is Delete, and the buttons that show when you point at a tile or move to it with the keyboard: Share, Export, Archive or Unarchive, Clone, and the tile colour circle. In the dark theme the same grey is lighter than before, since the old one was hard to see against the dark tile.",
        ],
      },
    ],
  },
  {
    version: "0.86.3",
    date: "2026-11-12",
    sections: [
      {
        title: "Internal",
        items: [
          "The Connect AI contract lists one more SPERT® Story Map operation, `bulk_update_backbones`, used by the AI service's new tool for writing many Story Map backbone descriptions at once (MCP server 1.17.0, landing page 2.11.0). Scheduler does not use the Story Map list. The file stays identical to the AI service's copy, so its pinned digest moves from `d98e9098…` to `c2f234c0…`. The contract stays at version 6, as when Story Map's note operations were added.",
        ],
      },
    ],
  },
  {
    version: "0.86.2",
    date: "2026-11-09",
    sections: [
      {
        title: "Changed",
        items: [
          "The Gantt chart's legend no longer lists Sections. The entry could push the legend onto a second line, and a Section's shaded row and bar need no key. Hovering the bar still shows the Section's dates and how many activities it holds. The printed legend matches.",
        ],
      },
    ],
  },
  {
    version: "0.86.1",
    date: "2026-11-09",
    sections: [
      {
        title: "Changed",
        items: [
          "The Projects page's buttons now match the other SPERT® Suite apps. Left to right they read Export All, Import, Load Sample and New Project, each with an icon, beside the Projects heading. Every button stays where it is whether or not you have projects: with no active projects, Export All is greyed out.",
          "Import opens the file window straight away. There is no Import Projects panel to open first. Once you choose a file, its preview, or what is wrong with it, shows below the buttons as before, with Confirm Import and Cancel. Import Projects in Settings works as it did.",
          "Signed in to cloud storage, Import is greyed out while your projects or settings are loading, and a line under the buttons says why: “Projects can’t be imported until loading from cloud storage ends.” During the first load it sits under the line about New Project, Load Sample and Clone.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "The switch that turns off the local-storage caution is now named by the words beside it, “Warn me on startup when using local storage”, in Settings and in the Storage & Sign In window, so a screen reader or voice control uses the words you see.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Fourteen Dashboard tests moved from the Import Projects panel to the new Import, and ten test titles and one group title that named Choose File or Import Projects were renamed, with the four falsify specs that name them. Thirteen new tests; a new falsify spec, falsify-spec-dashboard-toolbar.mjs; and in the re-fetch spec, the straw that moves Choose File's gate now names a new Settings test, and a new straw moves the Dashboard's Import. Five straws in two specs now also name, in their expected sets, the tests this release added or extended that they fail, measured against the whole suite.",
        ],
      },
    ],
  },
  {
    version: "0.86.0",
    date: "2026-11-08",
    sections: [
      {
        title: "Changed",
        items: [
          "Sections stand out on the Gantt chart. Each Section's row is now shaded in the Section's colour, or in grey if it has none, and once it holds activities, a bar on that row runs from their first start to their last finish. Hover over the bar to see those dates and how many activities it holds; the legend names it. The printed chart shows the shading and the bar too.",
        ],
      },
    ],
  },
  {
    version: "0.85.2",
    date: "2026-11-08",
    sections: [
      {
        title: "Fixed",
        items: [
          "The Gantt chart's Appearance settings now open right under the button. They used to open below the whole chart, out of sight on most projects, so the button seemed to do nothing.",
        ],
      },
    ],
  },
  {
    version: "0.85.1",
    date: "2026-11-06",
    sections: [
      {
        title: "Fixed",
        items: [
          "The Connect AI window's Copy Code and Copy Prompt buttons stay in one place. They now sit on the \"Session code\" line, with the code on its own line below, so a long code no longer wraps onto two lines, and nothing moves while the code loads or when you copy it. Their labels are also readable in dark mode now.",
        ],
      },
    ],
  },
  {
    version: "0.85.0",
    date: "2026-11-06",
    sections: [
      {
        title: "Added",
        items: [
          "Connect AI can now read and change Sections. With Read Mode the AI sees each scenario's Sections: their names, colours and the activities under them. It can add Sections (a scenario holds up to 50), rename them, change their colour, move them and delete them. Sections are display only, so none of this moves a date or clears a simulation.",
          "Deleting a Section removes the header only. Its activities stay, and fall under the Section above, if there is one. Recent AI activity names what went. Undo (Ctrl+Z, with the Connect AI panel closed) brings it back, but it also takes back anything else the AI did in that stretch, and, like every Undo, it clears the simulation results in every scenario, so run the simulation again.",
          "When the AI reorders activities, a Section stays with the activity it starts at. The AI can then move it back.",
          'Recent AI activity names each Section it skips one at a time, and says why, for example "Phase 9 (activity not found)".',
        ],
      },
      {
        title: "Fixed",
        items: [
          'A scenario holds up to 50 Sections. At 50, "+ Section" is greyed and a line under it says so. Until now the 51st stopped every later save of the project until one was deleted.',
          "A reforecast copy keeps a Section above its activities when the first of them was Complete. It used to fall to the bottom. A Section whose activities were all Complete stays, empty.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Connect AI's contract is version 6, with three new operations, `bulk_create_sections`, `bulk_update_sections` and `delete_sections` (MCP server 1.16.0, landing v2.10.0, deployed first). Tests pin each rule; three falsify specs move each.",
        ],
      },
    ],
  },
  {
    version: "0.84.0",
    date: "2026-11-05",
    sections: [
      {
        title: "Added",
        items: [
          "Connect AI can now record an activity's progress: its Status, its Actual Start and its Actual Finish. With Read Mode on, ask your AI assistant to mark activities started or finished, and give it the dates. A date it leaves out is the day you sent the request, or the working day before it when that is not a working day. To mark an activity that has not started as Complete, it must give both dates. It only adds what is not yet recorded: it cannot set an activity back to Planned, reopen a finished one, or change a recorded date — those stay yours, in the grid or the Edit Activity window. An activity leaving Planned keeps its Planned Start and Planned Finish from Scheduler's own plan, as when you change its Status yourself; the AI never sets a Planned date. An entry that breaks a rule is skipped whole, and the AI activity feed names the activity and says why.",
        ],
      },
      {
        title: "Changed",
        items: [
          "Connect AI asks for your consent again, because Write Mode now also records progress, and Read Mode is required for it. Neither box is ticked for you.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Connect AI's contract is version 5, with one new operation, `bulk_set_activity_progress` (MCP server 1.15.0, landing v2.9.0, deployed first). The page's schedule function moved to `app/api/scenario-schedule.ts`, with one scenario → inputs mapping that the page, Settings' schedule export and Connect AI share. Tests pin each rule; a falsify spec moves each.",
        ],
      },
    ],
  },
  {
    version: "0.83.1",
    date: "2026-11-01",
    sections: [
      {
        title: "Fixed",
        items: [
          "The Edit Activity window now saves only the parts you change. Until now, if an activity was changed somewhere else while its window was open, by a collaborator or by Connect AI, pressing Save there put back what the window had shown when it opened, without a word: its name, description, estimates, distribution and confidence, Status and dates, constraint, tasks, deliverables and notes. Now Save writes only the parts you changed, and changes made elsewhere to the other parts stay. The window shows those changes as they arrive, except in a part you have changed.",
          "Four parts are saved whole when you change anything in them: Status with Actual Start, Actual Finish, Actual Dur. and the Planned dates; the Scheduling Constraint; Tasks; and Deliverables. If one of those was also changed elsewhere, Save keeps that whole part as your window shows it. A task or deliverable you have only typed in its box is added to the list as it is now.",
          "When an activity is changed somewhere else while its window is open, a line under the window's title now says what changed, and names any part where Save keeps your window's version. Cancel and Escape no longer ask about changes made somewhere else.",
          "Undo and Redo no longer act on the page while a window is open. Pressing Ctrl+Z (Cmd+Z on a Mac) inside the Edit Activity window used to undo the page's last change behind it.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests pin each part the window saves, the cases Review 38 measured that this release fixes, and the undo guard; a falsify spec moves each rule.",
        ],
      },
    ],
  },
  {
    version: "0.83.0",
    date: "2026-11-01",
    sections: [
      {
        title: "Added",
        items: [
          "Import Activities now reads Actual Start, Actual Finish, Planned Start and Planned Finish columns, so a project already underway in Primavera P6, Microsoft Project or a spreadsheet comes across with its recorded progress. The imported scenario starts on the earliest Actual Start, and an activity that has started keeps the file's Planned Start and Planned Finish when the file gives both, in order. P6's Activity Status column is read too, with its Not Started and Completed.",
          "In Read Mode, Connect AI now sees an activity's Actual Start and Actual Finish, and the Planned Start and Planned Finish it kept when it started or was imported with. When a very large project's snapshot is shortened to fit, it may leave the four dates out of an activity that is not critical, along with that activity's estimates.",
        ],
      },
      {
        title: "Changed",
        items: [
          "The import guide (PDF) beside Import Activities and the P6 & MS Project Import Guide on the About page now cover a project already underway. The import guide adds the four date columns, P6's Activity Status, the date forms the import reads, and the new warnings and errors. The P6 & MS Project Import Guide has a new edition: it now says to keep finished activities with their actual dates, to keep Most Likely as the whole duration rather than Remaining Duration, and to leave Start on the earliest Actual Start.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "The Edit Activity window no longer moves a recorded date you did not change. Tabbing past an Actual Start or Actual Finish on a non-working day used to move it to a working day.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests pin every date form the importer reads, each Status and date combination with its message, the day order a file is read in, today in several time zones, and Read Mode's new fields. The Edit Activity window's rule for actual dates moved to /domain unchanged, so the importer asks the same question. Four straw counts in 0.82.0's falsification specs are corrected.",
          "Both guides' PDFs are replaced in the repository root and in public/, byte-identical; every new sentence in them was checked against this release's source.",
        ],
      },
    ],
  },
  {
    version: "0.82.0",
    date: "2026-10-31",
    sections: [
      {
        title: "Changed",
        items: [
          "In a scenario where you have recorded a start, work that has not started is no longer scheduled before today. Each such activity starts today at the earliest, or on the next working day on a weekend or holiday, so while such work drives the forecast, the forecast moves on with the calendar. A grey note on the project page and in print lists the activities moved to that day, except one whose Must Start On date has passed, or whose Must Finish On date can no longer be met, which gets a red error saying why instead. Its Edit Activity window gives the same reason.",
          "In such a scenario, an activity that has not started, whose Must Start On date has passed or whose Must Finish On date can no longer be met, now starts no earlier than today, or than the work before it allows, and its red error says the date has passed or can no longer be met, in the Edit Activity window too.",
          "In such a scenario, work that has started is never held back for work before it that has not started: an In Progress or Complete activity is placed as if that work were not there, so finished work is never pushed past today by it (one with no recorded start can move earlier), and an In Progress activity's forecast finish is not held by a finish-to-finish link from such work. Work after such an activity is not held back for that work on its account either, so a forecast can finish earlier than before; the grey note says so.",
          "An activity that leaves Planned keeps as its Planned Start and Planned Finish the dates the plan gave it before work that has not started was moved to today, so a late start shows how late it is. An activity set Complete once its planned finish has come still takes those planned dates as its actual dates.",
          "In the schedule export, an activity that has not started now has as its Planned Start and Planned Finish its dates in the plan before work that has not started was moved to today, the dates it would keep if it started now, so an overdue one shows how late it is beside its Start.",
          "Simulation results go out of date when the day the schedule starts unstarted work from moves on. In a scenario where you have recorded a start, they are then shown as not run on the project page, in print, in Compare, in the schedule export and to a connected AI, with one sentence saying why, until the simulation is run again. With Auto-run on, the open scenario's simulation runs again by itself.",
          "When an activity started before work it follows had started, its grey note says that work has not started and when it is scheduled, and several such notes are one line on the project page and in print.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "An activity is no longer shown on the critical path, with no float, only because an activity linked after it started before the link allowed. Its total float and free float are now counted without that link.",
        ],
      },
      {
        title: "Internal",
        items: [
          "One rule, both engines (the deterministic schedule and the simulation, dependencies on and off, through the worker): with a data date, today snapped forward to a working day and applied only in a scenario that holds a recorded start (scenarioDataDate), a Planned row starts no earlier than it; a passed hard Must Start On or Must Finish On on a Planned row is placed at its network start, the later of the data date and its links (owner, R639, decision 2); and a link from a Planned row into a started row is left out of the network (setAsideLinks; Review 35, interactions E1). The worker takes an optional dataDateOffset, validated, sent only when it can move a row. WI-151: the float's backward passes and free float skip the links the progress notes name; the No Later Than checks read the full network's late dates (Review 35, verification E3). The Planned pair and Complete's \"already due\" read the page's one schedule function, computeScenarioSchedule, with the data date off (owner, R639, C′). Stale results are judged from each run's own timestamp, with no schema change, and never written to the store. The AI snapshot's cache is keyed on today, and its simulationStatus can be \"stale\". useToday turns the page's today at local midnight. No schema change; ENGINE_VERSION stays 1.1.1; the four committed oracles are byte-identical. Known limit: a row whose only successors are start-to-start or finish-to-finish links can read float past the project's end (Review 35, verification R1); capping it moves six of the deterministic oracle's pinned fixtures, so it is left for its own item. 10 existing tests were re-pinned by hand, each for a ruling or a fix; scripts/falsify-spec-data-date.mjs holds 55 straws.",
        ],
      },
    ],
  },
  {
    version: "0.81.0",
    date: "2026-10-31",
    sections: [
      {
        title: "Added",
        items: [
          "An activity now keeps its Planned Start and Planned Finish: the dates the schedule showed for it at the moment it left Planned. Changes made to the activity in the same Edit Activity window, or in the same bulk change, count as part of that plan, and the schedule never moves these dates afterwards. The Edit Activity window shows them beside the actual dates: for an In Progress activity, Planned Start, Actual Start, Sched. Finish, Sched. Dur. and Actual Dur.; for a Complete one, Actual Start, Planned Finish, Actual Finish and Actual Dur. An activity started before this version, imported from a spreadsheet as already started, or carried into a reforecast copy has none: if it is In Progress, the window shows a dash and says why; if it is Complete, the window shows its Sched. Finish as before. If the schedule cannot be calculated at the moment an activity leaves Planned, none are kept, and a message says so when the change is made in the grid or with the bulk toolbar.",
          "A link that an actual date overtook is drawn dashed in the Gantt chart, on screen and in print, and never in the critical path's red. A legend entry, \"Link overtaken by an actual date\", shows while such a link is drawn, and the link's hover text says so.",
          "The schedule export (Excel and CSV) has four new columns after End Date: Planned Start, Planned Finish, Actual Start and Actual Finish. A Planned activity's Planned Start and Planned Finish are its current scheduled dates. The summary at the top of the file now names the date format its dates are written in. Total Float and every column after it move four places to the right.",
          "The printed report lists the progress notes in their own section, after Constraints.",
        ],
      },
      {
        title: "Changed",
        items: [
          "Reload every SPERT Scheduler tab that was open before this update. This release saves projects in a new format (schema version 27), which an older version cannot open. With cloud storage, a tab still running an older version stops showing a project once this version has saved it, rather than risk overwriting your changes; reload that tab and the project is back. Without cloud storage, each tab saves a project whole, so if a tab still running an older version saves last, the project is saved as that tab holds it: its Planned dates, and any change made in another tab since that tab loaded it, are lost.",
          "The note for an activity that started on the day the one before it finished now names the day its link allowed, instead of putting the same date on both sides of \"before\".",
          "The Edit Activity window's Schedule Analysis no longer shows a start or finish date. It keeps the duration and the float.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Schema 26 → 27 adds two optional dates to an activity, plannedStartDate and plannedFinishDate; the step only stamps the version, and no engine reads them (the four oracles did not move, and a test with far-off dates on every row finds the schedule and the simulation unchanged). The one Status rule, statusChangeUpdates, keeps them when a row leaves Planned, both or neither. The page's schedule is now one pure function, computeScenarioSchedule (ui/hooks/use-schedule.ts): the grid reads the page's live schedule, while the Edit Activity window and the bulk toolbar read a plan schedule from that same function with the same step's estimate, Distribution, Confidence, heuristic and constraint edits applied, so v0.80.0's Complete defaults read the same schedule as the pair. The window derives the pair from the stored and the draft Status. The Gantt builds the overtaken links once per schedule. 24 existing tests were re-pinned by hand; new tests drive every transition through the real page, path parity, the export in three date formats and three threading paths; scripts/falsify-spec-planned-dates.mjs holds 36 straws.",
        ],
      },
    ],
  },
  {
    version: "0.80.0",
    date: "2026-10-30",
    sections: [
      {
        title: "Added",
        items: [
          "You can now record the day an activity really started and the day it finished. An activity set to In Progress gets an Actual Start, and one then set to Complete an Actual Finish: today's date, or the last working day before it on a weekend or holiday. Change either in the Edit Activity window, opened from the activity's pencil in the grid or from its bar in the Gantt. The schedule and the forecast keep those dates, so an activity that started before the one it follows had finished stays where it started, with a grey note saying so. Recorded dates show in green in the activity grid.",
        ],
      },
      {
        title: "Changed",
        items: [
          "Reload every SPERT Scheduler tab that was open before this update. This release saves projects in a new format (schema version 26), which an older version cannot open. With cloud storage, a tab still running an older version stops showing a project once this version has saved it, rather than risk overwriting your changes; reload that tab and the project is back. Without cloud storage, each tab saves a project whole, so a change made in a tab still running an older version, if it is saved last, saves the project without its recorded dates.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "Changing the Status of several selected activities at once now gives each the actual days and dates it would get on its own, and marking several Complete at once is now one step to undo.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Schema 25 → 26 adds two optional dates to an activity, actualStartDate and actualFinishDate; the step only stamps the version, so no existing row is given a date. One rule, statusChangeUpdates in the new core/schedule/recorded-progress.ts, writes both dates and the day count on every Status path: the grid, the Edit Activity window and the bulk toolbar. The deterministic schedule and the simulation, through the worker and with dependencies on or off, place a recorded start where it was recorded; an In Progress row's forecast finish still follows its finish-to-finish links and its finish constraint. A project with no recorded date schedules and simulates as before: the four committed oracles are unchanged. The Edit Activity window refuses an impossible pair of dates through unsaveableCause, and a bulk Apply is one store write. Tests pin each part, and a falsify spec moves each of 25 pieces; each fails exactly the tests it names.",
        ],
      },
    ],
  },
  {
    version: "0.79.36",
    date: "2026-10-30",
    sections: [
      {
        title: "Fixed",
        items: [
          "Copying a chart now shows its spinner at once and finishes much faster. The copy button showed nothing for about a second, then the spinner, then took a few more seconds, and the bigger the project, the longer it took. A screen reader now hears that the image is being copied and that it was copied, and keyboard focus stays on the button.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The copy made html2canvas clone the whole page inside the click, so nothing could paint; then the colour fix wrote 67 colour variables into that clone one at a time, each restyling all of it. Now the busy state paints first (the next frame, or 100 ms), the colour fix reads every value before it writes one, and html2canvas clones only the chart and its ancestors — except the scenario comparison’s distribution chart, whose width comes from the table above it. On the sample project the spinner appears in 15–20 ms, where it took 1.2–1.3 s, and copies end in 0.15–0.83 s, where they took 3.3–3.8 s (the distribution chart 1.46 s). Every copied picture was compared pixel for pixel with v0.79.34’s at all six copy sites, in both themes, and matched, but for a faint variance (at most 3/255, on two gridline segments) in 3 of 29 dark-theme Gantt copies whose drawing input was byte-identical. Tests pin each part, and a falsify spec moves each of five pieces; each fails exactly the tests it names.",
        ],
      },
    ],
  },
  {
    version: "0.79.35",
    date: "2026-10-30",
    sections: [
      {
        title: "Changed",
        items: [
          "The P6 & MS Project Import Guide on the About page has a new edition. It now says that a milestone takes one working day in Scheduler, and that zero-length milestones are on the roadmap. It also covers which rows to leave out before you estimate, how other calendars and lags convert, sorting rows so the Gantt’s links point down, a stronger conversion check, and handing the conversion to an AI assistant.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The PDF is replaced in the repository root and in public/, byte-identical; every app label and import message it quotes was checked against the source at 0.79.34.",
        ],
      },
    ],
  },
  {
    version: "0.79.34",
    date: "2026-10-30",
    sections: [
      {
        title: "Fixed",
        items: [
          "A milestone no longer keeps a label off the Gantt chart’s time axis. Its diamond reached into the row of month labels, so a month beside it was left out — on screen, in the copied image and in print. The diamond now sits a little lower, clear of the labels. Where the axis is crowded, a different set of months may now fit.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests pin both sides of the rule on rendered charts — on screen at 1280 with Fit to window off and at 853 with it on, and in print: the month beside a milestone (Apr, two days before it) is drawn, and Aug, four days before the finish, is still left out under the finish label — and the geometry as literals: the diamond’s top 3 px below the tick labels’ baseline on screen, and 1.5 / 1.5 / 1.8 / 2.1 px below it in print at Small / Normal / Large / XL. Print’s dashed line now starts at the chart’s top edge, as on screen, 2.5 / 2.5 / 2.2 / 1.9 px below the diamond’s top; from 2 px higher, its first dash would have shown 0.1 px above the lowered tip at XL. The recorded limit “end year only a milestone reaches” narrowed: before a simulation run that year was named nowhere at 7 / 10 / 7 / 18 / 10 / 5 / 5 starts (1280 Fit off, 1280 Fit on, 853 Fit off, 853 Fit on, 1280 with today inside the span, print, print with today inside the span) and is now at 0 / 0 / 0 / 18 / 0 / 0 / 0 — at 853 with Fit on the finish label still holds it off. The 240-px sweep’s “middle year with no room” fell from 28 to 0. Five named charts draw a different set of months: print, an October start, Jun and Sep → May and Aug; 853, a November start, Jul and Dec → Jun, Aug and Jan ’28; 1280, a September start, Apr, Jul and Nov added; print, an August start, Dec → Nov; 1280, a December start, Jul, Oct and Feb added. The parity oracle changed in three ways only: each diamond 3 px lower on screen and 1.5 px lower in print, its x unchanged; each print milestone line starting 2 px lower; and the crowded charts drawing three labels the obstacle had held off (Apr 20 on screen, Apr 13 and Apr 20 in print). The long-span chart is unchanged. A falsify spec of seven straws, each run alone against the whole suite first: the screen obstacle restored fails 11 tests, the print obstacle 6, the screen diamond back on the baseline or lowered only 2 px 3 each, the print diamond back on the baseline 10, lowered a fixed 1.5 px 4 (Large and XL), print’s line back 2 px higher 6. The axis-years spec was re-measured: its print-diamond straw points at the new line and fails 10 (was 2); plain suppression fails 30 (was 29, the 240-px sweep added); the finish-label clamp straw fails 10, not the 5 it named — stale since v0.79.5 reused the clamp for milestone names. On screen the diamond now reaches 2 px into a first-row bar that spans a milestone date, and in print 2.5 px (was 1); none does in the sample.",
        ],
      },
    ],
  },
  {
    version: "0.79.33",
    date: "2026-10-29",
    sections: [
      {
        title: "Fixed",
        items: [
          "With Dependencies on, a hard Must Start On or Must Finish On conflict now shows once in Scheduling Warnings. It was counted and listed twice, so one conflict read as “2 conflicts”.",
        ],
      },
      {
        title: "Internal",
        items: [
          "A test pins one report where there were two: with Dependencies on, a hard Must Start On and a hard Must Finish On, each conflicting with its predecessor, are each reported once, as an error naming the activity; two controls are reported once as before — the same hard Must Start On in the schedule without Dependencies, and a hard Start No Later Than conflict with Dependencies on, which only the later check reports. The deterministic oracle loses the second, identical copy in three cases — “constraint MFO hard”, “hard MSO on successor forces an FS violation” and “hard MFO on successor forces an FF violation” — and nothing else in it changes. A falsify spec moves the new skip three ways, and each fails exactly the tests it names: removing it fails five (the Must Start On and Must Finish On rows and the oracle’s three cases), widening it to every hard constraint fails two (the Start No Later Than row and the oracle’s “constraint FNLT hard”), and narrowing it to Must Start On fails three (the Must Finish On row and the oracle’s two Must Finish On cases).",
        ],
      },
    ],
  },
  {
    version: "0.79.32",
    date: "2026-10-29",
    sections: [
      {
        title: "Changed",
        items: [
          "On the small chart that appears when you hover over an activity’s Distribution, the blue and green dashed lines now both show where they meet. The blue line marks Most Likely, and on a planned activity the green one marks the scheduled duration. Where the two fell in the same place, the green was drawn over the blue and only the green showed; there the one line now alternates blue and green dashes. Lines apart are drawn as before.",
        ],
      },
      {
        title: "Internal",
        items: [
          "A test pins the two lines on five rows, each worked out from Triangular’s closed form: 8 / 12 / 18 at P30 (12d, both lines at x = 32.4) and 10 / 60 / 110 at P51 (61d, the lines 0.76 px apart) are drawn as one line at their midpoint, the blue and the green each in 2-px dashes with 2-px gaps, the green’s offset by 2 px; 10 / 50 / 85 at P55 (51d, 1.013 px apart) and 8 / 10 / 18 at P30 (11d, 7.6 px apart) keep their own x and dashes; and 8 / 12 / 18 in progress, with no green line, keeps its blue line as before. The test of the two lines’ colours now pins where they meet instead of the order they are drawn in. In the sparkline’s falsify spec, the straw that drew the green line first now failed no test, so it was replaced: dropping the green’s offset and removing the meet test each fail two tests, widening the meet to 2 px and drawing each line at its own x instead of the midpoint each fail one, and each fails exactly the tests it names; the Most Likely line’s opacity straw follows the line’s new code and still fails its one test, and five straws that misplace the green line, or draw it on a row in progress, now fail the new test too and name it. In the browser, the 8 / 12 / 18 card shows blue and green dashes in light and dark mode, and the 8 / 10 / 18 card is unchanged, pixel for pixel in light mode.",
        ],
      },
    ],
  },
  {
    version: "0.79.31",
    date: "2026-10-29",
    sections: [
      {
        title: "Fixed",
        items: [
          "The × that closes the Share, Connect AI and Storage & Sign In windows is easier to see. Its light grey measured 2.6:1 against the white window, under the 3:1 a control needs; it is now a darker grey at 4.8:1, and 5.6:1 in dark mode.",
        ],
      },
      {
        title: "Internal",
        items: [
          "A test reads the three × buttons’ classes from the source and checks each, with colours measured in the browser, against the window behind it or its hover background, in light and dark, at rest and on hover: none may fall below 3:1, and the lowest is now the light × at rest, at 4.8:1; a button labelled Close added to another window fails it until it is checked too. A falsify spec puts each button’s old light grey back in turn, and each break fails exactly the one test it names. WI-111’s falsify spec now follows the Connect AI ×’s new classes; its straw that removes that × now fails six tests, five of them in the new test.",
        ],
      },
    ],
  },
  {
    version: "0.79.30",
    date: "2026-10-29",
    sections: [
      {
        title: "Changed",
        items: [
          "A reforecast copy now starts from a date you choose and keeps the work already done. In the Clone Scenario window, ticking \"Drop completed activities (reforecast)\" shows a \"Reforecast from\" date — the copy’s Start Date, the next working day by default — and names the copy for it. Each In Progress activity stays In Progress in the copy, its estimates reduced by the days in its Actual cell (never below 1) and its Actual cell empty, to be counted again in the copy. Before, the copy kept its source’s Start Date and reset every In Progress activity to Planned with its whole estimate.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests pin the reforecast copy: its default date, the first working day after today by the page’s calendar (Thursday 2026-10-29 gives Friday 10-30; Friday 10-30 and Saturday 10-31 give Monday 11-02; Wednesday 11-25, before a holiday, gives Friday 11-27; the project’s own holiday moves the page’s default; a calendar with no working day ahead gives today); the name’s date in each Date Format; an In Progress row’s estimates less the days in its Actual cell, held in order with Min at least 1 (20–30–40 less 10 is 10–20–30, less 25 is 1–5–15, less 45 is 1–1–1 for every distribution type), and kept exactly as they were when its Actual is empty or 0 (0–2–5 and 30–20–40); the copy’s Start Date taken only with the box ticked; and the window’s note. A falsify spec breaks the change 26 ways, and each break fails exactly the tests it names.",
        ],
      },
    ],
  },
  {
    version: "0.79.29",
    date: "2026-10-29",
    sections: [
      {
        title: "Fixed",
        items: [
          "The sample project no longer starts on a holiday. Loaded in a week whose next Monday is one of its own US holidays, such as Columbus Day, it now starts on the next Monday that is not one of its holidays, so the summary card and the exported schedule show the same Start Date.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests pin the sample’s default start: a Monday that is one of its own holidays moves it a week (Columbus Day 2026, from that week and from the day itself; Independence Day 2033), and two weeks when the next Monday is a holiday too (Christmas Day 2028, then New Year’s Day 2029); an ordinary week keeps its next Monday, and a Monday that is no holiday is kept; an explicit start date is used as given, even on a holiday; and a load with no start date on 2026-10-07 starts on 2026-10-19. A falsify spec breaks the change three ways — the holiday check removed, a one-day skip instead of a week, the default not using the new rule — and each break fails exactly the tests it names: five, five and one.",
        ],
      },
    ],
  },
  {
    version: "0.79.28",
    date: "2026-10-29",
    sections: [
      {
        title: "Fixed",
        items: [
          "A task or deliverable you have typed but not yet added is no longer lost when you click Save in the Edit Activity window: Save adds it, as Add would. Cancel and Escape now count it as an unsaved change and ask before discarding it.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests pin the typed text being added on Save, ignored when blank, and asked about on Cancel and Escape, and Add and Enter still adding it; a falsify spec breaks the change six ways, and each break fails exactly the tests it names.",
        ],
      },
    ],
  },
  {
    version: "0.79.27",
    date: "2026-10-25",
    sections: [
      {
        title: "Security",
        items: [
          "Security reports can now go to security@spertsuite.com as well as through GitHub. Scheduler’s security.txt (https://scheduler.spertsuite.com/.well-known/security.txt) names that mailbox first and GitHub’s private vulnerability reporting second, points its Policy at the SPERT® Suite’s security page (https://spertsuite.com/security), expires on September 25, 2027 so that it renews together with spertsuite.com’s, and is now plain ASCII.",
          "The security notes in this project’s repository (SECURITY.md) name the same mailbox and point to the SPERT® Suite’s security page for what to include in a report, how soon to expect an acknowledgement, and what is in scope. They now describe accurately how Connect AI connects: your AI assistant talks to the SPERT® Suite’s server, and Scheduler in your browser talks only to Firebase. The note on the Content Security Policy’s https://*.run.app entry now says what it is for, and that no request uses it today. Nothing in the app changes.",
        ],
      },
      {
        title: "Internal",
        items: [
          "A new test checks security.txt on every run: it exists and is tracked by git; it is ASCII with a final newline; every field is written as Field: value; it has exactly one ISO 8601 Expires, more than 30 and no more than 366 days ahead (so it turns red a month before the file expires, as the renewal reminder); its first Contact is security@spertsuite.com and its second is this repository’s private vulnerability reporting page; and its Canonical and Policy are the right addresses. Every check in it was shown failing against a broken copy, and passing on the real file.",
        ],
      },
    ],
  },
  {
    version: "0.79.26",
    date: "2026-10-25",
    sections: [
      {
        title: "Changed",
        items: [
          "The SPERT® Suite Terms of Service and Privacy Policy have new editions, version 1.4 of each, effective October 26, 2026, and the AI Privacy Notice that covers Connect AI is now version 2.3. If you sign in to use cloud storage, Scheduler asks you to accept the new Terms and Privacy Policy the next time you sign in; if you are already signed in, it signs you out first and says why. The acceptance it had recorded was for the October 5, 2026 editions, and from now on it records the edition you actually accept. Nothing changes if you use Scheduler without signing in.",
          "The new editions replace a personal contact address with the SPERT® Suite’s own addresses (privacy@, security@ and contact@spertsuite.com), name Microsoft as the provider for email to those addresses, and clarify several disclosures. The Privacy Policy now also names Nager.Date, the public-holiday service Scheduler’s Calendar page calls from your browser.",
          "The copies of the Terms and Privacy Policy kept in this project’s repository now match the October 26 editions.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Five new tests run the real sign-in against a stored acceptance: one that names the October 5 editions is signed out to accept again, whether it is cached in this browser or only on record; one that names the October 26 editions is let through, both ways; and accepting over an October 5 record writes the October 26 Terms and Privacy Policy versions. All five fail on the previous version.",
        ],
      },
    ],
  },
  {
    version: "0.79.25",
    date: "2026-10-25",
    sections: [
      {
        title: "Security",
        items: [
          "Signing out now also ends any Connect AI session. If you had connected an AI assistant with Connect AI, signing out now disconnects it on the server, not just in this browser: the assistant loses access to your project right away, and the copy of your schedule that was shared with it is deleted. Before, signing out cleared the session from this browser but left it running on the server, so a connected assistant could keep reading and changing your last-open project for up to seven days — a real concern on a shared computer. This applies to every way of signing out, including when a session ends from outside the app.",
          "If signing out cannot reach the server to end the session (for example, you are offline), Scheduler now tells you instead of failing silently, keeps trying on its own whenever you are back online, and lets you retry. Otherwise the session ends on its own within seven days.",
        ],
      },
    ],
  },
  {
    version: "0.79.24",
    date: "2026-10-25",
    sections: [
      {
        title: "Internal",
        items: [
          "The automated check that runs on every proposed change now declares that it only needs to read the repository, keeping it least-privilege and clearing a routine security-scanner advisory. A CI configuration change from the security review; no change to the app itself.",
        ],
      },
    ],
  },
  {
    version: "0.79.23",
    date: "2026-10-24",
    sections: [
      {
        title: "Fixed",
        items: [
          "Two shared-computer safety fixes from the security review: switching to Cloud Storage now shows you which local projects it will upload and asks you to confirm first — because projects in local mode belong to the browser, not to a person — and opening an invitation link no longer silently switches storage mode for someone who is already signed in.",
        ],
      },
    ],
  },
  {
    version: "0.79.22",
    date: "2026-10-24",
    sections: [
      {
        title: "Internal",
        items: [
          "Added a machine-readable security contact (/.well-known/security.txt) and updated the security policy (SECURITY.md) to ask that vulnerabilities be reported privately through GitHub rather than in a public issue. Also brought several statements in that document back in line with the current code (the list of browser storage keys, the Content Security Policy notes, and the sharing and Connect AI behaviour). A documentation and process cleanup from the security review; no change to the app itself.",
        ],
      },
    ],
  },
  {
    version: "0.79.21",
    date: "2026-10-24",
    sections: [
      {
        title: "Internal",
        items: [
          "Tightened the app's Content Security Policy (the browser allow-list of where the app may load and send data) by dropping three entries it never uses — an unused database endpoint, external profile-photo images, and a worker type the app doesn't create. A defense-in-depth cleanup from the security review; no change to how the app works and no action needed. Further tightening of the sign-in and cloud-function entries is deferred pending a live cross-browser check.",
        ],
      },
    ],
  },
  {
    version: "0.79.20",
    date: "2026-10-24",
    sections: [
      {
        title: "Fixed",
        items: [
          "A project the app can't load from the cloud — because it was saved by a newer version of SPERT Scheduler, or its data is invalid — no longer disappears without a trace. It now appears in the dashboard's \"could not be loaded\" list with two actions: Export downloads a copy of its raw data so you can recover it, and Delete permanently removes it from the cloud for everyone it's shared with (after a confirmation that says exactly that). Previously an invalid project vanished silently, and a newer-version one was listed with no way to recover or clear it.",
        ],
      },
    ],
  },
  {
    version: "0.79.19",
    date: "2026-10-24",
    sections: [
      {
        title: "Internal",
        items: [
          "Connect AI session hardening from the security review: a connected assistant's edits are now bound to the project the session was opened for. If you switch to a different project, edits meant for the first one are no longer applied to the project you're now viewing — the session starts fresh for the new one instead. No action is needed.",
        ],
      },
    ],
  },
  {
    version: "0.79.18",
    date: "2026-10-24",
    sections: [
      {
        title: "Internal",
        items: [
          "Removed an unused, disabled code path left over from an earlier sharing design — the share-by-email user lookup and its hidden interface variant, both switched off and never run. Deleting it is housekeeping from the security review; sharing works exactly as before and no action is needed.",
        ],
      },
    ],
  },
  {
    version: "0.79.17",
    date: "2026-10-24",
    sections: [
      {
        title: "Fixed",
        items: [
          "A member of a shared project can now leave it: open the project's Sharing section and click \"Leave project\". Owners don't see this option, because an owner leaving would lock everyone out of the project.",
        ],
      },
    ],
  },
  {
    version: "0.79.16",
    date: "2026-10-24",
    sections: [
      {
        title: "Internal",
        items: [
          "Updated this repository's reference copy of the Firestore security rules to match the canonical suite-wide ruleset (v2.6.5). This copy is a test fixture and is never deployed — the deployed rules come from the shared rules repository. No user-facing change and no action needed.",
        ],
      },
    ],
  },
  {
    version: "0.79.15",
    date: "2026-10-24",
    sections: [
      {
        title: "Internal",
        items: [
          "Connect AI consent hardening from the security review: if turning off the AI's Read access ever fails momentarily, the app now keeps your choice (Read stays off) rather than quietly turning it back on next time you connect; the consent dialog now names the project it applies to and states exactly what Read access shares; and the information sent to a connected AI is assembled field-by-field, so a field added in a future update can't be shared without a deliberate change. No action is needed.",
        ],
      },
    ],
  },
  {
    version: "0.79.14",
    date: "2026-10-24",
    sections: [
      {
        title: "Internal",
        items: [
          "Dependency hardening from the security review: react-router-dom updated to 7.18.2, which closes an open-redirect advisory class (the app was not exposed, as it builds its own navigation paths). A pending zod advisory is deferred until its fix clears the project's 60-day dependency-soak window. No action is needed.",
        ],
      },
    ],
  },
  {
    version: "0.79.13",
    date: "2026-10-24",
    sections: [
      {
        title: "Internal",
        items: [
          "Robustness hardening from the security review: a project or activity assigned an unusual internal id — a reserved word such as \"constructor\", or one containing a double-quote character — can no longer crash the project page. Such ids are now handled safely. Your data is unchanged and no action is needed.",
        ],
      },
    ],
  },
  {
    version: "0.79.12",
    date: "2026-10-24",
    sections: [
      {
        title: "Internal",
        items: [
          "CSV-export hardening from the security review: every field in an exported CSV (simulation results and schedule grids) now passes through one shared escaper, so a value that could be read as a spreadsheet formula — such as a user-set random-number seed — is neutralized, and a stray carriage return inside a value can no longer split a row. Your data is unchanged and no action is needed.",
        ],
      },
    ],
  },
  {
    version: "0.79.11",
    date: "2026-10-24",
    sections: [
      {
        title: "Fixed",
        items: [
          "Switching from Cloud to Local storage and clicking Discard now removes this browser's copy of your cloud projects — as the dialog promises — instead of deleting the browser's separate signed-out projects and keeping the cloud copies.",
        ],
      },
      {
        title: "Internal",
        items: [
          "More shared-computer hardening from the security review: signing out (or a different account signing in) now clears any Connect AI session from this browser, so the next person can't inherit a live AI connection or bypass its consent prompt; and some sign-in errors no longer print your email address or sign-in tokens to the browser console.",
        ],
      },
    ],
  },
  {
    version: "0.79.10",
    date: "2026-10-24",
    sections: [
      {
        title: "Internal",
        items: [
          "More hardening from the security review of on-device storage: a single oversized or malformed shared project can no longer stop your other cloud projects from loading, and a project's cached copy is now cleared from this browser when you sign out or when the project is deleted or unshared, rather than being left behind. Your data is unchanged and no action is needed.",
        ],
      },
    ],
  },
  {
    version: "0.79.9",
    date: "2026-10-24",
    sections: [
      {
        title: "Fixed",
        items: [
          "If a project's page ever runs into an error while displaying, you now see a short message with a link back to your projects, instead of the whole app going blank. Your other projects are unaffected.",
          "A change that can't be saved — for example a date left blank, or a value outside the allowed range — is now caught and reported with an on-screen notice, instead of being lost silently or leaving the project unable to open the next time.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Hardening from a security review: cloud projects are no longer trusted to supply saved simulation results (these are always recomputed on your own device), and a project whose stored version number is invalid is now reported when it loads rather than causing the app to hang. Your data is unchanged and no action is needed.",
        ],
      },
    ],
  },
  {
    version: "0.79.8",
    date: "2026-10-23",
    sections: [
      {
        title: "Added",
        items: [
          "A new guide on the About page: bringing a Primavera P6 or Microsoft Project schedule into SPERT® Scheduler. Open P6 & MS Project Import Guide (PDF) shows how to copy a schedule into Excel, shape it for Import Activities from Spreadsheet, add Min and Max, and import a summary of a schedule with thousands of activities.",
        ],
      },
      {
        title: "Internal",
        items: [
          "A test pins the About page's link to the new guide, right after the Connect AI Guide's; the PDF sits in the repository root and in public/, as the Quick Reference Guide does.",
        ],
      },
    ],
  },
  {
    version: "0.79.7",
    date: "2026-10-23",
    sections: [
      {
        title: "Fixed",
        items: [
          "Rearranging the Dashboard in one browser tab no longer hides projects made in another tab. Projects a drag already hid in this browser while you were signed out come back at the end of the Dashboard the next time it loads — beside the copy, if you made one again.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests pin a drag in one tab keeping the projects only another tab shows, the hidden projects returning (only those saved by version 0.45.0 or later), and a project list this version cannot read never being rewritten.",
        ],
      },
    ],
  },
  {
    version: "0.79.6",
    date: "2026-10-23",
    sections: [
      {
        title: "Fixed",
        items: [
          "Import Activities now points to the row your spreadsheet shows, and says what is wrong in plain words. For pasted rows, the first row you paste is row 1; and while an error blocks the import, the list no longer says the rows are ready to import.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests pin each row number — a file's notes, blank rows and header counted, and a paste's rows — and every new message; ten existing tests now expect the new words and row numbers.",
        ],
      },
    ],
  },
  {
    version: "0.79.5",
    date: "2026-10-23",
    sections: [
      {
        title: "Fixed",
        items: [
          "A milestone name that ran past the right edge of the Gantt chart is no longer cut off — on screen and in print it now ends just inside the chart.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests pin a long name at the chart’s end inside the chart on screen and in print, at the default and the largest print font; a name that fits left on its diamond; the diamond and the date left where they were; and a neighbouring name put on the next row when the slid name would overlap it.",
        ],
      },
    ],
  },
  {
    version: "0.79.4",
    date: "2026-10-22",
    sections: [
      {
        title: "Changed",
        items: [
          "Gantt bars whose white labels were hard to read are now a shade darker, in every colour preset, and the labels are white again on every bar, on screen, in copies and in print — 0.79.3 had turned many of them black. The other chart text made easier to read in 0.79.3 stays as it is.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests pin each bar label white and check it against every preset’s bar colours with an independent contrast calculation.",
        ],
      },
    ],
  },
  {
    version: "0.79.3",
    date: "2026-10-22",
    sections: [
      {
        title: "Fixed",
        items: [
          "A Gantt bar’s label is now black or white, whichever stands out more against that bar’s colour — in every colour preset and in colours you choose, on screen, in copies and in print.",
          "Other chart text that was too faint is now darker on white charts and lighter on dark ones: the Gantt chart’s milestone labels and, on a white chart, its Finish Target label; the histogram’s Mean, Buffer and P95 labels; the cumulative distribution chart’s axis titles, P95 label and “Finish by” readout; and the comparison chart’s scenario names, now in grey beside each scenario’s colour.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests check each label’s contrast with an independent calculation, across every colour preset and the colour picker’s swatches.",
        ],
      },
    ],
  },
  {
    version: "0.79.2",
    date: "2026-10-22",
    sections: [
      {
        title: "Fixed",
        items: [
          "Typing a Finish Target date no longer clears it partway through. Deleting part of the date to retype it used to clear the whole date and could switch off the Gantt chart’s Finish Target line; now the date you type is saved when you leave the field, and a date left half-typed is not saved — the field goes back to what it held before.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests pin the field’s typing, clearing and leaving.",
        ],
      },
    ],
  },
  {
    version: "0.79.1",
    date: "2026-10-22",
    sections: [
      {
        title: "Fixed",
        items: [
          "The Gantt chart’s “Target” label is no longer cut off at the top when “Project name” is unticked and the project has no milestones.",
        ],
      },
      {
        title: "Internal",
        items: [
          "A test pins the label inside the chart in that case, and in its usual place when the chart has room above it.",
        ],
      },
    ],
  },
  {
    version: "0.79.0",
    date: "2026-10-22",
    sections: [
      {
        title: "Added",
        items: [
          "Compare shows how much of the first scenario’s schedule buffer a later status update has used. When a later scenario has more activities In Progress or Complete than the first, or more days in their Actual cells, three rows after “Duration w/Buffer” give the buffer days used, the days left and the percent used, on screen and in print; a note under the table names the scenario they are measured against, or says why a cell is blank.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests pin the three rows and their note in the comparison model, on screen and in print.",
        ],
      },
    ],
  },
  {
    version: "0.78.4",
    date: "2026-10-20",
    sections: [
      {
        title: "Changed",
        items: [
          "Compare’s Finish Target row now comes right after Start Date, as on the summary card, on screen and in the printed comparison. In 0.78.3 it sat between “End Date (w/buffer)” and “Duration w/Buffer”, which belong together.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The three tests that pin the row’s place, and its breakage spec, now expect it after Start Date.",
        ],
      },
    ],
  },
  {
    version: "0.78.3",
    date: "2026-10-20",
    sections: [
      {
        title: "Added",
        items: [
          "Compare shows each scenario’s Finish Target date, in a row below “End Date (w/buffer)”, on screen and in the printed comparison.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests pin the new row on screen, in print and in the comparison model.",
        ],
      },
    ],
  },
  {
    version: "0.78.2",
    date: "2026-10-19",
    sections: [
      {
        title: "Changed",
        items: [
          "A “Finish by” date’s label on the Cumulative Distribution chart stays at the top of the chart, unless the date is at or past the middle of the chart’s range and the scenario’s Project target is P96 or higher. In 0.78.1, the label of every date at or past the middle moved to the bottom of the chart, just above the x-axis. It now stays at the top, to the left of its line, where it was before 0.78.1. It still moves to the bottom when the Project target is P96 or higher, where at the top it could sit on the project target line’s label.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Two tests now expect the label at the top for a Project target of P95, and three more pin its place at P96 and P99.",
        ],
      },
    ],
  },
  {
    version: "0.78.1",
    date: "2026-10-19",
    sections: [
      {
        title: "Fixed",
        items: [
          "The Cumulative Distribution chart no longer cuts off its labels at its edges. The label on the project target line — for example “P95 = 145.3 days” — ran past the chart’s right edge, so only “P95” showed; it now ends at the right end of its line, inside the chart. The label for a “Finish by” date was drawn to the left of its line, so an early date lost its first characters — “3% by …” for “23% by …”; it is now drawn on the side of the line nearer the middle of the chart, at the top for a date in the first half of the chart’s range and at the bottom for a later one. On a very narrow chart a label can still be cut.",
        ],
      },
      {
        title: "Internal",
        items: [
          "A test renders the chart and pins where each label is drawn beside its line.",
        ],
      },
    ],
  },
  {
    version: "0.78.0",
    date: "2026-10-19",
    sections: [
      {
        title: "Changed",
        items: [
          "Each scenario now keeps its own Finish Target date. Before, a project had one Finish Target date, shared by all its scenarios: setting it in one scenario changed it in every other, a locked one included. The first time this version opens a project, each of its scenarios takes the date the project had, or none if it had none, so each scenario shows the same date as before. A new scenario made from another starts with that scenario’s date; one that Import Activities adds to a project starts with none. Whether the Gantt chart shows the Finish Target is still one choice for the whole project, and clearing a date turns it off only when no scenario of the project has a date left. In a scenario with no date, pointing at the Gantt chart’s greyed Finish Target box now says to set that scenario’s date in the summary card, or, in a locked scenario, to unlock the scenario first.",
          "Reload every SPERT Scheduler tab that was open before this update. This release saves projects in a new format (schema version 25), which an older version cannot open. With cloud storage, a tab still running an older version stops showing a project once this version has saved it — after you change the project here, for example — rather than risk overwriting your changes; reload that tab and the project is back. Without cloud storage, each tab saves a project whole, so the tab that saves it last decides what is kept: a change or a simulation run in a tab still running an older version saves the project in the older format, and if that save is the last, every scenario of the project takes the date that tab held for the project, or none if it held none. When such a tab shows its Dashboard again, it lists a project this version saved last as one it could not load, and rearranging the projects there removes that project from this browser’s list of projects.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "A project upgraded as it loads from cloud storage no longer shows a false “Cloud sync error”. When Scheduler loads a project saved in an older format from cloud storage, it tries to save the project in the current one, and cloud storage can refuse that save. When your projects loaded again during a session — after you accepted an invitation to a shared project — each such refusal could show “Cloud sync error — changes may not have saved. Check your connection.”, though nothing you had changed was lost. Such a refusal is now only logged, and the project is stored in the new format the next time this version saves a change to the project’s contents, if not before.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Fifty-one new tests in four new files. The upgrade is checked on what version 0.77.2 itself saved: four projects written into the tests exactly as its own store and repository stored them in this browser — one of three scenarios, the second made by duplicating the first and the third by duplicating the second, the third locked, its target set, cleared and set again, and a run in each; one with no target ever set; one holding null from a version 14 project that 0.77.2 itself migrated; and one whose target was set and then cleared — with the export file and the cloud documents built from them equal, key for key, to what 0.77.2’s export and cloud driver wrote; and through the whole ladder from versions 14 and 15 (6); on each load path — this browser’s storage and its next save, Import Projects, and the cloud driver’s load of every project, load of one and subscription, against a fake Firestore that applies a save’s list of fields as Firestore does, but none of its rules (6); and after a tab still running 0.77.2 saves the project this version saved, in this browser’s storage and in cloud storage (2). The store’s setter: the scenario it names and no other, what it saves, the lock, the run left in place and one undo entry (7); the Gantt’s one choice, turned off only when no scenario of the project has a date left (4); and the paths that make a scenario, the copy of a locked scenario included (7). On the project page, each date set through the summary card’s date field: each scenario keeping its own through a switch, a reload and an export and import (3); the card’s date and colour, the Gantt’s line, the printed summary’s row and the printed Gantt’s line following the active scenario, each line read against a milestone dated the same day, and a run kept when a date is set (2); the Gantt’s Finish Target box, and its tooltip where the scenario has no date, locked or not (4); and a locked scenario and Ctrl+Z (3). The save a load makes to upgrade a project in cloud storage, against a fake Firestore that applies the storage rules’ update rule for a project (WI-128): the load of every project tries it for each, and it is refused, logged and reported to no one, at a second load on the same driver too, as at an invitation’s re-fetch; the load of one project names neither of the two internal fields: a viewer’s is still refused, by its role, and reported to no one, and an owner’s is stored in the new format; a document already holding both fields with the same values is stored in the new format as it loads; a change’s refused save is still reported, immediate or debounced; and a change’s save is let through and stored in the new format with each scenario’s date (7). Forty-one fail on the previous version, each at an assertion; the ten that pass on both check what must not change: no scenario of a project without a date gets today’s date; a copy of a scenario with no date, New Project, a scenario added to a project, a scenario Import Activities adds and the sample project start with none; setting a date keeps the scenario’s run; a project of one scenario turns the choice off when its date is cleared, as before; a locked scenario’s date field is disabled; and a change’s refused save is reported.",
          "Existing tests changed to the new format: the Clone Project test’s source now holds its date in its scenario, and the test checks that the copy’s scenario has it — a copy that drops the date still fails it; and the round trip of Beta-PERT rows now expects the file stamped with schema version 25 — a build that does not raise the version still fails it.",
          "A new committed breakage spec breaks the change twenty-eight ways, one at a time, and each breakage fails exactly the checks it names — one to twenty-one of them — including the tempting wrong designs: the upgrade filling only the first scenario, or skipping the locked one; a project with no date giving its scenarios today’s date; the upgrade leaving every scenario empty; the project-level date kept beside the scenarios’ dates; the copy of a locked scenario dropping its date; the setter writing every scenario of the project, as before this change, or dropping the scenario’s run; the inputs of the Finish Target’s colour still naming the project’s date, so that a new date in the same scenario keeps the old colour; the summary card still writing the project’s date; and a scenario added to a project inheriting another scenario’s date. It also breaks the change the two other ways the Gantt’s choice could be turned off, with the box showing the project’s choice where the scenario has no date, and with the box’s tooltip keeping its words from before this change or ignoring the lock. Three of its expected sets were corrected by name after its first run, each with its reason beside it: the step left out of the ladder also fails three existing tests that import an older project; the card still reading the project’s date also fails the two tests that clear a date; and the box still enabled by the project’s date failed nothing — in the test environment a click toggles even a disabled checkbox — so the two box tests now also check that the box is enabled where the scenario has a date. Six of its breakages of the upgrade also fail the cloud driver’s new tests, which read each scenario’s date after the upgrade; one of them — the version not raised — also fails its test of a second load, where no upgrade save is then tried; and three of its other breakages — the setter writing every scenario, the card still writing the project’s date and the box still enabled by the project’s date — also fail the tooltip test; their sets name those tests.",
          "A second new committed breakage spec breaks the quiet handling of the upgrade’s save five ways, one at a time — the load of every project, or the load of one, reporting the refusal again; the load of every project quiet only at a driver’s first load, so that an invitation’s re-fetch reports again; no save reporting a refusal; and a load no longer trying the upgrade’s save at all — and each breakage fails exactly the checks it names, one to seven of them.",
          "The twelve committed breakage specs with lines in the files this change touches are run against it: every one of their straws still finds the line it breaks, exactly once, and every breakage fails the checks it names. One expected set grows by name: in WI-112’s spec, the create gate without the storage mode also holds back a project’s page from loading this browser’s projects, so it now also fails the new test of a scenario’s own date through a reload of the page. Two breakages of WI-62’s spec, and one of WI-26’s, fail one test more than they name, as they did before this change. Every breakage of the other committed specs whose test scope includes the new and changed test files was also run against those files alone: none fails them.",
        ],
      },
    ],
  },
  {
    version: "0.77.2",
    date: "2026-10-17",
    sections: [
      {
        title: "Fixed",
        items: [
          "While your projects load from cloud storage, the Dashboard no longer shows the projects this browser keeps for use without signing in: with nothing yet to show, it says “Loading your projects from cloud storage…”. Before, those projects could be shown in place of your cloud projects while the loading ran — after signing in again in the same tab, too — and, if you had none in cloud storage or the loading failed, they could stay on show, where a change made to one of them was not saved to cloud storage. Before Scheduler has recognised your sign-in, the Dashboard can still show them, as it does while you are signed out.",
          "When Scheduler can’t finish loading your projects from cloud storage, the Dashboard now says so: “Scheduler couldn’t finish loading from cloud storage, so some projects may be missing here. Reload the page to try again.” Before, a failed load showed no message: the Dashboard could say “No projects yet.” or show this browser’s own projects, and when you signed in with an invitation to someone’s project waiting for you, it could say “No projects yet.” under “You now have access to: …”.",
          "A project’s page that can’t show its project while your projects are still loading from cloud storage now says “Loading your projects from cloud storage…”, and after you sign out it no longer suggests that the project may have been deleted. Before, the page could say “This project is no longer available. It may have been deleted or is no longer shared with you.” in both cases; after a sign-out it now says the project isn’t among those this browser can open without signing in, and suggests signing in to cloud storage with the account that has it if it is in cloud storage. When the Dashboard says that Scheduler couldn’t finish loading from cloud storage, a project’s page that can’t show its project says so too, in place of those old words. Before Scheduler has recognised your sign-in, the page can show the signed-out words too. In some cases the page still shows the old words — for example, for a project you create while an invitation to someone else’s project is still loading.",
          "In the rare case that this tab finds a different person signed in without a sign-out between, Scheduler now clears the first person’s projects and settings from this browser, as a sign-out does, before anything of the second person’s is shown. Before, the first person’s projects could stay on show into the second person’s session, and the first person’s settings could be saved to the second person’s account at the next change.",
          "When your account has settings in cloud storage and Scheduler reads them, a setting that isn’t among them now starts from this browser’s copy of your own settings, if it has one, or else from Scheduler’s default — no longer from the settings this browser keeps for use without signing in. Before, such a setting — the holiday calendar, for example — was taken from those settings and saved to your account at your next change. A copy of your settings that this browser kept from an earlier version of Scheduler can already hold such a setting, taken from those settings: it is then used as your own, and saved to your account at your next change. If your account has no settings in cloud storage at all — as when you first use cloud storage — or they can’t be read, Scheduler keeps the settings in use, as before, which can be the settings this browser keeps for use without signing in. A setting you change before your settings have arrived from cloud storage can still be replaced when they do.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Sixty-three new tests in three new files, with the real sign-in, storage and cloud-sync code and the real Dashboard, Settings, Calendar and project page (Firebase and the app’s Firestore driver replaced: each cloud load ended, or failed, by hand; the invitation claim held, so each test decides when its re-fetch starts; and, where the settings are checked, each account’s settings in cloud storage given by the test — the values this version can read answered, the others kept as the app’s driver keeps them — and every preference save recorded with its session and account): what a cloud sign-in shows while its first load runs — after a reload, a sign-in from the signed-out state, a sign-in again in the same tab and a change of user, when the cloud lists no projects, what an effect running at that moment finds, and Settings, the Calendar, a project’s page and the Dashboard opened again while the load runs, with two controls (13); a failed load — the first load and the invitation re-fetch, before and after the first load ends, until a later re-fetch answers, at a sign-out, a new session and a change of user, and from a session that has ended (9); an empty re-fetch answer after the first load listed projects (1); an empty answer from the first load after the invitation re-fetch’s, a control (1); a project’s page whose project is not in the list — while loading, at a cloud sign-in on the page of one of this browser’s signed-out projects, at a change of user and before the sign-in state is known with no one signed in; after a failed load, and after one while a re-fetch still runs; after a sign-out; signed out with local storage chosen; and for a project this browser keeps but cannot read — with two controls (12); a switch to local storage while signed in — while the first load runs, after a failed first load, after one with a project made since, and from a project’s page — with four controls (8); a switch to cloud storage while signed in (2); a change of user — the first user’s settings and this browser’s copy of them, a second account with no settings in cloud storage, the second user’s session itself, local storage chosen, and no preference save at the change (6, and a precondition); and the settings an account with settings in cloud storage takes — after a reload with and without this browser’s copy of them, at a first sign-in and at a sign-in again in the same tab — with five controls (9, and a precondition). Forty-four fail on the previous version; the nineteen that pass on both check what must not change: a cloud sign-in with no signed-out projects in this browser, the Dashboard signed in with local storage chosen, a failed re-fetch from a session that has ended, the empty re-fetch answer’s own exit, an empty first answer keeping the invited project an earlier re-fetch answer brought, a project’s page with everything loaded and with local storage chosen, a switch to local storage after the first load or after an invitation re-fetch answered first leaving the list as it was, a sign-out loading the list once, from this browser’s signed-out storage, the second user’s session, no preference save at a change of user, a setting the account’s cloud settings hold winning over this browser’s copy, a setting they hold in a form this version cannot read written back as it was, an account with no settings in cloud storage starting from the signed-out settings, a failed settings read, and nothing sent to the cloud during the first load — and two preconditions.",
          "Existing tests changed to the new behaviour: the pin on what a cloud sign-in shows while its first load runs, kept so that a change to it is seen, now expects none of this browser’s signed-out projects nor the user’s copy in this browser in the list, and the loading message; WI-112’s focus test now deletes a project the first cloud load could not read, listed while that load’s settings are still loading — this browser’s signed-out project it used is no longer on show during a cloud load — through a new helper that ends the projects part of the load, and the fixture it no longer uses is removed; and the tests of a failed invitation re-fetch (renamed) and of a failed first load now expect the failure message instead of “No projects yet.”. The title of the test of an empty re-fetch answer that comes while the first load still runs no longer says that this browser’s signed-out projects are listed then, since they are not. Comments the change made untrue are corrected: six in the source, two in a test file and two in breakage specs.",
          "A new committed breakage spec breaks the change forty-two ways, one at a time, and each breakage fails exactly the checks it names — one to fourteen of them — including the tempting wrong designs: the clear keyed on the storage mode rather than on the user, run in an ordinary effect, or left out, or keyed on the user alone, which misses a switch to cloud storage while signed in; the user’s own copy in this browser shown during the load; the failure flag set by a load from a session that has ended; “No projects yet.” still shown under the failure message, or the failure message beside the loading message; the first load’s end clearing a re-fetch’s failure, though that load began before the invitation was claimed; a change of user that clears the projects but not the settings, or is run as the sign-out cleanup after the second session has started; the account’s copy of its settings read from the storage in use when the session starts; that copy, or the defaults, applied over the account’s settings in cloud storage; the project page’s loading message keyed on the storage mode alone, its own message about the project in place of the Dashboard’s, or its failure message ahead of its loading message; the first load’s data-loss guard removed as dead code, now that the list is empty when that load begins; and, at a switch to local storage while signed in, the list loaded again at a sign-out too, only once the first load has ended, at every switch, only when the list is empty or when the failure flag is set, or by the Dashboard’s own load keyed on the storage mode. Two of its expected sets were corrected by name after its first run, each with its reason beside it: a change of user that keeps the settings fails one check fewer than first written — an account with settings in cloud storage replaces every setting at its merge — and the copy or the defaults applied over the account’s settings in cloud storage fail two more. Eight of its sets were later extended by name with the tests of the project page’s states and of the switches of storage while signed in, each with its reason beside it.",
          "In the committed breakage specs, the lines this change moved are found again — two in the re-fetch spec and two in WI-118’s spec, where the sign-out’s six clearing steps are now one function — and the expected failures are updated by name with the new tests: the three test titles renamed above, in five places, and ten sets — six in the re-fetch spec, three in the tile-delete spec and one in WI-112’s. Eight sets were then corrected by name from their first run, each with its reason beside it: in the re-fetch spec, one count shared by every session fails two more of the new display tests, through an earlier test whose session ended with a load still running; a failed re-fetch never counted down keeps the failure message from two; and the handle checks keyed on the storage mode, or left out, let a session that has ended say that a load failed; in the tile-delete spec, “No projects yet.” for an empty list, in either form, fails the test that expects the loading message before the failure message, and a failed first load never marked ended keeps the failure message from five; and in WI-112’s spec, the gate without the storage mode, which now also holds back the Dashboard’s own load in local storage, fails fifteen more tests. Nine sets were later extended by name with the tests of the project page’s states and of the switches of storage while signed in — five in the re-fetch spec, three in the tile-delete spec and one in WI-112’s — each with its reason beside it. The header of each of those specs says which of its sets were corrected or extended so.",
        ],
      },
    ],
  },
  {
    version: "0.77.1",
    date: "2026-10-16",
    sections: [
      {
        title: "Fixed",
        items: [
          "Signing out of cloud storage no longer sends Scheduler’s default settings to cloud storage in place of your own. Before, signing out could send the defaults — 10,000 trials, for example — to be saved over your settings while you were still signed in, so the next time you signed in you could find the defaults instead of the settings you had chosen.",
          "After you sign out, the projects and settings this browser keeps for use without signing in come back straight away. Before, when you signed out on the Dashboard or in Settings, that page showed none of the projects — the Dashboard said “No projects yet.” — until you left the page and came back; and this browser’s own settings could be left at Scheduler’s defaults after you signed out, so that a setting changed then — with the theme button, for example — saved the defaults over them. Until a later release changes what a cloud sign-in shows, signing in to cloud storage again after that can show this browser’s projects until your cloud projects arrive — and, if you have none in cloud storage, after that too, until you leave the Dashboard; a change made to one of them then is not saved to cloud storage.",
          "When you sign in to cloud storage with an invitation to someone’s project waiting for you, the Dashboard no longer says “No projects yet.” while that project is still loading: with nothing yet to show, it says “Loading your projects from cloud storage…” until your projects and the invited project have both finished loading, or failed to. If your own projects finish loading before the invited project starts loading, it can still say “No projects yet.” until it does. A known gap remains: once your own projects have loaded and while the invited project is still loading, a project you create — with New Project, Load Sample or a tile’s Clone, for example — is saved to cloud storage but can disappear from Scheduler when the invited project arrives, and its page, if open, then says “This project is no longer available.”; it comes back the next time your projects load from cloud storage, such as when you next open Scheduler or sign in again.",
          "Import Projects’ Choose File is now greyed out for exactly as long as an import would be refused, and the note under it reads “Projects can’t be imported until loading from cloud storage ends.” Before, the note said your cloud projects were still loading even once they were on screen and only your settings were still on their way, and when you signed in with an invitation to someone’s project waiting for you, Choose File could be available while Confirm Import was refused. If you open the file window before the loading begins and choose a file while it is under way, that file is now refused with the same words.",
          "Signing out, or switching to local storage, just after you sign in with an invitation to someone’s project waiting for you no longer lets a late list of your cloud projects take the place of this browser’s own. Before, a list that arrived after you had signed out could take the place of this browser’s list of the projects it keeps for use without signing in: those projects could then no longer be opened, although they were still stored, and the cloud projects in the late list, if any, were shown and stored instead. A list that arrived after a switch to local storage could likewise take the place of the projects this browser keeps for you while you are signed in.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Thirty-two new tests. Thirty-one are in two new files, with the real sign-in, storage and cloud-sync code (Firebase and the app’s Firestore driver replaced: the invitation claim held, so each test decides when its re-fetch starts; each cloud load ended, or failed, by hand; and, where the settings are checked, the user’s settings in the cloud given by the test — none unless it gives some — and every preference save recorded with the sign-in it came from): the Dashboard while the first load and the invitation re-fetch run, whichever ends first, when the re-fetch fails, with no invitation, when the re-fetch answers with no projects while this browser’s signed-out projects are listed, and, in a state built by hand, when the first load’s success callback fails after the load has ended, so that it is ended twice (6); Import Projects’ Choose File, its note and its confirm — with the invited project on screen before the first load has ended, while the settings load, for a file that arrives while it waits, for a file confirmed while a later re-fetch runs, and with the cloud sync’s own gate shut while the projects are loaded, a state built by hand that no control of the app reaches (5); a re-fetch that answers after a sign-out, with projects and with none, or after a switch to local storage, and one that fails or answers after a sign-out, or is still running at it, while the next sign-in loads (6); what a cloud sign-in shows while its first load runs, which this release leaves as it was — a known defect, kept so that a change to it is seen (1); the Dashboard and Settings after a sign-out, the Dashboard after a sign-out with local storage chosen, and the Dashboard after a sign-out when this browser keeps no signed-out projects (4); the settings in use after a sign-out, on the Dashboard and on Settings, and a setting then changed with the theme button (2); and the preference saves at the user’s Sign out, at a second account’s sign-out for out-of-date terms while the first account’s session runs, and at a session ended from outside the app, with four controls (7). The thirty-second checks the sign-out window’s new line. Twenty-two fail on the previous version; the ten that pass on both check what must not change: a sign-in with no invitation loads as before; an empty re-fetch answer still ends its part; a later re-fetch still ends the loading after a first load was ended twice, as it did when one flag marked the data loaded; a re-fetch still running at a sign-out does not hold up the next sign-in; what a cloud sign-in shows is as it was; the Dashboard with no signed-out projects in this browser still says “No projects yet.” after a sign-out; a preference changed while signed in, Reset to defaults and a change after signing in again are still saved to the cloud; and nothing is sent to it in local storage.",
          "Existing tests changed to the new behaviour. In WI-112’s Dashboard tests, with the owner’s approval: the re-fetch ending first now leaves the cloud data unloaded until the first load ends; the empty re-fetch ending first now shows the loading message, with New Project and Load Sample greyed out, instead of an empty Dashboard; and the Import Projects test now has a file refused as it is picked while the first load runs, and a preview confirmed while a later re-fetch runs refused too — with the note’s new words there and in two Import Projects tests, the one for the loaded state now setting both cloud flags. Two tests now expect the file-pick refusal’s new words. And WI-118’s ordinary sign-out control now expects this browser’s signed-out projects back in the project list after the sign-out, and checks, at the moment Firebase is told, that the user’s own projects have already left it. Comments the change made untrue are corrected: ten in the source, two in test files and one in a breakage spec.",
          "A new committed breakage spec breaks the change twenty-three ways, one at a time, and each breakage fails exactly the checks it names — one to ten of them — including the tempting wrong designs: the newest load deciding, one count shared by every sign-in, the session check on the success callback only or keyed on the storage mode, the re-load without that check, made while the storage is still the user’s, made only after a session in cloud storage, or made at every change of user, the note’s words without Choose File’s condition, and the cloud sync ended after the settings are reset. Two more were run once by hand: ending the cloud sync after WI-118’s guard instead of before it fails nothing, because no control of the app reaches the sign-out cleanup with this browser’s signed-out storage on show while a cloud session runs; and ending it on the user’s own Sign out only fails the terms sign-out and the session ended from outside, and nothing else.",
          "In the committed breakage specs, the lines this change moved are found again — two in WI-112’s spec and one in the tile-delete spec — and the expected failures are updated by name: in WI-112’s spec four sets and the two test titles the approved edits renamed, in WI-118’s spec one set, and in the tile-delete spec six sets. The tile-delete spec’s focus breakage had not matched its line since version 0.76.10, so its runs had stopped there; it is found again, and the sets that spec then measured — grown since with WI-112’s tests — are updated as well. Two breakages in WI-112’s spec that now fail no test are moved to its header, as breakages measured by hand that fail nothing. One leaves the empty Dashboard’s New Project and Load Sample Project available — a difference no state the app reaches can show, because with the count the empty Dashboard never says “No projects yet.” while the create gate is shut; the other keys the create gate to the flag the loading message uses, which now differs from the change only while an invitation re-fetch runs after the first load has ended — there it would grey out New Project, in the gap left open for the later sign-in design, so it is pinned neither as wrong nor as right.",
        ],
      },
    ],
  },
  {
    version: "0.77.0",
    date: "2026-10-10",
    sections: [
      {
        title: "Changed",
        items: [
          "The small chart that appears when you hover over an activity’s Distribution now draws the distribution the simulation samples from that activity’s estimate, for all five distributions: from the activity’s own Min, Most Likely and Max, and — for T-Normal, LogNormal and Beta-PERT — its Confidence level, or, for T-Normal and LogNormal, a standard deviation set directly. It is the estimate as entered, before the simulation applies anything else: it does not show the effect of the floor the simulation puts under each trial — with Parkinson’s Law on, as it is by default, every trial shorter than the scheduled duration is raised to it, and with it off only a negative one is raised, to zero — nor, where they are entered, the days an activity in progress has already worked, below which the simulation never samples it, or a complete activity’s actual duration, which the simulation uses instead. Before, T-Normal’s chart was a bell of one fixed width centred on Most Likely, although the simulation centres T-Normal on the PERT mean, (Min + 4 × Most Likely + Max) ÷ 6 — so on an activity of 10 / 12 / 40 days, T-Normal and Beta-PERT both seemed to peak at 12. LogNormal’s chart also peaked at Most Likely — the picture version 0.21.2 chose — although the simulation’s LogNormal peaks elsewhere: on 10 / 30 / 40 days at Medium confidence, at 26.5 days. Neither chart changed with Confidence. Now T-Normal peaks at the PERT mean, and LogNormal at its own peak — or, where that peak lies below Min, as it can when Most Likely is near Min at a low Confidence, at Min, where its chart is cut off — and both change with Confidence, unless a standard deviation was set directly: T-Normal widens as Confidence falls, while LogNormal grows more skewed, its peak moving toward Min, so its chart can look narrower at a lower Confidence. On these two, the blue Most Likely line can sit beside the chart’s peak rather than under it. Uniform’s chart is now drawn at full height, as every chart is drawn up to its own highest point; Triangular’s is unchanged in shape. Where Beta-PERT rises almost straight up from Min or Max, the chart now rises the same way, instead of on a slope.",
          "The chart now shows where a distribution stops: it comes down to the baseline at Min or Max where the distribution ends there — as Beta-PERT, Triangular and Uniform always do — and is cut off where the distribution runs on past them, as T-Normal and LogNormal can: those two can sample a duration shorter than Min or longer than Max.",
          "Hovering over an activity’s Confidence now shows the same chart as hovering over its Distribution, wherever the Confidence cell shows a level rather than a dash; where it shows a dash, its tooltip says why.",
          "While you are still typing a new Min, Most Likely or Max, the chart — like the Duration column — shows the numbers last saved; it redraws once you leave the three cells and the new numbers are saved.",
          "On a planned activity, a green dashed line on the chart marks its scheduled duration — the number in the Duration column, at the scenario’s Activity target — so switching distributions shows why that number moves. It is not drawn on an activity that is in progress or complete — there the chart still shows the estimate as planned, while the simulation, where they are entered, never samples an activity in progress below the days it has already worked and uses a complete activity’s actual duration — or while the schedule cannot be built, when the Duration column shows a dash on every activity. The line marks the Duration as the grid shows it, rounded up to a whole day, so on a short activity it can sit well to the right of the chart’s middle. On a chart that runs from Min to Max, a duration beyond Max, or below Min — possible at a high or a low Activity target, on a T-Normal or LogNormal activity whose standard deviation was set directly, or just beyond a Max that is not a whole number, since the Duration is rounded up — is drawn on that edge of the chart, where switching distributions can leave the line in place while the number moves. The blue dashed line still marks Most Likely — now at full strength instead of faded, so it is easy to see in light mode too — except on Uniform, which does not use it. Where the scheduled duration equals Most Likely — at P50, for instance, on a T-Normal, Beta-PERT or Triangular activity whose Most Likely is a whole number midway between Min and Max — the green line is drawn over the blue.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "Hovering over the Distribution of an out-of-order Beta-PERT activity no longer shows an empty box. An out-of-order activity of any distribution, and a LogNormal activity whose estimates are all zero, now show no chart at all, because no simulation can run until they are fixed; before, T-Normal, LogNormal, Triangular and Uniform drew a chart for them that matched nothing.",
          "A T-Normal or LogNormal activity whose standard deviation was set directly — possible only through a file import or the cloud — is now drawn with that standard deviation, including one whose Min, Most Likely and Max are equal; before, the chart ignored it.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The sparkline’s test file is rewritten: twenty-four tests, all through the real activity row — the curve (15), its card (2), the duration line (6) and the colours of its two dashed lines (1) — every expected number worked out independently, from each distribution’s formula and standard normal quantiles, never by calling the code they check; what the test environment cannot compute — the colours of the two dashed lines, where each hover card sits over its cell, and that it shows only while its cell is hovered — is pinned as the classes checked in a browser. Nineteen fail on the previous version; the five that pass on both check what must not change: Beta-PERT’s own curve, its exact peak at Most Likely, its narrowing with Confidence, that no Beta-PERT chart draws a NaN, and Triangular’s exact triangle. The file’s two tests that pinned the old drawing — where a Most-Likely-equals-Min Beta-PERT starts, and Triangular’s three-point outline — are rewritten to the new one, and the bare chart component is folded into the hover card, which now carries its name. One test comment that described the old drawing is corrected.",
          "A new committed breakage spec breaks the change thirty ways, one at a time, and each breakage fails exactly the checks it names — one to four of them.",
          "The chart’s curve is computed from the distribution the simulation builds from the activity’s estimate, by differencing its cumulative probability, so no distribution’s shape is written out a second time: a change to a distribution, or a new one, is drawn without a change to the chart.",
        ],
      },
    ],
  },
  {
    version: "0.76.11",
    date: "2026-10-10",
    sections: [
      {
        title: "Fixed",
        items: [
          "When Scheduler signs you out because you haven’t accepted the current Terms of Service and Privacy Policy, the projects and settings this browser keeps for use without signing in are no longer erased. That sign-out happens while a remembered sign-in is being checked — for example, on your first visit since the Terms of Service and Privacy Policy changed on October 5, 2026 — and it erased them. Now they stay on the Dashboard and your settings stay as they were, and the projects and settings this browser keeps for you while you are signed in are kept as well. The message that follows now says why: “You were signed out because you haven’t accepted the current Terms of Service and Privacy Policy. Sign in again to review and accept them — your projects are safe.” Before, it said your session had ended and that locally-cached projects were removed. If your session ends some other way while a remembered sign-in is still being checked, the projects and settings this browser keeps for use without signing in are kept too.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Eleven new tests in one new file, with the real sign-in, storage and cloud-sync code (Firebase and the app’s Firestore driver replaced, the terms acceptance on record set by each test, and a sign-out heard by the app only when it changes the user, as with Firebase): the sign-out for out-of-date terms keeps this browser’s signed-out projects and settings — in storage, in memory and on screen — and the user’s own, says why, and keeps both with Local Storage chosen (4); a session that ends while a sign-in is still being checked keeps both and says the session ended (1); a second account signed out that way while another is shown clears only the account on show (1); and when the terms are found out of date only after the session has ended, a later session’s end still says the session ended (1). Four fail on the previous version. The seven that pass on both check what must not change — the user’s own copy is kept, the account on show is still cleared, a later session’s end keeps its words, an acceptance at the current version clears nothing, an ordinary sign-out (in cloud storage, where the test now checks memory too, and with Local Storage chosen) still clears the signed-in user’s own data and keeps this browser’s signed-out projects, and a session ended from outside the app still says what it said before. An existing sign-in test’s note about this path now points to the new file.",
          "A new committed breakage spec breaks the change eleven ways, one at a time, and each breakage fails exactly the checks it names — one to four of them — including the tempting wrong designs: skipping the cleanup in that sign-out, switching to the user’s storage around the cleanup, fixing only the words, and clearing the user’s own copy whenever cloud is the stored choice. One more breakage, run once by hand, fails nothing: it removes a reset that another line also makes.",
        ],
      },
    ],
  },
  {
    version: "0.76.10",
    date: "2026-10-09",
    sections: [
      {
        title: "Fixed",
        items: [
          "Signed in to cloud storage, New Project, Load Sample, a project tile’s Clone button and Settings’ Import Activities are now greyed out from the moment your sign-in has been checked, or you switch to cloud storage, until your projects and settings have finished loading from cloud storage — or the loading has failed — with a note saying why. Before, a project created during that time was never saved to cloud storage, and it disappeared — as soon as your projects arrived (after New Project or Load Sample, the page you were on said “This project is no longer available.”), or otherwise at your next visit. A New Project window opened just before the loading began now says so too and keeps the name you typed: press Create again when the loading has ended. If the sample becomes ready while that loading is still under way, it is not added, and a message says so: press Load Sample again when the loading has ended. While New Project is greyed out, a Delete that leaves no project on the Dashboard, or the Delete of a project that could not be loaded, moves the keyboard focus to the note, which says why — and, if it is still there when the loading ends, on to New Project. Import Projects already waited for that loading; when you sign in just after being invited to someone’s project, its Confirm Import is now refused until that loading has ended, with “Cloud data is still loading. Please wait and try again.”; choose the file again after that. For a moment while your sign-in is being checked (longer on a slow or offline connection), before the loading begins, the buttons are not greyed out yet — even while the Dashboard says it is loading your projects — and a project created then is saved only in this browser: if you already have projects in cloud storage, it disappears when they arrive (its page says “This project is no longer available.”), and you see it again only after you sign out and open the Dashboard again.",
          "The Connect AI panel now has a close button (×) in its title row, as the Share window has, and its Disconnect asks before it ends the AI session. The question says the AI will no longer be able to change the project and the Recent AI activity list will be cleared; Cancel or Esc keeps the session as it was. Closing the panel — with ×, Esc or a click outside it — leaves the AI session running.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Twenty-seven new tests in two new files: with the real sign-in, storage and cloud-sync code (Firebase and the app’s Firestore driver replaced), the controls greyed out while the first cloud load runs and back when it ends — with nothing on screen, with projects on screen before the settings arrive, when an invitation’s re-fetch ends first with projects and with none, when the load fails, and on switching to local storage and back (6); a New Project window and Load Sample already under way when the load begins, and an Import Projects file confirmed after an invitation’s re-fetch but before the load ends (3); Load Sample pressed before a remembered sign-in is recognised, with the Dashboard left before the load begins or during it (2); where the keyboard focus goes, while the controls are greyed out, after a Delete that leaves no project on the Dashboard and after deleting a project that could not be loaded, and where it goes when the loading then ends (2); signing out while a sign-in’s settings are still loading and signing in again, with those settings arriving during the new load, or failing to load then — either way the controls, the loading message and Import’s Choose File stay as they were until the new load ends (2); Settings’ Import Activities into a new project and into an existing one (2); and that nothing is greyed out in local storage, or before a remembered sign-in is recognised (2). On the Connect AI panel, rendered on its own: its close button, Esc and a click outside it (3), the session code it shows (1), and Disconnect’s question with its Cancel, Esc and Disconnect (4). Twenty-two of the twenty-seven fail on the previous version; the five that pass on both check what must not change — local storage, the moment before a remembered sign-in is recognised, closing the panel with Esc or a click outside it, and the session code. The sign-out case needed one guard in the cloud sync: a cloud load abandoned while its settings load can no longer mark the next one as finished.",
          "A new committed breakage spec breaks the change thirty-four ways, one at a time, and each breakage fails exactly the checks it names — one to fifteen of them. Three more breakages, run once by hand, fail nothing: each removes a check that no click can reach, or one that another line backs up. An existing Dashboard test — that the notice after Load Sample stays up for 8 seconds — now has more time than its 15-second wait for the sample, so when no sample arrives it fails at its own check, instead of timing out and leaving its wait running into the tests after it.",
        ],
      },
    ],
  },
  {
    version: "0.76.9",
    date: "2026-10-09",
    sections: [
      {
        title: "Fixed",
        items: [
          "Deleting a project from its Dashboard tile now leaves you on the Dashboard, with the tile gone, and moves the keyboard focus to the project that takes its place — or to the one before it, or, when none is left on the Dashboard, to the New Project button. Before, the Delete button in the confirmation went on to open the deleted project, whose page said “This project is no longer available.”, and its Cancel button, or a click on its text, opened the project too.",
          "Pressing inside a tile’s delete confirmation and moving the pointer no longer drags the tile behind it, which could change the order of your projects.",
          "Signed in to cloud storage, the Dashboard no longer says “No projects yet.” while your projects are loading: with nothing yet to show, it says “Loading your projects from cloud storage…” until the load has finished or failed. For a moment while your sign-in is being checked (longer on a slow or offline connection), before the load begins — and, when you sign in just after being invited to someone’s project, until that project arrives — it can still say “No projects yet.”",
        ],
      },
      {
        title: "Internal",
        items: [
          "Nineteen new tests in three new files: a tile’s confirmation on the real Dashboard — Delete by mouse, Enter and Space, Cancel by mouse and Enter, and a click on its text (6), where the keyboard focus goes after a Delete — to the next tile, to the one before it when the last is deleted, and to New Project when none is left (3), and that the tile’s own name and the tile itself still open the project (1); that a press inside the confirmation does not reach the tile’s drag listener, while a press on the tile does (1); and, with the real sign-in, storage and cloud-sync code, Firebase and the app’s Firestore driver replaced (the sign-in’s profile writes skipped), the Dashboard in local storage, while a remembered sign-in is restored, while the cloud load runs and when it ends with projects, with none, or in failure, after signing out, on switching to local storage and back, and on signing in during the session (8). Sixteen of the nineteen fail on the previous version; the three that pass on both check what must not change — the tile’s name and the tile itself still open the project, an empty Dashboard in local storage says “No projects yet.” at once, and signing out shows no loading message.",
          "A new committed breakage spec breaks the change, and the line a failed cloud load depends on, nine ways in all, one at a time, and each breakage fails exactly the checks it names — one to nine of them.",
        ],
      },
    ],
  },
  {
    version: "0.76.8",
    date: "2026-10-08",
    sections: [
      {
        title: "Fixed",
        items: [
          "The Sensitivity panel now says what its ranking measures — each activity on its own estimates — under each “Sort by” choice. In a scenario that uses dependencies, a note says the ranking does not account for them, so an activity with slack can rank high without moving the finish date, and suggests trying a change in a copy of the scenario. Its ranks now read 1, 2, 3 …, and when the project shows activity numbers each activity carries its number.",
          "When Run is refused because an activity’s estimates need fixing, the line under the Run Simulation button and the message shown when a summary-card link or Compare’s Run is used now give each activity they name its number, as the list above the grid does — when the project shows activity numbers.",
          "Copying a scenario again now offers a new name, such as “Baseline (Copy 2)”, and copying a different scenario offers a name based on that one. The window now starts afresh each time it opens: before, it kept whatever its name box last held — the name it first offered, or one typed into it, even a name a scenario already had — and its “Drop completed activities (reforecast)” box kept its last setting, even after Cancel; that box now starts unticked.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Twenty-four new tests across seven files, one of them new: the Sensitivity panel’s line under each sort, its note with dependencies and without them, its ranks, and its names with the page’s activity numbers and without them (8); the refusal message with numbers, with an activity the numbers do not hold, and without numbers (4); Compare’s Run for another scenario in a project that shows activity numbers (1); the page’s Sensitivity panel with dependencies and numbers and without them, a second copy of the same scenario, and a copy of another scenario (4); the line under the Run button and both summary-card links’ messages, with numbers and without them (2); Compare’s Run for the scenario on screen with numbers (1); and the copy window’s proposed name, and a name typed into it (4). The panel’s five existing tests are given the new required setting, their checks unchanged. Seventeen of the twenty-four fail on the previous version; the seven that pass on both check what must not change — no note without dependencies, names alone and the same messages as before without numbers, the first copy’s name, and a typed name sent as typed.",
          "A new committed breakage spec breaks the change twenty-seven ways, one at a time, and each breakage fails exactly the checks it names — one to six of them. One existing spec’s target is updated for the changed refusal call, and two of its named sets now include the new Compare check.",
        ],
      },
    ],
  },
  {
    version: "0.76.7",
    date: "2026-10-07",
    sections: [
      {
        title: "Fixed",
        items: [
          "A section-header name on the Gantt chart whose colour was too pale to read easily on white is now drawn in a darker shade of that colour, just dark enough to meet the usual contrast standard for text — in light mode, in print, and in a copied image of the chart. The line beside each name keeps its colour, and the chart on screen in dark mode is unchanged.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Twenty-six new tests, in one new file: the shade each of the eight colours the colour picker offers for a section header becomes (8), and that one step less dark would not be enough (8); that the tests’ colour table is exactly the picker’s eight colours, and that each is too pale to read easily on white and already reads on the dark chart (2); a colour that already reads, a colour one step short of reading, an upper-case colour, and a string that is not a colour (4); and the names and lines drawn in light mode, in dark mode, in the light render a copy is taken from, and in print (4). Fifteen fail on the previous version; the eleven that pass on both check the colour table, the one-step-less-dark arithmetic, that the eight are too pale on white and read on the dark chart, and dark mode.",
          "A new committed breakage spec breaks the change twelve ways, one at a time, and each breakage fails exactly the checks it names — one to fourteen of them.",
        ],
      },
    ],
  },
  {
    version: "0.76.6",
    date: "2026-10-06",
    sections: [
      {
        title: "Fixed",
        items: [
          "In dark mode, the copy-image buttons — on the Gantt chart, the histogram and the cumulative probability chart, the percentile table, and the scenario comparison’s table and chart — are now visible. Their icon was drawn in black on the dark header bars.",
          "The green tick shown after a copy is now a deeper green, so it stands out on white as well as on the dark header bars. In light mode the buttons otherwise look as before.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Three new tests, in one new file. One checks that the button sets its own icon colour in both themes and that the idle icon is drawn in it; one, that the spinner shown during a copy is drawn in the same colour and that the tick shown after a successful copy is the new green; one, that the cross shown after a failed copy is red, as before. The first two fail on the previous version; the third passes on both and is there to show what must not change.",
          "A new committed breakage spec breaks the change five ways, one at a time — the dark-mode colour removed, the light-mode colour removed, the tick back to its old green, and a fixed black on the idle icon and on the spinner — and each breakage fails exactly the one check it names.",
        ],
      },
    ],
  },
  {
    version: "0.76.5",
    date: "2026-10-06",
    sections: [
      {
        title: "Fixed",
        items: [
          "“Copy Gantt chart as image” now copies the light chart in dark mode too — the same picture it copies in light mode. Before, a dark-mode copy was a dark chart with a white band along its foot, where the legend’s grey text was hard to read. The chart on screen stays dark.",
          "In dark mode, the scenario comparison’s distribution chart now stays white, like the comparison table above it — on screen and when copied. Before, it was a dark chart inside a white frame.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Nine new tests, and one replaced. Six check the light Gantt copy. Two concern html2canvas, which the light copy rests on: one checks, with the real library, that its copy of an SVG element — the colour attribute, and the style html2canvas writes into the copy — is taken inside its call, so a change the page makes after the call does not reach the copy; the other is that check’s control. One checks that no element inside the comparison chart’s copied region carries a dark-mode class. The replaced test checks that the comparison chart’s axis tick labels stay light in dark mode. Five of the nine new tests fail on the previous version, as do the replaced test and the re-keyed legibility check below.",
          "The legibility check’s exception for the Gantt’s dependency lag label is re-keyed two lines down, where the same label now sits.",
          "Two new committed breakage specs break the change twenty ways, one at a time — sixteen for the light copy, four for the comparison chart — and each breakage fails exactly the checks it names, one to four of them. The full-width copy’s breakage spec is updated for the new code.",
        ],
      },
    ],
  },
  {
    version: "0.76.4",
    date: "2026-10-05",
    sections: [
      {
        title: "Fixed",
        items: [
          "A year label crowded off the Gantt chart’s time axis now moves to a later month, quarter or half-year of the same year when one has room — on screen and in print. Before, it was simply left off, and the axis could name that year nowhere.",
          "A project longer than three months that starts in its year’s last month — or, where a long chart’s time axis is labelled by quarter or half-year, in its last quarter or half-year — now has a label at the start of the time axis naming that year, where there is room for one. Before, the axis’s first label could fall in the following year, and the year the project starts in could be named nowhere on it.",
          "The finish date’s label is kept inside the chart. Near the right edge it moves a few pixels left; the dashed finish line does not move.",
          "In print, the milestone diamonds sit 2 px lower, so a diamond next to the finish date no longer rises into the date’s letters — as on screen.",
          "On screen, hiding the today line no longer takes labels off the time axis with it.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Forty-six new tests, in one new file: the years the time axis names at each of the 104 Monday starts in 2026 and 2027, in twenty-two settings (22); seven charts read whole, on screen and in print (7); properties of the new labelling rule over 2,000 seeded random axes (6); the label at the start of the axis (5); the finish label kept inside the chart (2); the today line hidden and shown (2); and two checks on the new file’s own fixture (2). Forty of them fail on the previous version; the six that pass on both check the fixture and what must not change.",
          "The Gantt parity oracle’s three committed baselines were regenerated deliberately. Nine lines change: the finish label’s position where it now moves left (3), a quarter label that now carries its year (2), and print’s milestone diamonds, 2 px lower (4).",
          "A new committed breakage spec breaks the change eight ways, one at a time; each breakage fails exactly the checks it names — one to twenty-nine of them.",
        ],
      },
    ],
  },
  {
    version: "0.76.3",
    date: "2026-10-05",
    sections: [
      {
        title: "Changed",
        items: [
          "The SPERT® Suite Terms of Service and Privacy Policy have new editions, version 1.3 of each, effective October 5, 2026, and the AI Privacy Notice that covers Connect AI is now version 2.2. If you sign in to use cloud storage, Scheduler asks you to accept the new Terms and Privacy Policy again: the acceptance it had recorded was for the April 5, 2026 editions, and from now on it records the edition you actually accept. Nothing changes if you use Scheduler without signing in.",
          "None of the changes alters what Scheduler collects or does. The documents now describe database backups (daily backups kept for up to 98 days, point-in-time recovery for up to 7 days), that data is stored at rest in the United States, and project sharing and invitation emails. The AI Privacy Notice now says that Connect AI relay data expires seven days after your last activity, or sooner when you disconnect, and that the Read Mode snapshot can be read only by the relay server.",
          "The copies of the Terms and Privacy Policy kept in this project’s repository still held the April 5 editions, three re-issues behind. Both now match the October 5 editions published on spertsuite.com.",
        ],
      },
    ],
  },
  {
    version: "0.76.2",
    date: "2026-10-04",
    sections: [
      {
        title: "Fixed",
        items: [
          "The Sensitivity Analysis panel now shows each activity it ranks with the mean and standard deviation of its own distribution — the one the simulation draws from while the activity is planned. Before, it showed every activity the figures it would have had as a T-Normal activity: right for T-Normal and LogNormal activities, but in general not for Triangular, Uniform or Beta-PERT ones. The panel’s μ (mean), σ (standard deviation), CV and Impact, and its rankings, were all built from those figures. For example, a Triangular activity estimated at 10 / 15 / 30 now shows μ=18.3d and σ=4.2d at every Confidence level; before, its μ read 16.7d.",
          "A T-Normal or LogNormal activity that is still ranked keeps the mean, SD, CV and Impact it showed before. Under “Variance Contribution” its share can still change: each share is of the total, and the total changes when another activity’s SD changes or another activity is left out.",
          "An activity whose estimates are out of order — Min above Most Likely, or Most Likely above Max — is now left out of the panel’s ranking, and so is a LogNormal activity whose estimates are all zero or too small to give it a mean. A line under the panel’s description says how many are left out: “1 activity is left out until its estimates are fixed.”, “2 activities are left out until their estimates are fixed.”, and so on. “Show all … activities” counts only the activities ranked. Before, every activity was ranked, and one whose Max was below its Min could show a negative SD.",
          "As before, the panel does not take account of Parkinson’s Law, of dependencies, or of an activity’s status: a completed activity is ranked from its estimates like any other.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Thirteen new tests, in one new file and one existing one: each distribution type’s own mean and SD, against values worked out by hand (4); agreement with the distribution the simulation builds, for every type at every Confidence level (1); which activities are left out, including every whole-number estimate from 0 to 8 for every type (3); and the panel’s left-out line in the singular and the plural, no line when nothing is left out, a Triangular activity’s own figures, and the panel still showing beside a LogNormal activity too small to have a mean (5). Eleven of them fail on the previous version; the two that pass on both — the T-Normal and LogNormal figures, and no line when nothing is left out — are there to show what must not change.",
          "A new committed breakage spec breaks the changed code six ways, one at a time; each breakage fails exactly the checks it names — two to five of them.",
        ],
      },
    ],
  },
  {
    version: "0.76.1",
    date: "2026-10-04",
    sections: [
      {
        title: "Fixed",
        items: [
          "The published app now shows the validation library’s own messages. SPERT Scheduler checks your data with a validation library. Where a problem is described in that library’s own words, rather than in words SPERT Scheduler supplies, the published app showed “Invalid input” in place of every such message. The difference shows in the details under “Show details” for a project the Projects page could not load, in the errors beside a row when you import activities from a spreadsheet, and in the details when Import Projects refuses a project that fails validation. For example, a project whose first activity’s name is longer than 200 characters now shows “scenarios.0.activities.0.name: Too big: expected string to have <=200 characters” under “Show details”, where it showed “scenarios.0.activities.0.name: Invalid input”. Messages SPERT Scheduler words itself were never affected.",
          "Import Projects now says what is wrong with two kinds of damaged project. An entry in the file’s list of projects that is not a project at all, such as a number, a piece of text or an empty value, is now reported as “Project #1 in this file is not a project.”, numbered by its place in the list. A project saved by an older version of SPERT Scheduler that fails while being updated to this version is now reported as, for example, “Project \"Harbour Upgrade\" could not be updated to this version of SPERT Scheduler.”, with the error beneath it. Before, both were reported as “The file could not be processed.” with a technical error message. As before, the import reports the first project in the file that fails and refuses the whole file: none of its projects is imported.",
        ],
      },
      {
        title: "Internal",
        items: [
          "On the development version only, a project file chosen in Import Projects now reaches its preview; before, the file was read and nothing happened. The published app was not affected.",
          "Six new tests, in one new file and two existing ones: the validation library’s English messages are installed, and installed first (2); a project file reaches its preview and imports when rendered as the development version renders it (1); and the two new refusals, beside a check that a file holding a list where a project belongs is still refused as before (3).",
          "A new committed breakage spec breaks the new behaviour six ways, one at a time; each breakage fails exactly the checks it names — one or two of them.",
        ],
      },
    ],
  },
  {
    version: "0.76.0",
    date: "2026-10-04",
    sections: [
      {
        title: "Changed",
        items: [
          "A copy of a scenario now keeps its source’s seed. That covers every way SPERT Scheduler copies a scenario: Clone on a scenario’s tab; Add Scenario (the + after the tabs), which copies the scenario chosen under “Copy from”; Clone on a project’s tile on the Projects page, for every scenario in the project; and a project imported with “Import as copy”. Before, every copy was given a new seed, so a copy you had not changed could give slightly different results from its source when both were run, and the Compare table could mark either one as the better of the two.",
          "An unchanged copy now gives exactly the same results as its source when both are run, until one of the two is changed. A copy made with “Drop completed activities (reforecast)” is changed as it is made whenever that removes or resets an activity. When you change a copy, the difference between the two comes from your change, not from a different seed.",
          "The New button beside a scenario’s seed still gives that scenario a fresh seed.",
          "Scenarios you already have keep the seeds they have; nothing in a saved project changes.",
          "Loading the sample project now keeps the sample’s own seed.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Four new tests: a cloned project keeps every scenario’s seed; an unchanged copy’s simulation equals its source’s, in sequential mode and in dependency mode, and a fresh seed changes it; and a loaded sample keeps the sample’s seed. Three existing checks that a copy’s seed differs from its source’s now check that it is the same.",
          "A new committed breakage spec breaks the new behaviour two ways, one at a time; each breakage fails exactly the seven checks it names.",
        ],
      },
    ],
  },
  {
    version: "0.75.1",
    date: "2026-10-03",
    sections: [
      {
        title: "Fixed",
        items: [
          "Export, beside a project that could not be loaded, now saves a file that Import Projects can read. When a project cannot be loaded, the Projects page lists it in a box headed “1 project could not be loaded” (or “2 projects …”), with Export and Delete beside it unless a newer version of SPERT Scheduler saved it. Export now puts the project’s stored data inside an export file, exactly as it was stored — nothing repaired, nothing removed — whenever that data can be read as a project, even an invalid one. Before, Export saved such data on its own, and Import Projects refused the file straight away: “Not a SPERT Scheduler export file.”",
          "Import Projects checks that file like any other export file. It refuses the file while the project is still broken, and imports it once what is wrong has been fixed — by hand, in the file, or by a later version of SPERT Scheduler.",
          "A project in that list now leaves it as soon as it is back among your projects, so the list’s Delete can no longer remove a project you have restored. Before, it could stay listed until the Projects page was opened again, and Delete there removed the restored project from this browser.",
          "Stored data that cannot be read as a project — most often what the list calls “Corrupted data” — still saves exactly as it was stored: there is nothing to put inside an export file. A project saved by a newer version of SPERT Scheduler is listed without Export or Delete, as before: it is not damaged, and it loads once the app is updated.",
        ],
      },
      {
        title: "Changed",
        items: [
          "When a project in an import file fails validation, the details now name the field of each problem that belongs to one, as the Projects page’s “Show details” already did — for example “scenarios.0.activities.0.name”, the name of the first activity in the first scenario, counting from 0. Before, they gave each problem without saying where it was.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Twelve new tests: seven for the export file and the import’s details; two for the Export button on the Projects page — one for data put inside an export file, one for data saved as it is; and three for which projects that list shows.",
          "A new committed breakage spec breaks the new behaviour eleven ways, one at a time; each breakage fails exactly the checks it names — between 1 and 7 of them.",
        ],
      },
    ],
  },
  {
    version: "0.75.0",
    date: "2026-10-03",
    sections: [
      {
        title: "Added",
        items: [
          "The Compare table can now run a compared scenario for you. A row under the scenario names holds a Run button under each compared scenario that has no results and can be run. The scenario runs where it is — the tab on screen does not change — with its own number of trials and its own seed, so its numbers are the ones its own Run Simulation button gives. While it runs, “Running...” takes the button’s place; when its results arrive, the button goes. Several scenarios can run at once.",
          "Run is offered only for a scenario that can be run: not for one with validation errors, one with no activities or one whose schedule cannot be calculated, and not for the scenario on screen while one of its estimate cells holds an entry the grid refused.",
          "The Run row is left out of the copied picture of the table, and it never prints.",
          "After you press Run, focus moves to that scenario’s name at the top of its column, and a screen reader announces when the run starts and when its results are in.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "After a page reload, the Compare chart no longer draws a flat line for a scenario whose sample data was not stored. Unless Store full simulation data is on (in Settings), a scenario’s sample data is not stored with it, so after a reload it can keep its percentiles and have nothing to draw a curve from. Compare drew its curve flat along the bottom of the chart instead, and with every compared scenario in that state it showed the chart with no lines in it at all. Now such a scenario draws no curve, and the chart is shown only when at least two compared scenarios have one. The printed comparison draws no flat line either.",
          "The table now offers a Run under such a scenario when it can be run, and the note under the table names it: “Baseline has no curve because its sample data was not stored. Run simulation on Baseline again to restore it.” Running it again restores its sample data; its curve is drawn once at least one other compared scenario has a curve too. The printed comparison prints the sentence too.",
        ],
      },
      {
        title: "Changed",
        items: [
          "The note under the Compare table says “Run simulation on all scenarios for complete comparison data.” only when none of the compared scenarios has results and every one of them can be run. Otherwise it names the scenarios that can be run and have no results — for example, “Run simulation on Baseline (Copy) to add its results to the comparison.” Before, it asked for all scenarios whenever every compared scenario could be run, even beside one that already had results. The printed comparison follows the same rule.",
        ],
      },
      {
        title: "Internal",
        items: [
          "44 new tests, in three new files and three existing ones: the Compare run’s state machine over a stand-in for the simulation (12), the table’s Run row (10), the model’s offer and note, case by case (13), the new sentence (4) and a three-name case for the old one (1), what the copied picture leaves out (1), and three page tests on the real simulation — one runs a scenario from Compare and from its own Run Simulation button, and finds the same numbers.",
          "Two existing tests are updated deliberately: the table’s “all scenarios” test now compares two scenarios without results, and the paper case in the model’s tests now expects the scenario to be named.",
          "A new committed breakage spec breaks the new behaviour thirteen ways, one at a time; each breakage fails exactly the checks it names — between 1 and 12 of them.",
        ],
      },
    ],
  },
  {
    version: "0.74.0",
    date: "2026-10-01",
    sections: [
      {
        title: "Fixed",
        items: [
          "“Treat first row as data and assume default column order” now works on a CSV file with no header row. It reads the file’s own rows again — the rows its preview was built from. Before, for a file, it read the paste box instead: with nothing pasted it did nothing, and with something pasted it previewed that paste in the file’s place. When the paste, read that way, had no errors, it could then be imported instead of the file, with a message saying the import had succeeded. The new scenario takes the file’s name, as it does for a file with a header row.",
          "An import’s start date, and the date in the name a paste is given (“Imported —” and the date), are now your computer’s date, not the date in UTC. Before, they could be a day out for part of each day: in New York, from 8 p.m. in summer time until midnight, they were the next day’s date.",
          "An imported scenario now takes your heuristic preferences — Enable Heuristic by Default, Min % and Max % — as a new project’s scenario does. Before, it always started with the heuristic off, at 75% and 200%.",
          "Ctrl+Enter (Cmd+Enter on a Mac) no longer imports a preview with no activities in it. It now imports only when the Import Activities button is shown: at least one activity and no errors. Before, a pasted header row with nothing under it could create a project, or add a scenario to one, with no activities.",
          "The preview’s summary line now says “1 activity”, “1 dependency”, “1 error” and “1 warning”, and the message after an import says “Imported 1 activity” — where they said “1 activities”, “1 dependencies”, “1 errors”, “1 warnings” and “Imported 1 activities”.",
          "The preview table’s third column is now headed “Column”. It was headed “Activity”, but it shows the column of the first problem in a row. For an estimate out of order, a LogNormal estimate of 0, 0 and 0, or a name over 200 characters, it showed an internal name — “min”, “mostLikely”, “max” or “name”; it now shows the column’s heading — “Optimistic (Min)”, “Most Likely”, “Pessimistic (Max)” or “Activity Name”.",
          "A message about missing columns now names them by their headings — “Missing required column: Most Likely.”, where it said “mostLikely” — and so does “No recognizable header row found. Missing columns: …”.",
          "The notes at the top of the CSV import template are corrected. The Distribution note gave normal as the default and left out Beta-PERT: a blank cell imports as Triangular, and so does a value the importer does not recognize, such as “T-Normal” — for T-Normal, type normal. The Confidence note said a level matters only for T-Normal and LogNormal and is ignored on Triangular and Uniform rows: Beta-PERT requires one too, and a value the importer does not recognize is an error on any activity row, Triangular and Uniform included. The Type note now says when “Treat first row as data” is offered and what it does with Section rows. The template’s columns and example rows are unchanged.",
        ],
      },
      {
        title: "Changed",
        items: [
          "In a CSV file, a row with more cells than the file has column headings is now refused, with a message that says how to fix it. The usual cause is a cell with a comma in it and no quotes around it — several predecessors typed A3,A4 instead of \"A3,A4\" — which splits the cell in two and moves every cell after it one column to the right. Before, the cell pushed off the end was dropped without a word, and in the template’s columns the second predecessor was lost. A file read with “Treat first row as data” is held to the template’s ten columns.",
          "A column of your own at the right of a CSV file now needs a heading. Without one, it makes every row with a cell in it longer than the headings, and each of those rows is refused; the message says to give the column a heading.",
          "In a CSV file, a Type cell that is not Activity, Section or blank is now refused. In the template’s columns, a split predecessor cell puts its second ID in Type, and when that row’s Type was blank the row is no longer than the headings, so only this check sees it. Before, any Type but Section imported the row as an activity.",
          "Pasted rows are not checked in either way: a paste is split on tabs only, so a comma cannot move a cell.",
          "Where the checks stop: they see a split only by one of those two marks. A split that pushes its second half into a column of your own, without making the row longer than the headings — a Notes column after Predecessors, blank on that row, for example — is still not refused. And the preview may still count a refused row among the activities ready to import; nothing can be imported while any row is refused.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The import screen has its first component tests: ten, for the button, the keyboard shortcut, the plurals, the Column heading, the date and the heuristic preferences. Run against the screen as it was before this release, all ten fail.",
          "New tests for the CSV reader: the two checks, their row numbers and their limits, the 10 MB limit on a file — which no test had reached, and which now sits in the function that reads every file the screen takes — and the default name’s date, at an hour when the local and UTC dates differ.",
          "Four existing assertions that expected internal names in the missing-column messages now expect the headings.",
          "A new committed breakage spec breaks the new behaviour fourteen ways, one at a time; each breakage fails exactly the checks it names — between 1 and 6 of them.",
        ],
      },
    ],
  },
  {
    version: "0.73.3",
    date: "2026-10-01",
    sections: [
      {
        title: "Fixed",
        items: [
          "In the Edit Activity window, a greyed-out Save button now says why it is off. A line beside it gives the reason: “Save needs a name for this activity.”, “Save needs every estimate to be 0 or more.” or “Save needs a date for the scheduling constraint.” It gives one reason at a time: when more than one applies, it names the first of the three in that order, and once that is fixed it names the next, or goes when nothing is left.",
          "A scheduling constraint with a Type but no Date now says so under its Date field: “Choose a date, or click Clear constraint to remove it.” Before, Save turned off and the only explanation was in the prompt raised by pressing Escape or clicking outside the window. Choosing a date, or clicking Clear constraint, removes the message.",
          "When the missing date is what stops Save, the “Discard your changes?” prompt now says the constraint “needs a date”. It used to say “needs both a date and a mode”, but a constraint’s mode is set as soon as its Type is chosen, so the date is the only part that can be missing. The prompt and the line beside Save now give the same reason.",
          "For screen readers, the reason is attached to Save as its description while Save is off, and the empty Date field is marked invalid and linked to its message.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The line beside Save and the prompt take their sentences from one new module, so they cannot disagree. A decision table checks all 32 combinations of an empty name, a negative estimate, and a constraint’s Type, Date and Mode, and that Save is off for exactly the combinations it was off for before.",
          "A new committed breakage spec breaks the new behaviour seven ways, one at a time. Each breakage fails exactly the checks it names — between 1 and 10 of them.",
        ],
      },
    ],
  },
  {
    version: "0.73.2",
    date: "2026-10-01",
    sections: [
      {
        title: "Internal",
        items: [
          "Nothing about the app changed. Deliberate-breakage specs and one new check: no application code, no behaviour, no appearance, no data.",
          "Nine deliberate breakages in four of the committed breakage specs could not run, because the code each one targets had moved or changed. Each now targets the code as it is, and all four specs run clean.",
          "A breakage spec breaks the code on purpose, one breakage at a time, to prove that the checks it names can fail; nothing runs these specs automatically. The tool stops a spec at the first breakage whose target it cannot find, so it reported four of the nine. A read of every target in all 22 specs — 185 breakages — found the rest, and after this change it finds every target exactly once. These are the four specs 0.73.1 left stopping at a changed target.",
          "The Compare table’s “no best without a rival” spec — four breakages. The rule they break, that a row marks no best unless two of its cells have a value, moved unchanged into the comparison model in 0.72.6, and in 0.72.5 the calls two of them rewrite gained a third argument, which scenarios may compete. Those two had not run since 0.72.5, and none of the four since 0.72.6. They now target the new file and the new calls. The flagged-scenario checks added in 0.72.5 rely on the same rule — a flagged scenario does not compete, so a row can be left with one contender — and fail when it is broken, so they are now among the checks each breakage names. The four fail 3, 9, 3 and 3 checks, in each case exactly the checks the breakage names.",
          "The cloud-upload spec — one breakage. It wrote the upload time as a plain number where the server’s timestamp belonged. Since 0.64.9 the upload writes the time as ISO 8601 text and the check asserts that format, so the old breakage no longer described a fault. The new one writes the time as text in another format (“Thu, 01 Oct 2026 14:46:59 GMT”). That still passes the check that the value is text, and fails the one that it is ISO 8601 — the assertion the check’s own comment says matters. All fifteen breakages in the spec are caught.",
          "The Gantt chart geometry spec — one breakage. It made the axis keep every tick label. The function that thins them was rewritten in 0.67.14, and the breakage now does the same thing at its first line. Because the tool stops at the first missing target, the three breakages after it had not run since 0.67.14 either. All eight are caught by the chart’s committed geometry checks.",
          "The simulation output spec — three breakages. Each scales one sampling path’s draws by one part in ten million. The spec was committed on the morning of 2 August, and that afternoon the simulation’s sampling loops were split into functions of their own, moving all three targets: none had run since the day it was written. They now target the three loops where they are, and all three are caught by the pinned simulation output — 2, 9 and 8 failing checks, each one the breakage names.",
          "The bootstrap confidence-interval spec — one breakage survived, and a new check catches it. Reading the interval’s lower bound one place too low in the sorted estimates failed no check: the two exact checks replace the random draws with a constant, so every estimate is equal and which place the bound reads cannot be seen. The new check fills each of 100 resamples with copies of a different sample, so the sorted estimates are exactly 1 to 100 and the lower bound must be 3. The breakage gives 2 and fails it, and only it.",
          "The new check draws its values in descending order on purpose. Another breakage in the spec skips sorting the estimates. Its only catcher ran on real random draws and caught it in 8 of 11 runs; with the estimates arriving as 100 down to 1, it now fails the new check on every run as well. The spec ran twice, all nine breakages caught both times.",
          "The tool and the other seventeen specs are unchanged.",
        ],
      },
    ],
  },
  {
    version: "0.73.1",
    date: "2026-09-30",
    sections: [
      {
        title: "Internal",
        items: [
          "Nothing about the app changed. The script that runs deliberate breakages, and its checks: no application code, no behaviour, no appearance, no data.",
          "The tool that runs deliberate breakages no longer gives up on a run that prints more than a mebibyte, and when a run does overflow it says so instead of blaming the code.",
          "The tool reads each test run’s printed output to find vitest’s summary. It kept at most 1,048,576 bytes of it — Node’s default — and Node counts a run’s two output streams together against that limit. Renaming “T-Normal” in the shared names fails fourteen checks across the whole suite and prints 1,121,581 bytes, so the output was cut off before the summary and the tool stopped with “the mutant almost certainly failed to compile”. Nothing had failed to compile. A passing whole suite already prints 1,005,236 bytes (563,359 on one stream, 441,877 on the other), 43,340 under the limit, so a few more checks would have stopped every whole-suite run at its first step.",
          "The tool now keeps up to 64 MiB, as the mutation-testing script already did. When a run still overflows, it names the buffer as the cause — in the first run, in a breakage’s run, or in the last run that checks everything was put back — and never says the code failed to compile. A run with no summary that did not overflow keeps that message. Three new checks each pair an overflowed run with the same run without the overflow, as its control.",
          "Before the change the “T-Normal” breakage stopped with the compile message; after it, the same breakage runs to a verdict: fourteen failing, exactly the fourteen named before the run, the set 0.72.11 found by hand. Taking the new limit out again brings the overflow back, now reported as an overflow; giving an overflow the compile message again fails all three new checks; and dropping the overflow from the comparison fails the two that go through it.",
          "Every committed breakage spec was rerun — 22 in this project and 2 in SPERT Forecaster, which carries the same tool byte for byte and changes with it in the same pass. None changed its verdict. Here, sixteen run clean and one keeps the survivor it documents. The other five were already not clean before this change, and are left for a fix of their own: one has a breakage that no check catches, and four stop at a breakage whose target text has since changed.",
        ],
      },
    ],
  },
  {
    version: "0.73.0",
    date: "2026-09-30",
    sections: [
      {
        title: "Changed",
        items: [
          "In the bulk toolbar and in the CSV import template, Distribution now comes before Confidence, as it already does in the activity grid, the Edit Activity window, the printed report and the exported schedule.",
          "When you choose Uniform or Triangular in the bulk toolbar, Confidence is greyed out, and any level you had picked in it is dropped, because those distributions do not use a confidence level. Applying the change leaves each activity’s own confidence level as it was. Choose T-Normal, LogNormal or Beta-PERT instead and Confidence is available again, empty.",
          "With no distribution chosen, Confidence stays available: it changes the selected activities that use a confidence level, and on the others it is kept, taking effect if one is later changed to a distribution that uses it.",
          "If you paste rows that have no header row and choose to treat the first row as data, their columns are now read with Distribution before Confidence too — the same order as the template. Rows with a header row, in a file or pasted, are read by their headings, in any order, as before.",
        ],
      },
    ],
  },
  {
    version: "0.72.11",
    date: "2026-09-30",
    sections: [
      {
        title: "Internal",
        items: [
          "Nothing about the app changed. Tests only, and the script that checks them: no application code, no behaviour, no appearance, no data.",
          "Two things the app does had no check of their own, and now each has one.",
          "The printed report’s Activities table. Under Confidence it shows a level for T-Normal, LogNormal and Beta-PERT, and a dash for Triangular and Uniform. That rule is written in the print code itself, and reversing it failed no check anywhere; renaming a distribution failed other parts’ checks but none of print’s. A new check prints one activity of each of the five distributions, each at a different confidence level and with all three statuses among them, and reads every row’s Distribution, Confidence and Status against words written out in the check, never taken from the code it checks. The dashes and the levels sit in one table, so each is the other’s control, and the Triangular and Uniform rows carry levels too — ones that would print if the rule were reversed.",
          "The Clone Scenario window at the limit of fifty scenarios. A project already holding fifty refuses another, with a message saying why. The check for that goes through the + button’s Add Scenario window only, and the Clone Scenario window has its own copy of the refusal: removing it failed no check. The project still refused the fifty-first scenario, because it refuses one on its own, but without a word, so only the message tells the two apart. A new check, on a page with fifty scenario tabs, clicks the first tab’s Clone button, presses Clone in the Clone Scenario window, and checks that the message names the maximum and that the project still holds fifty; before the Clone there is no message, as its control. Like the + button’s check since 0.72.10, it never asks the whole page for a button by role: it finds the tab by its name among the page’s buttons, then the Clone button inside that tab and the window’s button inside the window. It took 0.10–0.15 seconds in the full suite (three runs).",
          "Each gap was proved before its check was written: reversing print’s Confidence rule, and removing the Clone window’s refusal, each failed nothing across the whole suite. Now each fails exactly its new check, and so does rewording the Clone window’s message, which leaves the + button’s check — the same words, in another place — passing. scripts/falsify-spec-missing-tests.mjs breaks the change these three ways. A fourth was run by hand: renaming “T-Normal” in the shared names fails the new print check and the thirteen existing checks that pin the word, exactly the fourteen named before the run. The tool that runs these deliberate breakages cannot report that one: it keeps at most 1,048,576 bytes of a test run’s output, that run writes 1,119,386, and a passing run already writes 1,003,055. That is left for a fix of its own.",
        ],
      },
    ],
  },
  {
    version: "0.72.10",
    date: "2026-09-29",
    sections: [
      {
        title: "Internal",
        items: [
          "Nothing about the app changed. A test only, and the script that checks it: no application code, no behaviour, no appearance, no data.",
          "A release check that ran close to its time limit is now quick. One check confirms that a project already holding the maximum of fifty scenarios refuses a fifty-first, with a message saying why: on a page with fifty scenario tabs it opens the + button’s Add Scenario window, types a name and presses Add. To find the window’s name field and its Add button it searched the whole page — about 1,400 elements, some 280 of them buttons — and those two searches were most of its time: 71–72% when it ran on its own, 84–88% when the whole suite ran together. It took 0.6–0.7 seconds on its own, 1.0–1.3 seconds in the full suite, and up to 5 seconds on a heavily loaded machine, against a 5-second limit: once it ran out, which would have failed a release for no reason in the app. It now searches only the Add Scenario window, where both are: 0.19 seconds on its own and 0.17–0.25 in the full suite (three runs each, before and after), and with the same ten processes hogging the processor, 0.37 seconds where it had taken 2.4. It still opens the same window on the same fifty-scenario page, presses the same button, and checks the same message and that the project still holds fifty. The check was broken on purpose four ways — the page’s limit removed, the message’s words changed, the limit read as “more than fifty”, and the window’s Add button disconnected — and each failed this check and nothing else, across the whole suite, both before and after the change.",
        ],
      },
    ],
  },
  {
    version: "0.72.9",
    date: "2026-09-29",
    sections: [
      {
        title: "Changed",
        items: [
          "Cloning a scenario now puts the copy to the right of the scenario you cloned, not to its left. That holds for Clone Scenario and for the + button’s Add Scenario window, which also copies a scenario — the first one, unless you choose another under “Copy from”. Cloning your first scenario therefore leaves it first — still the bold tab, and, when you compare it, still the first column. Scenarios already in a project keep their order.",
          "In Compare, once three scenarios are ticked, the other boxes are greyed out: three is the most you can compare. Until now a fourth tick was ignored without a word. Untick one of the three and the other boxes can be ticked again at once. A ticked scenario that you delete no longer counts toward the three, so another can be ticked in its place.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "A copied comparison table or percentile table no longer shows a date with a stray space in it (such as 09/21 /2026), and its numbers now line up on the right, as they do on screen. The tables on screen are unchanged.",
          "In dark mode, the Clone Scenario window’s description and its “Drop completed activities” label are readable.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Cloning inserts the copy at its source’s position plus one (it was the source’s own position, since 0.37.0). Both ways to clone go through the one store action, so one change covers them. No migration. Four store tests were rewritten for the new placement (three of them retitled), and they were the only tests the change alone failed.",
          "The Compare limit is one named constant, used by the selection and by the tabs. Each tab’s greyed state is decided by the tab bar and handed to the tab as a plain value, so the tab’s cognitive complexity stays at 15. The greyed box carries the reason as its title, which is also its accessible description; the page’s accessibility tree reads “You can compare up to three scenarios.” for it. The native tooltip itself could not be screen-captured from the session that measured this. The legibility guard’s exception for the tab’s drag handle is re-keyed to the handle’s new line; the handle is unchanged.",
          "A scenario deleted while ticked — by its ✕, by undo, or by a collaborator — used to stay in the Compare selection, and the limit counted it: on 0.72.8 the box of a fourth scenario then refused a tick while only two were ticked. The selection the tabs read is now worked out afresh on every render from the ticks whose scenario still exists, rather than cleaned up afterwards, and a tick or an untick first drops the ticks of scenarios that have gone, so the ticked set never holds more than three. Undoing the delete straight away brings the scenario back ticked; after ticking another in its place, it comes back unticked (both measured). One hook test had pinned the old behaviour — that a gone scenario’s id stays in the selection — and now asserts that it does not.",
          "The copied tables’ gap came from html2canvas, which copies a picture of an element: it measures each run of text in its own copy of the page, where the tables’ digits are all as wide as a 0, then draws it on a canvas that draws a narrow 1 narrow, so a gap opened after it. The copy now makes its own clone of the element use ordinary digit widths before it is drawn, so what is measured is what is drawn. Measured before and after on all six copy buttons, in light and dark: the histogram, the cumulative chart, the Gantt and the comparison’s S-curves copy pixel-for-pixel as before; the comparison table and the percentile table change only in their number columns (the percentile table’s “Duration (days)” heading moves about a third of a pixel as its column narrows).",
          "Dark-mode contrast in the Clone Scenario window, measured on the window’s own background: the description went from 3.03:1 to 5.64:1 and the label from 1.42:1 to 9.96:1 (the New Name label, unchanged, reads 9.96:1 on both). Light mode is unchanged: 4.84:1 and 10.3:1.",
          "Tests: cloning the first, a middle and the last scenario; on the page, Clone Scenario on the first tab leaves it first and bold, with the copy on screen to its right; three ticked greys each unticked box with the reason and leaves a ticked one enabled, with two ticked as the control, in the tab bar and on the page; deleting a ticked scenario frees its place, on the page with the real store (three ticked greys the fourth box, the control; after the delete two are ticked, the fourth box is free and silent, and it takes the tick) and in the hook; the copy’s digit step on a table cell, with the untouched page as the control. scripts/falsify-spec-demo-nits.mjs breaks the change ten ways — the clone back to the left, the grey without its reason, the reason without its grey, the limit read as “more than three”, the limit moved to four, the digit step skipped, the digit step inverted, and a deleted scenario’s tick counted again (by the limit and the tabs, by the tabs only, and by the limit only) — and each fails exactly the tests it names, across the whole suite. One was first predicted to fail two tests and failed four: two earlier copy tests rightly fail too, and the spec says so.",
          "Measured in headless Chrome on the Cloud ERP sample at 1280 × 720, before and after, in light and dark: Clone Scenario on Baseline left the copy first and bold before, and leaves Baseline first and bold now, with the copy to its right, on screen, and second in Compare; with four scenarios and three ticked, the fourth box is greyed and a click on it does nothing, and unticking one enables it again. In light: the + button’s Add Scenario, copying the first scenario, put its scenario first before and second now; and after one of three ticked scenarios is deleted through its ✕, the fourth box, which refused a tick before, now takes it, and the table shows the three.",
        ],
      },
    ],
  },
  {
    version: "0.72.8",
    date: "2026-09-29",
    sections: [
      {
        title: "Internal",
        items: [
          "Nothing about the app changed. A test only: no application code, no behaviour, no appearance, no data.",
          "A slow release check is now fast. One check confirms the symmetry rule — whether Most Likely sits exactly halfway between Min and Max — on about a hundred thousand estimates. It made two assertions per estimate, about two hundred thousand in all, and when the whole suite ran at once it came close to its 5-second time limit: once in 36 runs it ran out, which would have failed a release for no reason in the app. It now checks the same estimates, keeps the first few that break the rule so that a failure still names them, and asserts once. In the full suite it took 1.29–1.41 seconds and now takes 0.04–0.06; on its own, 0.66–0.68 seconds and now 0.024–0.025 (three runs each, before and after). The rule was broken on purpose in three ways — calling every estimate symmetric, calling none with a fraction symmetric, and walking only a sliver of the estimates — and each failed exactly the tests predicted for it, across the whole suite, before the change was kept.",
        ],
      },
    ],
  },
  {
    version: "0.72.7",
    date: "2026-09-29",
    sections: [
      {
        title: "Fixed",
        items: [
          "In Compare, ticking or unticking a scenario’s box no longer switches to that scenario: the one you are working on stays on screen. Until now a click on the box also opened that scenario, so the last box you clicked decided which scenario was on screen, whichever one you had been working on. To switch scenarios, click a scenario’s name, as before. An estimate a cell refused to store — a cleared or negative one — is no longer lost when you tick or untick another scenario’s box. Switching to another scenario and back still discards it and shows the saved number again, as before.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The Compare box on each scenario’s tab now stops its click from reaching the tab, which selects on click — as the tab’s name, lock, clone and delete buttons already do. It used to stop only its change event, which nothing on the tab listens for. A tick no longer records its scenario as the project’s last-opened one.",
          "Tests: the tick in the tab bar (a tick only toggles; the tab’s name, and a click on the tab outside its buttons, still select it), on the page with the real store (the scenario on screen keeps aria-current and its rows while both scenarios are compared), and a refused entry surviving a tick, each with its positive control in the same test. The page tests’ compare() helper now chooses the scenario on screen by its tab, never by the order of the ticks; two of its tests had relied on a tick selecting. jsdom does not turn Space into a click, so the keyboard case was measured in the browser. scripts/falsify-spec-compare-tick.mjs breaks the fix three ways, and each fails exactly the tests it names, across the whole suite.",
          "Measured in headless Chrome on the Cloud ERP sample at 1280 × 720, before and after. In light and dark: after cloning Baseline, choosing Baseline’s tab, turning Compare on and ticking both, the clone was on screen before and Baseline is now, with its own rows and “Scenario: Baseline” in the printout’s header; and Space on the clone’s box unticks and reticks it and leaves Baseline on screen. In light: a -5 typed into a Min survives the clone’s tick, still flagged, and the printout opens with the comparison, then “The rest of this report describes Baseline.”",
        ],
      },
    ],
  },
  {
    version: "0.72.6",
    date: "2026-09-29",
    sections: [
      {
        title: "Fixed",
        items: [
          "A printout made while Compare is showing two or three scenarios now includes the comparison. Until now the printout ignored Compare and described only the scenario on screen. It now carries a “Scenario Comparison” section right after the report’s heading and any error boxes: the comparison table, the notes under it, and the cumulative distribution chart whenever the screen shows it, followed by a line such as “The rest of this report describes Baseline.”, naming the scenario on screen, whose report follows as before. On paper, a flagged scenario’s note lists every one of its flagged activities, where the screen stops at three, and the grey note asking for simulation runs goes by the saved plan, so an estimate a cell refused to store — a cleared or negative one — does not change it, as it can on screen. With Compare off, or only one scenario ticked, no comparison is printed.",
          "A printout of a scenario whose schedule cannot be calculated because of a dependency loop or a calendar problem now says why, at the top of page 1. Until now every date printed as a dash with no reason given, while the page showed a red message. The printout now repeats that message — its heading, what went wrong, and what to check — in a box directly under the report’s heading, whether or not Compare is on.",
          "In the comparison’s cumulative distribution chart, the dashed line now sits at the target, and the chart’s names follow the table’s order, on screen and on paper. The dashed line labelled “P95 target” was drawn at about 98 %, not 95 %, and ran across the axis labels; it now sits at the target on the chart’s own scale, inside the chart. The names under the chart were listed alphabetically; they now follow the table’s columns. Two scenarios with the same name — cloning a scenario twice makes two called “Baseline (Copy)” — drew one of their curves twice; each now draws its own. When the scenarios in the chart have different Project targets, the line shows the first one’s target and the caption now names whose it is, for example “Dashed line: Fast-track's P90 target”.",
          "The advice shown for a calendar error now names the likely cause first. It said “Check your work week settings in Settings.”, but the Settings page never lets the work week be empty, so the calendar errors you are likely to meet come from a typo — an activity estimated at thousands of days, or a date typed decades off. It now reads “Check for an estimate or a date that is far off — a typo such as 9000 days or the year 2062; otherwise check the work week in Settings and your holidays.”, on screen and in print.",
        ],
      },
      {
        title: "Internal",
        items: [
          "One model, two renderers. comparison-model.ts builds what the comparison says — the columns, the rows with their best marks, each flagged scenario’s note, the grey and red notes, and the S-curves with their target and caption — from the compared scenarios, the calendar, the numbering setting, a Run gate and the date formatter. The screen’s table renders it with its markup unchanged (byte-identical before and after in 18 compare states, and the copied table image pixel-identical); the printed section renders it in print-sections.tsx with no Run gate, which is the saved plan, and every flagged row. The sentence builder gains a third surface, compare-print: Compare’s words, every row. Both charts draw from one transform (mergeCdfDatasets), keyed by scenario ID with each line named after its scenario; the legend is ordered by a function returning the column index, because Recharts 3.8.1 sorts it alphabetically by default and sorting by data key would now sort by ID. The dashed line is a ReferenceLine on the plot’s scale.",
          "The printed chart has a fixed size (680 × 300 px), light ticks in either theme, no entrance animation, and no Recharts legend, which sizes itself by measuring the page and reads 0 × 0 inside the hidden report; a plain key in column order shows each curve’s colour and dash pattern (solid, 9 4, 2 3), so a black-and-white printer can tell the curves apart. The section is a block, not the screen’s inline-block, which cannot break across pages: the table and the chart are each kept whole, the notes break between lines, and the title never ends a page (print-comparison-title, break-after: avoid). The printed table’s scenario names wrap instead of widening the page.",
          "PrintScheduleErrorBox prints getScheduleErrorBanner’s own words for a dependency cycle or a calendar error, and nothing for any other error. Page 1’s order is the header, that box, the validation box, the comparison, then the report. The dashed line belongs to the first scenario the chart draws: a first column without results never owns it, and “targets differ” is judged among the drawn curves only. The possessive in the caption is always “’s”, whatever the name ends with.",
          "Four existing tests found the printed copy, which is in the page though hidden on screen, and now look only at the screen: ProjectPage.estimate-validity.test.tsx’s header() helper skips .print-report — two of its tests found two “Fast-track” column headers, and a third found the printed table, which follows the ticks at once while the screen’s waits for the click’s release — and ProjectPage.test.tsx’s banner test finds the screen’s heading, not the printed box’s. A fifth, import-cycle-characterisation.test.ts, pins the new advice word for word; axis-theme.test.tsx passes the chart’s new id and caption.",
          "Left alone, and pre-existing: with three long scenario names, the screen’s chart could reserve room for a two-row legend while showing one row (the plot 219 px tall instead of 237).",
          "Measured in headless Chrome on the Cloud ERP sample, before and after, on real PDFs, one print per fresh browser, in 25 states. The printed comparison matches the screen’s cell for cell and word for word in 13 states, apart from the two ruled differences (every flagged row, and the saved plan’s grey note); the dashed line measures 95.03 % of the plot on paper (90.01 % at a P90 target); a print made from the dark theme, and one made at once after the last click, are pixel-identical to the light, settled one; the chart’s key clears its tick labels by 17 pt, even with three 50-character names; the error box is the first thing under the header in all 8 states that have one. With Compare off or one scenario ticked, and no dependency or calendar error, the printout is pixel-identical to v0.72.5’s apart from the version number. Every task and deliverable still prints exactly once, with no name left alone at a page foot. A printout with the chart grows by one page (11 to 12 for the sample).",
        ],
      },
    ],
  },
  {
    version: "0.72.5",
    date: "2026-09-28",
    sections: [
      {
        title: "Fixed",
        items: [
          "In Compare, a scenario saved with validation errors is now marked “flagged”, is never marked best, and a note under the table says what is wrong with it in the validation summary’s own words. Until now such a scenario could be marked best in green — for example tied with Baseline on “Duration (days)” — with nothing to say that it could not be simulated. Its column now reads “1 flagged” under its name, and the table marks a best only among the scenarios saved without errors. The note under the table names the flagged activities — up to three, then how many more — and says what they stop, for example “It cannot be simulated until this is fixed.” or, when the error is what stops its schedule being calculated, “Its schedule cannot be calculated until this is fixed.”, which replaces the technical error message the table used to show there. An entry a cell refused to store — a cleared or negative estimate — is not saved, so it does not flag the scenario in Compare or in print; it shows on that scenario’s own screen, as before.",
          "The grey note under the comparison table now asks only for simulation runs that can actually start, and is darker, so it is easier to read. It used to ask you to “Run simulation on all scenarios” even when one of them could not be run. Now, when some cannot, it names the ones that can — for example “Run simulation on Baseline to add its results to the comparison.” — and it keeps its old words only when every compared scenario can be run.",
          "A printout of a scenario saved with validation errors now lists them at the top of page 1, in the validation summary’s words, with what they stop. Until now it printed a plan that looked complete or, when an error stopped the schedule, every date and duration as a dash with no reason given.",
          "Where the export buttons, the schedule buffer line and the milestones used to ask for a simulation run that could not start because of validation errors, they now say to fix the errors first. For example, the buffer line now reads “Fix the validation errors, then run the simulation to calculate the schedule buffer”, and “run the simulation” is still the link.",
          "While Compare is open, a click that finishes an edit no longer makes the comparison table change size and move what is under the pointer. Changing an estimate of a simulated scenario clears its results, which can remove the comparison chart, and making or fixing an error adds or removes a note. The table used to change size between the press and the release of the click, so the click could land on something else in a browser that does not hold the page still when something above it changes size. The table now updates once the click has landed.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Compare and print read each scenario’s saved flags through the same two functions the validation summary is built from (parseSavedActivities and deriveEstimateValidity, with no row reports), so a refused cell, which lives in its row and never in the store, marks neither. The table keeps each schedule error’s kind — a dependency cycle, a calendar error, or a flagged row’s estimate, decided in the schedule-error banner’s order — and gives its best-picking helper a list of contenders, so a flagged column displays its values but does not compete; ties, and WI-60’s rule that a best needs a rival, still hold. One sentence builder (flag-sentences.ts) writes both the Compare notes and the print box from the summary’s heading and lines and the banner’s “cannot be calculated”, and its tests pin every sentence word for word. The notes sit in a box that adds no width, so they wrap at the table’s width: a long note had widened the table, and the copied image, to the width of the page. The grey note is text-gray-500, 4.84:1 on white measured on the copied image (it was text-gray-400, 2.60:1). The milestone hint gains a reason, “run-blocked”, checked after “unlisted-target” and before “no-results”; it is computed for display and never stored.",
          "The page holds the table’s scenarios, whether the table is shown at all, and the on-screen scenario’s Run gate while a pointer is down, as it already held the validation summary, the banner and the Gantt chart; the gate is built together with that scenario’s id, so a tab switch during a press cannot give one scenario’s gate to another’s column. The empty list used while the project is missing is now one shared array: holding a new [] made on every render crashed the page into “Too many re-renders”, measured for an unknown project link and for signing out while a project is open.",
          "Two page tests changed how they find things, and why: the printout now repeats the validation summary’s heading at the top of page 1 (hidden on screen, but in the page), so the tests’ summary() helpers skip .print-report, as ProjectPage.test.tsx already does for “Schedule Buffer:”; and the WI-53 test finds the buffer line’s link by its new name, “run the simulation”.",
          "Measured in headless Chrome on the Cloud ERP sample, before and after, in Compare and on real PDFs. Compare’s words, marks and column names match the specified wording in every state; the copied image is 810 px wide in every state (2,428 px before, when the engine’s message showed). With scroll anchoring turned off, two of three clicks that finish an edit missed before and none after, and with the table not held all three missed. A valid scenario prints pixel-identical to v0.72.4 apart from the version number; a flagged one keeps its page count, though its Activities table no longer fits on page 1. Removing each change fails the tests written for it (26 such checks).",
        ],
      },
    ],
  },
  {
    version: "0.72.4",
    date: "2026-09-26",
    sections: [
      {
        title: "Fixed",
        items: [
          "In the printed Tasks and Deliverables lists, an activity’s name is no longer left alone at the bottom of a page, and a list short enough to fit on one page is no longer split across two. The two lists now start right after the section before them instead of on a new page. Each activity’s tasks and deliverables print under a grey row with its name and a count such as (0/2). That row could print by itself at the bottom of a page with its items on the next, and a short list could start at the bottom of one page and finish on the next under no name. Now an activity’s name always has its list under it, and a list that fits on one page is kept on one page. A list too long for one page still continues onto the next page, where its name is not repeated. The two lists used to start on a new page even when the page before had room left, so the sample project’s report is now 11 pages instead of 12.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The Tasks and Deliverables tables now put each activity’s name row and its items in one <tbody> (print-item-group), and the print stylesheet keeps that group whole with break-inside: avoid. Rows were already kept whole, but nothing kept a row with the next. The two sections also drop print-section-keep, as the other four long tables (Activities, Dependencies, Constraints, Descriptions) already do, and their title carries print-item-title with break-after: avoid. Without that rule, a section beginning near the foot of a page left its title there alone: measured by pushing the section down the page in 8 px steps, it happened across a band about 96 px high. Tests render the table and check the grouping, the section and the title, and pin both stylesheet rules. Removing any one change fails exactly the test written for it.",
          "Measured on real PDFs of the Cloud ERP sample (headless Chrome), in light and dark. Before: two activity names printed alone at the bottom of a page, two three-task lists were split across pages, and the Tasks and Deliverables sections each started a new page, leaving about 43% and 30% of the page before them blank. After: none of those, every task and deliverable prints exactly once, and the report is 11 pages instead of 12. The pages before the Tasks section print as before.",
        ],
      },
    ],
  },
  {
    version: "0.72.3",
    date: "2026-09-26",
    sections: [
      {
        title: "Fixed",
        items: [
          "Printing while a banner is showing no longer leaves a blank gap at the top of the first page. The notices that can appear at the top of the screen — the first-visit notice about the Terms of Service, the reminder that your data exists only in this browser, and an invitation to a shared project — never printed, but they still kept their space on the page. With the first two showing, a printout started about an inch down page 1. A printout now starts at the top of the page whether a notice is showing or not, whichever page of the app you print.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The print rule that resets the layout of the containers around the report now skips anything marked no-print directly inside <main>. Its #root selectors carry an ID, so on every property both rules set, they outranked the no-print class: a notice kept only visibility: hidden and printed invisible but as tall as its content. A second rule, meant to hide everything in <main> except the report’s container, is removed: it was added after the reset rule and lost to that rule’s specificity from the day it was written, so it never took effect. A new test builds the page’s shape in the DOM and asks which elements the reset rule matches — not a no-print notice in <main>, and still the report’s own container. Removing the change fails exactly that test.",
          "Measured on real PDFs (headless Chrome), before and after, in light and dark. Before: with both notices showing, page 1 of the Cloud ERP sample’s report started 104 px lower and the Activities table ran onto page 2; with only the storage reminder, 42 px lower. After: a printout made with any notice showing is pixel-identical to one made with none, on all 12 pages; with none showing, nothing changes. The Calendar, Settings, About and Changelog pages print as before, without the gap.",
        ],
      },
    ],
  },
  {
    version: "0.72.2",
    date: "2026-09-26",
    sections: [
      {
        title: "Fixed",
        items: [
          "A notification on screen no longer prints on every page of the report. Messages such as “Seed copied to clipboard” stay on screen for a few seconds after you act. If you clicked Print while one was showing, it printed at the bottom right of every page, over the rows of the tables and over the Gantt chart’s legend. It no longer prints at all.",
          "Printing while the app is in dark mode gives a clean white page. In dark mode the app’s dark background printed too, even with the print dialog’s “Background graphics” turned off: as a thin dark line down the right edge of every page, and as a dark navy band at the top of page 1 whenever a notice was showing at the top of the screen, such as the reminder that your data exists only in this browser. The printed report now comes out the same in dark mode as in light mode.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The notification area now carries the app’s existing no-print class. That works because the notifications are placed directly in the page’s <body>: the print stylesheet’s rules for the containers around the report are ID selectors marked !important, and on the elements they match they outrank no-print. A new test checks both halves — the class, and that the container sits in <body> outside #root.",
          "In print, the containers around the report now have a transparent background, set in the same print rule that already resets their layout. The app shell’s bg-gray-50 / dark:bg-gray-900 had printed under the report because print-color-adjust: exact on every element prints backgrounds whatever the Background graphics setting says. The thin line was not a gap: the shell’s rectangle lay exactly under the report’s white one, the printed page’s edge cut both, and at some zoom levels a sliver of the dark one showed through. The light theme printed the same shapes in near-white gray-50; they are now pure white, and nothing else in a light-mode printout changes. A new test pins the declaration.",
          "Measured on real PDFs of the Cloud ERP sample (12 pages, headless Chrome), before and after. Before: a toast on screen printed on all 12 pages, in both themes, with Background graphics on and off. After: each printout taken with a toast on screen is pixel-identical to the same printout without one, and a dark-mode printout is pixel-identical to a light-mode one. Removing either change fails exactly the test written for it.",
        ],
      },
    ],
  },
  {
    version: "0.72.1",
    date: "2026-09-25",
    sections: [
      {
        title: "Fixed",
        items: [
          "In Compare, a scenario is no longer marked best in a row where it has nothing to be compared against — for example when the other scenario has not been run yet. A scenario that has not been run has no Duration w/Buffer and no Mean, so those cells show a dash. The run scenario’s number in those rows was still shown in green bold as the best, against an empty cell. A row now marks a best only when at least two scenarios have a number in it. A scenario that has not been run still competes on Duration (days), because it has a schedule before it is run: if it is the shortest there, it is still marked. When two scenarios tie for best, both are still marked.",
        ],
      },
      {
        title: "Internal",
        items: [
          "One check in the function that picks each row’s best. A new test compares one run scenario with one that has not been run: neither Duration w/Buffer nor Mean is marked, while in the same render Duration (days), where both have a number, still is, so the test proves it can see a mark. A second compares three scenarios, two of them run: the better run one is still marked and the one not run carries nothing. Against the old code the first failed and the second passed. scripts/falsify-spec-comparison-rival.mjs removes the check, raises it to three, and applies it to one row at a time; each breaks exactly the tests it names.",
        ],
      },
    ],
  },
  {
    version: "0.72.0",
    date: "2026-09-25",
    sections: [
      {
        title: "Added",
        items: [
          "Beta-PERT, a fifth distribution. Beta-PERT stays between Min and Max and peaks exactly at Most Likely. Its spread follows the Confidence level on the Statistical PERT® Beta Edition scale (Medium: SD = range ÷ 6), so its middle value moves as Confidence changes. It is not the fixed PERT formula (O + 4M + P) ÷ 6. It is third in every Distribution list — T-Normal, LogNormal, Beta-PERT, Triangular, Uniform — in the activity grid, the Edit Activity dialog, the bulk-edit toolbar and Settings, where you can also make it the default for new activities. On a Beta-PERT row the Confidence control stays active, because there Confidence is what shapes the curve; hover over the Distribution cell to see the curve drawn at the row’s Confidence.",
          "At the default Medium confidence, Beta-PERT schedules an activity shorter than Triangular does, because it carries less uncertainty. Both curves stay between Min and Max and peak at Most Likely. Triangular’s straight sides carry a lot of weight out toward Min and Max. At Medium, Beta-PERT carries less weight near those extremes, so more of it sits close to Most Likely. An activity estimated at 10 / 12 / 40 days is scheduled at 20 days as Triangular (the default for new activities) and at 16 days as Beta-PERT at Medium. Its 95th percentile moves from 33.5 to 26.6 days. A whole project switched to Beta-PERT comes out shorter for the same reason. At Very low confidence and below, Beta-PERT is the wider of the two.",
          "With less confidence, a Beta-PERT activity’s middle moves toward the far side of its range. Its peak always stays on Most Likely. Lower confidence says there is a good chance the actual duration lands well away from Most Likely, in the larger part of the range. When Most Likely sits near Max, that larger part lies between Most Likely and Min. So the middle of the estimate moves toward Min, and the activity is scheduled shorter: 10 / 38 / 40 days is 38 days at Near certainty and 28 at Guesstimate. On the more common estimate, with Most Likely near Min, the larger part lies toward Max, so less confidence schedules it longer: 10 / 12 / 40 goes from 13 days to 23.",
          "Connect AI can create Beta-PERT activities. Ask your AI chatbot for Beta-PERT and it will set it; it never chooses Beta-PERT by itself. The prompt you copy from the Connect AI panel now defines Beta-PERT, so the chatbot does not mistake it for the textbook PERT formula. This works once the Connect AI service is updated, which follows this release.",
          "Importing activities from a spreadsheet understands Beta-PERT. The Distribution column accepts Beta-PERT, BetaPERT, Beta PERT and betaPert. A Beta-PERT row needs a Confidence level, and if it has none, the message now names Beta-PERT — it used to say T-Normal. The Confidence column also accepts the app’s own spellings “Medium-high” and “Medium-low”, which it used to refuse.",
        ],
      },
      {
        title: "Changed",
        items: [
          "The suggestion dot never appears on a Beta-PERT row — including a row that is Beta-PERT because it is your default distribution: choosing Beta-PERT is choosing a curve.",
          "The suggestion dot says “exactly symmetric” when an estimate is. When it suggests T-Normal for an estimate such as 5 / 10 / 15, it used to call it “roughly symmetric”. It now says “exactly symmetric”, and keeps “roughly symmetric” for estimates that are only close, such as 5 / 10 / 16. The grid rounds what it shows, so a row that reads 5-10-15 but holds 15.4 still says “roughly” — correctly.",
          "The About page describes Beta-PERT, and no longer says that the Confidence level always works through the SPERT Ratio Scale Modifier.",
          "Reload every SPERT Scheduler tab that was open before this update. This release saves projects in a new format (schema version 24). With cloud storage, a tab still running an older version stops showing each project this version has opened, and says the project “was updated with a newer version of SPERT Scheduler” rather than risk overwriting your changes. Nothing is deleted: reload the tab and the project is back.",
          "If a tab has been open since before September 20, reload it before you make Beta-PERT your default distribution. A version from before September 20 cannot cope with a setting it does not recognise, such as Beta-PERT: it resets all your other settings (date format, theme, trial count and the rest) to their defaults, and can save that reset over your settings — with cloud storage, on every device.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "A point estimate on a Triangular or Uniform activity is now greyed even when a standard deviation was set for it directly. Min, Most Likely and Max all equal means the activity has no uncertainty, and the Distribution control shows that in grey. A standard deviation set directly — possible only through a file import or the cloud — kept such a Triangular or Uniform row looking live, although neither distribution uses one. T-Normal and LogNormal, which do use it, are unchanged.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Beta-PERT’s shape is Beta(1 + λp, 1 + λ(1 − p)) on [Min, Max], with p = (Most Likely − Min) ÷ (Max − Min) and λ ≥ 0 solved so the standard deviation equals the level’s: in closed form, as the one non-negative root of a cubic, taken by its trigonometric form with the arccosine’s argument clamped (a Most Likely a hair off-centre, 10 / 20.0000001 / 30, otherwise returns NaN). Each level’s spread is derived from the Beta Edition’s shape parameter, stored by name; Extremely low, which the Beta Edition lacks, takes the mean of Very low’s and Guesstimate’s spread. A symmetric estimate uses the Beta Edition’s own Beta(β, β), and its median is its exact midpoint, so it is never scheduled a day late. Sampling takes one random draw per sample, by the inverse CDF (Halley’s method on the regularized incomplete beta; no new library), so changing one row’s Confidence never reshuffles another row’s draws. Checked against two independent 60-digit references: the worst error over 17,160 quantiles is 5 × 10⁻¹⁵ of the range, and 3.8 × 10⁻¹³ relative in tails down to 10⁻³⁰⁰. An in-progress Beta-PERT activity counts as exhausted at the same 99.99 % point as T-Normal, not at Max. A simulation with every row Beta-PERT takes about five times as long as with T-Normal: about 0.13 s longer at the default 10,000 trials. No existing distribution’s results change (ENGINE_VERSION stays 1.1.1; the four committed oracles are byte-identical). SCHEMA_VERSION 23 → 24, with a relabeling migration.",
        ],
      },
    ],
  },
  {
    version: "0.71.6",
    date: "2026-09-24",
    sections: [
      {
        title: "Fixed",
        items: [
          "“Copy Gantt chart as image” now copies the whole chart. When the chart is wider than its panel — a long project with Fit to window off, which is the default — the copied picture used to hold only the part you could see. With the window 1280 pixels wide, the sample project’s copy stopped partway through “UAT Sign-off” and left out Go-Live, its date, the finish date and the end of the schedule buffer. If you had scrolled the chart sideways, the copy cut off the activity names instead. The picture still looked like a complete chart, so nothing told you anything was missing. The copy now always includes the whole chart, from the first activity name to the finish date, however wide your window is and wherever the chart is scrolled. Nothing on screen changes: the chart scrolls as it did, and Fit to window works as it did. The other copy buttons — the histogram, the cumulative distribution, the percentile table and the scenario comparison — are unchanged.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The shared copy helper gained an option that only the Gantt turns on. With it, html2canvas’s copy of the page — never the page itself — widens the chart’s scrolling panel to its full width before the picture is taken, which also discards the scroll position html2canvas would otherwise reproduce. Measured in Chrome by capturing the image the button hands the clipboard: at windows 1280 and 853 pixels wide, the sample’s copy is now the same picture, byte for byte, where it was two different cut-offs; with Fit to window on, where nothing is hidden, the picture is byte-identical to before; and a copy takes as long as it did, because almost all of that time is html2canvas copying the page, which this does not change. Two other shapes were built and measured: handing html2canvas the chart’s SVG directly fails outright in html2canvas 1.4.1 (“Unable to find element in cloned iframe”), and wrapping the chart in a box sized to it loses the panel’s border from the picture and pushes the legend’s “Date prepared” out of view on screen. Six new tests follow the chain from the Gantt’s button to html2canvas’s copy, and ten deliberate breakages of it, each of which failed exactly the tests predicted for it by name, are kept as a committed falsification spec. The Gantt parity test cannot see any of the three changed files, so it is not coverage for this fix.",
        ],
      },
    ],
  },
  {
    version: "0.71.5",
    date: "2026-09-24",
    sections: [
      {
        title: "Fixed",
        items: [
          "Parkinson’s Law no longer claims its floor is always P50. With Parkinson’s Law on, a simulated activity duration is never less than the activity’s deterministic duration — and that duration is calculated at the scenario’s Activity target, which can be anything from P30 to P95. The toggle’s tooltip on the summary card and its description in Settings both said “the deterministic (P50) duration”, which is true only while the target is P50; at P80 it understated the floor by thirty percentage points. The tooltip now says the duration is set by your Activity target. The Settings line says it is set by the Default Activity Target, because that preference applies to new scenarios. The About page already described it correctly and is unchanged.",
        ],
      },
      {
        title: "Internal",
        items: [
          "A test renders both surfaces, with the summary card at an Activity target of P80, and checks that neither explanation names a fixed percentile and that each names a control the same screen actually has, so renaming that control fails the test rather than leaving the explanation pointing at nothing. Run against the old wording first, both tests failed. A code comment in the histogram that called the deterministic span “P50” was corrected the same way.",
        ],
      },
    ],
  },
  {
    version: "0.71.4",
    date: "2026-09-20",
    sections: [
      {
        title: "Changed",
        items: [
          "“Can any activities run at the same time?” — the prompt you paste into your AI chatbot now asks a question you can answer. Its second setup question used to ask whether your activities have dependencies “or do they just run one after another” — but running one after another is a dependency, so the question offered a choice between a thing and itself. It now asks whether anything can run at the same time as anything else, and spells out what each answer means: one activity at a time, where each starts when the one before it finishes and the durations add up; or a network, where you say what waits for what and anything you have not linked runs in parallel from day one, so the project is as long as its longest chain rather than the sum.",
          "If you choose the network, the chatbot now tells you where the two settings are, because no AI tool can turn either of them on for you. It names the “Dependencies” toggle in the summary panel above the activity list, on the same row as “Parkinson’s Law” — and says it is not the Dependencies panel further down the page, which has no toggle — and the “Turn on Read” button in the Connect AI panel, beside “Permissions: Write”. If you choose one activity at a time, it asks you to confirm “Dependencies” is already off, since with Read Mode off nothing can check that setting for you. Either way it is told not to create dependencies until you have confirmed the network and both settings are on.",
          "The prompt says what Read Mode buys before asking for it. The list of tools that need Read Mode used to open by telling the chatbot to ask you to enable it, without ever saying what it is for. It now explains first: with Read Mode off every write is fire-and-forget, so the chatbot cannot discover ids, cannot confirm a change landed, cannot read your notes and descriptions for context, and cannot touch dependencies at all.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The prompt file now records that it carries two registers. The setup question’s options are a script the chatbot reads out, and inside relayed text “you” addresses the reader rather than the chatbot — an earlier draft said “you cannot set either of these yourself”, which relayed verbatim tells the user they cannot touch their own toggles. Those lines are kept free of second person; the tool sections, which are not relayed, address the chatbot directly. Both control locations were re-derived at source and then confirmed in the running app rather than from the code: the summary panel’s two toggles on one row above the activity list, and a live session reading “Permissions: Write | Turn on Read”. A guard pins the new question’s wording, both locations and the dependency hold; run against the old text first, both of its tests failed while the file’s existing test went on passing, so it is not asserting something that was already true.",
        ],
      },
    ],
  },
  {
    version: "0.71.3",
    date: "2026-09-20",
    sections: [
      {
        title: "Changed",
        items: [
          "The message for estimates in the wrong order is in plain words, and takes you to the activity. When one activity's Min, Most Likely and Max are out of order the schedule cannot be calculated, and the red panel used to quote the internal maths engine, naming the distribution class and its letters: a <= c <= b, got a=9, c=30, b=22. It now names the activity as a link, says what is wrong in the same words the validation summary uses, and shows the three numbers you entered: “#1 Project Mobilization & Governance: Most Likely is above Max. This activity has Min 9, Most Likely 30 and Max 22.” Clicking the activity's name takes you to its row and puts the cursor in it, opening the activity grid first if you had collapsed it. The line below it now tells you what this means for the schedule instead of asking you to check your settings.",
          "That explanation now meets the AA contrast standard in the light theme. It was set in a red that measured 4.36:1 against the panel behind it, below the 4.5:1 the standard asks for at this text size; it is now 5.87:1. The dark theme already passed and is unchanged.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The banner's jump to an activity is the validation summary's own scroll-and-focus, extracted into one helper rather than copied. With the activity grid collapsed the row is still in the document but has a zero-sized box, and scrolling to it and focusing it then do nothing at all, silently, so the reveal has to be flushed synchronously before the row is looked for. The message is built from the flagged activity's own summary messages rather than from the engine's error, which makes it impossible for the two panels to state different rules: on a Uniform activity the engine fails on Min above Max while the summary reports Min above Most Likely, and the stored rule never states the first of those at all. Eight falsification runs — five against the banner's wording, numbers and link, three against the shared jump — each failed exactly the predicted tests by name. A ninth mutation, in the older import-cycle spec, was found to have been aborting that run since the dependency-cycle branch landed in 0.63.0; its needle was repaired, which restored two mutations that had not executed since.",
        ],
      },
    ],
  },
  {
    version: "0.71.2",
    date: "2026-09-19",
    sections: [
      {
        title: "Fixed",
        items: [
          "A setting this version does not recognise no longer resets all your other settings. Until now, if a newer release had saved a preference value this copy could not read — a distribution type added after this copy was built, say — then reading your preferences failed as a whole and every setting reverted to its default: date format, theme, trial count, all of them. With Cloud Storage on, the same read returned nothing at all, and the next preference you changed wrote those defaults over your cloud settings, for every device. Preferences are now read one setting at a time. A setting this version cannot read falls back to its default while you are using this copy; every other setting this version can read is kept exactly as you had it; and the value it could not read is written back untouched when you change something else, so a newer copy still finds it. Changing that setting yourself replaces it, and “Reset to defaults” still clears everything, the values it could not read included. This protects copies built from this release onwards — a copy built before it still resets.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Preferences are parsed per field against their own schema, locally and from Firestore, and the raw values that fail are retained in a namespace-keyed map the cloud driver shares under the same UID, so a reset clears both sides at once. The cloud write stays a whole-document setDoc with no { merge: true }: four optional keys are absent from the defaults, and under a merge they would survive a reset in the cloud and return on the next load. A key this version does not know at all is still dropped rather than written back — the spertscheduler_settings rule validates with keys().hasOnly(...), so one unallowlisted key would make every preferences save for that user fail. Nineteen tests pin the behaviour on both sides with fixtures that cannot pass vacuously, and five falsification runs against the whole suite — the whole-object parse restored, the write-back removed, a reset that keeps the retained values, a save that ignores which keys changed, and unknown keys written back — each failed exactly the predicted tests, by name.",
        ],
      },
    ],
  },
  {
    version: "0.71.1",
    date: "2026-09-19",
    sections: [
      {
        title: "Changed",
        items: [
          "Each line of the validation summary now reads as an error message. It leads with the activity's number, then the name, then what is wrong: “#4 Technical Architecture & Integration Strategy: Min is above Most Likely”. The number is the one the grid shows beside the activity, so a project with “Show Activity IDs” switched off has no number here either. A name too long for the line is shortened with an ellipsis, and the whole of it is on hover; the number is never shortened, and clicking the activity's name still takes you to its row. Until now a long name filled the line and pushed the problem onto a third one.",
          "The two messages for estimates in the wrong order are in plain words. “Min must be <= Most Likely” now reads “Min is above Most Likely”, and “Most Likely must be <= Max” reads “Most Likely is above Max”. They appear in the same five places as before: the validation summary, the red cell's description for screen readers, the Edit Activity dialog, the message the Run link shows when it refuses to run, and the errors the CSV importer reports.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests pin the new line's structure and the new words. The number matches the one the grid shows and disappears with it, an activity with no name keeps its number and stays clickable, and the problem sits outside the button that carries the name — which is what keeps a long name from displacing it. The words themselves are pinned once, at their source, and the fifteen places that quoted the old ones were updated in the same commit. The width itself is a layout property, so it is measured in a browser at 1280 and 853 rather than asserted here.",
        ],
      },
    ],
  },
  {
    version: "0.71.0",
    date: "2026-09-19",
    sections: [
      {
        title: "Added",
        items: [
          "The activity grid can be collapsed, so you no longer have to scroll past every activity to get from the summary card to the charts below it. A bar now heads the grid, with the number of activities in the scenario, such as “Activities (40)”, and the word “Hide”. Click it and everything in the grid below the bar folds away, leaving the bar, which now says “Show”; click it again and the grid comes back. The bar stays on screen either way, so the second click is always there to make. Section headers are not counted in the number. The bar is a button: Tab reaches it, Enter and Space work it, and screen readers are told whether the grid is expanded or collapsed.",
          "A collapsed grid still tells you when activities need attention. While the grid is collapsed, the bar also shows how many activities are flagged, in amber, such as “· 1 flagged”, and the validation summary above it still lists them. Clicking an activity's name in the summary opens the grid and takes you to that activity's row, with the cursor in its name, as it does when the grid is open; in a locked scenario, where names cannot be edited, it scrolls to the row.",
          "Collapsing only hides the grid. A cell you left invalid — cleared, or holding a number the grid would not take — still looks exactly as it did, in red, and your selection and any bulk change you have not yet applied are still there when you open the grid again.",
          "The grid, the Milestones panel and the Dependencies panel remember whether you collapsed them. Each is remembered for each project separately, in this browser, and for the account you are signed in with, if any: signing out forgets it, as it forgets the scenario you last had open, and it is not shared with your other devices or with anyone you share a project with. Every project opens with them expanded until you collapse one. The two panels, shown when Dependencies is on, could already be collapsed, but opened expanded every time. With all three collapsed, only their header rows, and the validation summary when an activity is flagged, stand between the summary card and the Gantt chart.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "Shift+Tab no longer gets stuck in the first activity's name. Until now, Shift+Tab in the name of the first activity in the grid did nothing, so the keyboard could not get from the activities back up out of the grid, to the new bar or to anything above it. It now moves to whatever comes before it, as Shift+Tab does elsewhere; from any later activity's name it still moves to the activity above. Tab from the last activity's last cell still goes to + Add Activity.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests collapse and expand the grid and both panels on the full page, and check what is kept and what is remembered, per project and per signed-in user. They check that a cleared estimate keeps what was typed and its red, that a selection and an unapplied bulk change survive, that the bar's count agrees with the validation summary even when the project changes while a mouse button is held down, that a click in the summary opens the grid before it scrolls, that storage which refuses to save never stops the bar working, and that Shift+Tab leaves the first activity's name. They were shown to fail against deliberately broken versions: the grid removed instead of hidden, hidden with a style class instead of the hidden attribute, a jump that scrolls before it opens the grid, a save without its error handling, a count read live instead of from the summary, a memory that forgets which user it belongs to, and Shift+Tab trapped again.",
        ],
      },
    ],
  },
  {
    version: "0.70.5",
    date: "2026-09-19",
    sections: [
      {
        title: "Fixed",
        items: [
          "The Confidence dropdown in the activity grid opens on the activity's current level. It used to open with the top level, “Near certainty”, highlighted whatever level the activity had, so the arrow keys and Enter started from the top of the list, and the activity's own level could be out of sight below the bottom of the list. The current level is now highlighted each time the dropdown opens, the list scrolls to it, and the arrow keys move up and down from it. As you type in the filter box, the highlight goes to the current level while it still matches what you type, and otherwise to the first match.",
          "In the grid's Confidence dropdown, choosing the level an activity already has no longer counts as an edit. Pressing Enter as soon as the dropdown opens, or clicking the activity's current level, now just closes the dropdown. Until now, choosing the level it already had cleared the simulation results, added a step to Undo and saved the project, as if the level had changed. Choosing a different level works as before.",
          "In the same dropdown, the description under the highlighted level is easier to read in the light theme. It is now a darker grey, which meets the minimum contrast for small text against the blue highlight.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests open the dropdown at several levels, move through it with the arrow keys and the filter box, reopen it after closing it with a filter typed, check that opening it, and opening it again on the same level, asks for the highlighted level to be brought into view, check which grey each description uses, and check that choosing the activity's current level saves nothing while choosing another still saves and can be undone. They were shown to fail when opening puts the highlight back on the top level, when typing puts it back on the first match, when the list scrolls only as the highlight moves and not when the dropdown opens, when choosing the current level saves again, and when the highlighted level's description loses its darker grey.",
        ],
      },
    ],
  },
  {
    version: "0.70.4",
    date: "2026-09-19",
    sections: [
      {
        title: "Fixed",
        items: [
          "A click on the Gantt lands even when it also finishes an estimate you were typing. Clicking a bar while an estimate was still being typed saves that estimate, if it can be saved, at the moment you press, before the click completes. Until now that could lose the click: saving the estimate could move or redraw the bars under the pointer, and when the schedule could not be calculated with the new estimate, the whole Gantt disappeared before the click finished. Nothing opened. The Gantt now stays as it was until the click has landed, so Edit Activity opens for the bar you clicked, and then the Gantt updates, or is removed if the schedule cannot be calculated. Version 0.69.0 kept such a click from being lost in the grid and above it, but not on the Gantt.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests press on the page, save an estimate mid-press, and check the Gantt, its bars, its buffer row, the Milestones panel and the summary card's schedule buffer before and after the release. They were shown to fail when each value held through a press is read live again.",
        ],
      },
    ],
  },
  {
    version: "0.70.3",
    date: "2026-09-19",
    sections: [
      {
        title: "Fixed",
        items: [
          "A milestone with no result no longer shows as healthy. Until now, a milestone the simulation had not measured showed the same green as one 5 or more working days ahead, wherever it appeared: \u201cOn Track\u201d in the Milestones panel and in print, a green dot on the summary card, and green on the Gantt and the printed Gantt. That covered a project not yet simulated, one whose results an edit had cleared, a milestone with no activities, a milestone in a scenario with Dependencies off, and a Project target the simulation keeps no result for. Such a milestone now shows a grey dash, with no health colour and no word; on the Gantt and the printed Gantt it is drawn in purple, like the legend's Milestone symbol, instead of a health colour.",
          "Hovering over the grey dash says why there is no health, and what to do; screen readers read the same sentence. It reads \u201cRun the simulation to see this milestone's health\u201d, \u201cAssign activities to this milestone before its health can be shown\u201d, \u201cTurn on Dependencies before this milestone's health can be shown\u201d, or \u201cChoose a Project target from the list before this milestone's health can be shown\u201d. Where more than one applies, it names the one to fix first.",
          "The summary card no longer shows \u201cRun simulation\u201d beside each milestone without a result. It was wrong for a milestone with no activities, with Dependencies off, or with a Project target the simulation keeps no result for, where running the simulation does not show its health. The grey dash's hint says what to do instead.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Tests build each case through the same code the app uses, and check the summary card, the Milestones panel, the printed report, the Gantt and the printed Gantt. They were shown to fail when a milestone with no result is made green again, when any one of those five is broken on its own, and when the reasons are checked in the wrong order. The existing check that the two Gantt charts agree does not look at colour, so a new check compares their milestone colours.",
        ],
      },
    ],
  },
  {
    version: "0.70.2",
    date: "2026-09-19",
    sections: [
      {
        title: "Changed",
        items: [
          "The summary card, the Milestones panel and the printed report name a milestone's health with the same three words: On Track, At Risk and Late. Until now each had its own. A milestone with 5 or more working days of slack read “Healthy” in the panel, “✓” on the card and “On Track” in print; one with 0 to 4 read “At Risk”, “⚠” and “Warning”; and one with negative slack read “Over”, “✗ At Risk” and “At Risk”. So “At Risk” meant the amber state in the panel and the red state on the card and in print. It now means amber everywhere, and Late is red.",
          "The summary card shows the word beside its ✓, ⚠ or ✗. Screen readers read the word; the symbol is hidden from them.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "In dark mode, the summary card's milestone symbol and word are readable. They had no colour of their own and showed black on the dark card, a contrast of 1.43:1; they are now light grey, at 9.96:1.",
        ],
      },
      {
        title: "Internal",
        items: [
          "A test checks that the summary card, the Milestones panel and the printed report take their health words from one function, and renders all three for the same milestones. Nothing tested these words before: changing all three moved no test. It was shown to fail against deliberately broken versions — the old words, a surface with its own words again, the card without the word, and the card without its dark-mode colour.",
        ],
      },
    ],
  },
  {
    version: "0.70.1",
    date: "2026-09-19",
    sections: [
      {
        title: "Fixed",
        items: [
          "Save and Cancel no longer scroll out of sight in the Edit Activity dialog. Only its sections scroll now, and the title and the Save and Cancel buttons no longer scroll with them. Until now the whole dialog scrolled, with Save and Cancel at the end, below every section. On a 1280 × 720 screen that put them out of sight when the dialog opened, for every activity in the sample project: the dialog is 612 pixels tall there, and each of the 40 activities needs 684 with only its General section open. A click aimed at a button cut off by the dialog's bottom edge could land outside the dialog, which closes it, or asks about your unsaved changes if there are any.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The Edit Activity dialog no longer logs a warning about a missing description to the browser console when it opens. Its title still names it for screen readers.",
          "Tests pin the dialog's title, Save and Cancel outside the part that scrolls, and were shown to fail against deliberately broken versions — the old layout, and Save and Cancel moved back into the scrolling part. A companion test fails if nothing in the dialog scrolls at all.",
        ],
      },
    ],
  },
  {
    version: "0.70.0",
    date: "2026-09-18",
    sections: [
      {
        title: "Changed",
        items: [
          "An activity's three estimate cells are saved together, when you leave them. Typing in Min, Most Likely or Max, and moving between those three cells with Tab, Shift+Tab or the mouse, no longer saves or checks anything. When you leave the three cells, your changes in them are saved in one step, which one Undo reverts \u2014 apart from a cleared or negative entry, below \u2014 and only then is the activity checked. So typing 11 into the Min of an activity estimated 5 / 10 / 20 and pressing Tab no longer flags it; if you leave the three cells with 11 still above the Most Likely, it is flagged then.",
          "Enter saves the three estimate cells and moves on; Escape puts them back. In Min, Most Likely or Max, Enter leaves the three cells \u2014 which saves them, as above \u2014 and moves to where a Tab out of them would go: to Distribution with the Min/Max heuristic on; otherwise to the Actual cell of an activity that is in progress or complete, and if not, to the next activity's name, or to + Add Activity after the last one. Escape puts all three cells back to their saved values and leaves them, saving nothing. Until now both keys did nothing in an estimate cell, and a value you had tried to cancel with Escape was saved as soon as you left the cell.",
          "A partly typed activity is flagged as soon as you leave its estimate cells. Typing Min 5 into a new activity and clicking elsewhere on the page, outside its three estimate cells, saves 5 / 1 / 1 (with the Min/Max heuristic off, the default), and the activity is now named in the validation summary, with its Min cell red and Run refused. Until now, for such an activity, the summary and the red cell waited until you had visited all three estimates, and only the line under the Run Simulation button said why Run was refused.",
          "A cleared or negative estimate is flagged when you leave the three cells. The cell keeps what you typed, in red, and nothing is saved for it; your other changes in the three cells are saved. Typing an estimate of 0 or more over it and leaving the cells saves that number instead, and Escape in any of the three cells brings back the saved one. An Undo, or a save in the Edit Activity dialog, leaves it flagged.",
          "Typed values win over the Min/Max heuristic. With the heuristic on, changing Most Likely recalculates Min and Max when you leave the three cells, but only the ones you have not typed in since you entered them: typing a Min and then a Most Likely keeps your Min. Until now each cell was saved as you left it, and changing Most Likely recalculated both.",
          "The Keyboard Shortcuts list includes the estimate cells. Enter is now \u201cConfirm a name or estimate edit\u201d, and Escape \u201cCancel a name or estimate edit\u201d.",
        ],
      },
      {
        title: "Notes",
        items: [
          "Switching to another app or window does not count as leaving the estimate cells (checked in Chrome). Nothing is saved or checked, and what you typed is still there when you come back. Closing or reloading the browser tab while the cells hold something you typed loses it, because it was never saved.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The grid no longer reports an activity as still being typed. Nothing is saved while a row's three estimate cells are still being typed in, so the stamp that held such an activity's out-of-order estimates back from the validation summary, the error banner and the red cells is gone. What the grid reports is only an entry it refused.",
          "Tests pin the three cells as one group, and were shown to fail against deliberately broken versions \u2014 among them every blur counted as leaving, an app switch counted as leaving, an Escape whose own blur saves what it cancelled, the heuristic overwriting a typed Min, Enter saving twice, and a save that lands after a scenario switch.",
        ],
      },
    ],
  },
  {
    version: "0.69.0",
    date: "2026-09-18",
    sections: [
      {
        title: "Fixed",
        items: [
          "A project holding an out-of-order estimate opens again. Until now, one activity whose Min was above its Most Likely, or whose Most Likely was above its Max, made the whole project fail to load the next time it was opened \u2014 \u201cThis project is no longer available\u201d in this browser, and from the cloud it simply went missing \u2014 and one mistyped cell in the grid was enough. Such a project now opens, from this browser, from the cloud and from an exported file, and the activity is flagged instead.",
          "The flag comes from the saved estimates, so it is right however they got that way. It is there when the project opens, after an undo, after a save in the Edit Activity dialog, and after a change from a collaborator; and it clears when the estimates are repaired \u2014 by any of those, or by Connect AI, which can repair an activity's estimates but is never allowed to leave them out of order. Before, only typing in the grid could raise or clear it: a repaired activity could stay red with Run disabled, and an activity that arrived out of order \u2014 from the dialog, an undo or a collaborator \u2014 showed nothing at all.",
          "An out-of-order activity is flagged even when a schedule can still be calculated. A T-Normal or LogNormal activity with Min above Most Likely, but not above Max, still produces a schedule, and it could be simulated to a complete plan with nothing on screen to say its estimates were out of order. It is now named in the validation summary, its cell is red, and Run is refused.",
          "A LogNormal activity estimated at 0, 0 and 0 is flagged. It cannot be simulated, and until now it blanked the schedule with nothing on screen to say why. It is now named in the summary, with its Max cell red: \u201cA LogNormal activity needs an estimate above zero\u201d.",
          "Every Run control refuses while an activity is flagged. The two \u201cRun simulation\u201d links in the scenario summary card could start a simulation \u2014 or show the engine's raw error \u2014 while the Run Simulation button was disabled. They now show a message naming the activities to fix. The line under the Run Simulation button now names each activity that stops it and says why, in place of one general sentence that stayed on screen even after the problem had been fixed.",
          "A click that also finishes an estimate is no longer lost. Typing an estimate and then clicking the row's edit pencil or its Delete button commits the estimate on the press \u2014 and when that flagged the activity, the message appearing above the grid moved the grid between the press and the release, so the click landed on something else: the dialog did not open, and Delete asked nothing. The message now appears just after the click. And once the page has been scrolled down, the grid also keeps its place on screen when a message above it appears or disappears, in browsers that support scroll anchoring; at the very top of the page it still moves, after the click.",
          "Two ways to make a project unloadable are closed. A negative estimate is refused: the cell keeps what you typed and turns red, the validation summary says \u201cEnter 0 or more.\u201d, and nothing is saved. And every name is limited to the 200 characters a project can hold \u2014 activity, milestone, section, scenario, project and holiday names, wherever they can be typed \u2014 and a holiday's locale to its 100. A longer one used to be accepted, and a project holding it failed to load.",
          "The Edit Activity dialog warns before you save an out-of-order estimate, and refuses a negative one. It still saves an out-of-order estimate as typed, and the grid flags it, but a line under the estimates now says what is wrong before you save. A negative estimate disables Save and says why. The Estimates section opens by itself when the saved estimates are flagged.",
          "A cleared estimate stays flagged until it is filled in. Clearing one estimate cell and then editing another used to remove the first cell's red and report the activity as fine, while the cell was still empty.",
          "The red estimate cells are announced, not only painted. A screen reader now hears that the cell is invalid, and why.",
        ],
      },
      {
        title: "Notes",
        items: [
          "This release does not change when estimates are checked. Typing 11 into the Min of an activity estimated 5 / 10 / 20 and pressing Tab still flags it at once, because 11 is above the Most Likely of 10 until you reach it. Checking only when you leave the three estimate cells is planned for the next release.",
          "Meanwhile, a new activity that is only partly typed stops Run. Typing Min 5 into a new activity and moving on saves 5 / 1 / 1 (with the Min/Max heuristic off, the default), which cannot be simulated. The validation summary and the red cells wait until you have visited all three estimates, as before, but Run is now disabled while the estimates are out of order, and the line under the Run Simulation button says why. Until now Run looked available and did nothing.",
          "Connect AI still cannot edit a flagged activity until its estimates are repaired. Every change it proposes to such an activity, a rename included, is refused as invalid; a change that repairs the estimates is accepted.",
          "Connect AI is now told that a scenario holding such an activity cannot be scheduled, instead of being given a schedule built on it. That covers an activity whose estimates are out of order and a LogNormal activity at 0, 0 and 0. Before, a scenario like that was reported as fine whenever the activity could still be simulated, so the AI could be refused an edit to an activity it had just been told was fine.",
          "An activity import now reports a LogNormal row estimated at 0, 0 and 0 as an error on its Max column, instead of importing an activity that cannot be simulated. Triangular rows at 0, 0 and 0 and LogNormal rows at 0, 0 and 1 import as before.",
        ],
      },
      {
        title: "Internal",
        items: [
          "One ordering rule and one LogNormal rule, one home each. The project file's load check and the checks on everything you enter now share them, and the two differ in two places only: loading accepts an out-of-order estimate and a LogNormal activity at 0, 0 and 0, so that each can be flagged. The rules for a negative estimate, a name's length and a scheduling constraint still refuse the project at load, as before. No change to the project data format.",
          "Estimate validity is worked out from the saved project, plus two things only the grid can see: a cell holding an entry it refused, and an activity still being typed. What the grid reports is discarded when its activity is deleted or its scenario is left, so a row that comes back \u2014 to that scenario, or with an undo \u2014 starts clean.",
          "A store guard: a change for an activity the scenario no longer holds now changes nothing. It used to discard the scenario's simulation results and clear Redo. No gesture in the app has been found that reaches it; the guard protects every caller.",
          "Tests pin each piece at the page, and were shown to fail against deliberately broken versions \u2014 among them a message that is not held for the click, a Run link that is not refused, a flag that forgets a dialog save, a report that survives its row, and a check that reads what is shown rather than what is saved.",
        ],
      },
    ],
  },
  {
    version: "0.68.1",
    date: "2026-09-18",
    sections: [
      {
        title: "Changed",
        items: [
          "Confidence shows a dash (\u2014) wherever the confidence level cannot affect the activity. That is every Triangular and Uniform activity, which take their shape from the three points alone; a T-Normal or LogNormal activity whose standard deviation was set directly, which nothing in the app does \u2014 it can only arrive in project data from elsewhere; and any other T-Normal or LogNormal activity whose Min equals its Max, where the spread is zero at every confidence level. The level itself is kept, and comes back if the activity changes. On hover the dash says which of the three reasons applies, and in the grid it is named \u201cConfidence: not applicable\u201d for screen readers, rather than naming a level.",
          "A dashed Confidence control is disabled and skipped by Tab. It used to stay live on a T-Normal or LogNormal activity with Min equal to Max, or with its standard deviation set directly \u2014 and with the Min/Max heuristic on, Tab stopped on it and it announced a level that could not change anything.",
          "The Edit Activity dialog shows the same dash, with the same explanations. It follows your edits before you save: switching to Triangular or Uniform, or making Min equal Max, puts the dash in place of the level at once, and a blank Min or Max never does.",
          "In the activity grid and the Edit Activity dialog, Distribution shows in grey text when Min, Most Likely and Max are equal. With no uncertainty, the distribution does not change that activity's duration, and hovering says so. The dropdown stays usable. In the grid, the small preview curve that appears on hover is not drawn there; in the dialog, the grey follows your edits before you save. Two point estimates are deliberately left in normal text: one whose standard deviation was set directly, which has real spread, and a LogNormal activity estimated at 0, 0 and 0, which cannot be simulated and must not look settled.",
          "A locked activity whose Confidence applies now shows its level on hover. It used to say that Confidence only applies to T-Normal and LogNormal, even on a T-Normal activity.",
        ],
      },
      {
        title: "Notes",
        items: [
          "Print and export are unchanged. They still print and export the level for a T-Normal or LogNormal activity whose Min equals its Max, or whose standard deviation was set directly, while the grid and the dialog show a dash, because the activity importer requires a level for T-Normal and LogNormal rows.",
          "The grey is measured, not chosen from a table. The Distribution dropdown stays usable, so its grey text must reach the 4.5:1 contrast that readable text needs. In both the grid and the dialog it measures 4.84:1 on the light background and 7.00:1 on the dark one. The dark grey is lighter than the obvious choice, which measured only 3.96:1.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Two rules, one home each. Whether a distribution can change an activity's duration, and why a confidence level cannot apply, now live beside the existing Confidence rule, and the grid and the dialog ask them rather than restating them. A fifth copy of the older rule, inside the CSV importer, is recorded and deliberately left as it is.",
          "Tests pin both rules and every screen that shows them. Each rendered grid test sets the row under test beside one that must come out the other way, and those tests fail against the previous release; the dialog's Distribution tests carry controls of their own. The guards were shown to fail against fourteen deliberately broken versions \u2014 among them a dash keyed to the locked state, a blank field read as a zero range, a label that no longer reaches the dialog's dash, and a dialog that reads the saved activity instead of your edits.",
        ],
      },
    ],
  },
  {
    version: "0.68.0",
    date: "2026-09-18",
    sections: [
      {
        title: "Changed",
        items: [
          "The distribution suggestion is judged from the three estimates alone. The small amber dot beside an activity's Distribution dropdown used to take the activity's Confidence level into account, so the same Min, Most Likely and Max could get a different suggestion at a different Confidence \u2014 even on Triangular and Uniform activities, where the grid shows Confidence as not applicable. The suggestion now looks only at where Most Likely sits in the range and how wide the range is for the size of the estimate, using the thresholds the Medium level always used.",
          "The dot now appears for one of two reasons, and its tooltip says which. Either the three numbers fit T-Normal or LogNormal and the activity uses neither that curve nor Uniform \u2014 T-Normal fits when Most Likely sits less than 6% from the middle of the range and the range is not wide, LogNormal when Most Likely sits more than 6% below the middle, but above Min, and the range is wide, \u201cwide\u201d meaning more than one and a half times the estimate's PERT mean \u2014 or the activity uses T-Normal or LogNormal and its numbers contradict that curve's shape, in which case the dot suggests Triangular and says what the contradiction is. When the activity's own curve fits as well, the dot stays quiet: a LogNormal activity whose Most Likely sits more than 6% below the middle of the range, but above Min, shows no dot, because which of the two is better depends on the nature of the uncertainty, and three numbers cannot tell you that.",
          "Uniform is never suggested, and a Uniform activity never shows a dot. Three numbers cannot tell whether a most-likely value is really known, so choosing Uniform is left to you in both directions.",
          "Most Likely equal to Min or Max now suggests Triangular instead of Uniform. Uniform ignores the most-likely value, so accepting it threw away the number you had just entered \u2014 on a Triangular activity estimated at 5 / 20 / 20 it moved the median from 15.6 days to 12.5, more optimistic than your own estimate. Triangular is the only one of the four distributions that can put the peak at the end of the range.",
          "An estimate with no spread gets no suggestion. When Min, Most Likely and Max are equal, every distribution gives that same value \u2014 except LogNormal at zero, which cannot be built at all (see Notes) \u2014 so there is nothing to suggest. A freshly added row whose three estimates all start at 1 no longer carries a dot.",
          "No suggestion is shown for an estimate that is not yet valid, such as one with Min above Most Likely: no curve fits it.",
          "The wording is plainer. The dot's tooltip explains the suggestion in terms of your three numbers and no longer calls any distribution the \u201cbest\u201d. Its accessible name now reads, for example, \u201cChange distribution to Triangular.\u201d",
          "Connect AI's automatic pick also comes from the numbers alone. An activity an AI creates without naming a distribution still gets one automatically. If its three estimates differ, it gets T-Normal, LogNormal or Triangular \u2014 Triangular when Most Likely equals Min or Max. If they are all equal, it gets the scenario's default distribution, the same one \u201c+ Add Activity\u201d uses.",
          "An AI has to ask for Uniform. The app never picks Uniform from the numbers, so for a flat estimate with no distinct most-likely value \u2014 a vendor's quoted lead time, a booked window \u2014 the AI must name Uniform itself. The prompt Connect AI copies for your chatbot now says so, and tells the AI when to choose a distribution rather than leave it to the app.",
          "One AI request is now refused. An activity whose three estimates are all 0, created with no distribution named in a scenario whose default is LogNormal, is skipped as invalid, because LogNormal cannot describe a zero estimate. It used to be created as Uniform.",
        ],
      },
      {
        title: "Notes",
        items: [
          "A known gap, recorded rather than fixed here. A LogNormal activity whose estimates are all 0 leaves the schedule blank, and until now the only thing on screen pointing at it was the amber dot suggesting Uniform. An estimate with no spread no longer gets a suggestion, so for the moment nothing points at that row; switching it to any other distribution still fixes it. Flagging the row directly is filed as follow-up work.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The About page now describes the feature as automatic suggestions.",
          "On the sample project, 6 activities show the dot instead of 10. Six T-Normal activities whose Most Likely sits 33\u201341% of the way into the range are told Triangular. One LogNormal activity, and three T-Normal activities that were flagged only because of their High confidence, no longer show one.",
          "The suggestion's arithmetic is otherwise unchanged, and a test holds it there. It compares the new suggestion with a frozen copy of the previous rule at Medium over more than 350,000 estimates \u2014 whole numbers, estimates in the wrong order, and fractional ones in the shape the Min/Max heuristic writes \u2014 and allows exactly two kinds of difference: no suggestion for an estimate with no spread, and Triangular where Uniform used to be suggested. Where the range is exactly one and a half times the estimate's PERT mean and Most Likely sits inside the range, more than 6% below its middle, the previous rule's answer depends on floating-point rounding; two further tests pin both directions of it, so a tidier-looking rewrite of the thresholds fails. Each new test that guards a change was shown to fail against a deliberately broken version, the previous rule among them, before the change was kept; the rest pin behaviour that did not change.",
        ],
      },
    ],
  },
  {
    version: "0.67.25",
    date: "2026-09-17",
    sections: [
      {
        title: "Internal",
        items: [
          "Nothing about the app changed. A reference copy of the shared security rules only, and only its comments: no application code, no behaviour, no appearance, no data.",
          "The reference-only copy of the Firestore rules is back in step with the canonical one. This project keeps a copy of the suite-wide Firestore security rules for reference. It is never deployed \u2014 the canonical file lives in the landing-page project and is released from there \u2014 but a test reads it from disk, which is why it has to stay in step.",
          "What moved belongs to another app, and it is comments only. Landing-page 2.5.40 documented why the MyScrumBudget project rules keep accepting a project's tile colour, archived flag and dashboard order even though MyScrumBudget 0.42.0 stopped writing them: projects saved by earlier versions still carry those fields, and removing them from the rules first would stop those projects from being overwritten by an upload from local storage and leave the old values impossible to clear. This copies those comment changes across by hand, and nothing else. No rule changed, here or anywhere.",
          "One paragraph in this copy stays deliberately different from the canonical file. This copy's longer explanation of why writing a missing field as null does not help spells out three emulator measurements that the canonical file keeps elsewhere. It is left exactly as it was, with the new dated note added beside it.",
          "Nothing in this app behaves differently. No Scheduler rule, screen, calculation or stored value is touched.",
        ],
      },
    ],
  },
  {
    version: "0.67.24",
    date: "2026-09-15",
    sections: [
      {
        title: "Added",
        items: [
          "The Activity probability dropdown now offers P40 and P30. It previously started at P50, which meant the lowest activity-level target you could pick was the fifty-fifty estimate. P40 and P30 sit below it, letting you build a deterministic schedule on a deliberately optimistic per-activity duration and leave more of the uncertainty to the project buffer. The default is still P50 \u2014 nothing changes unless you choose one of the new values.",
          "The Project probability dropdown is unchanged. It still runs P50 to P99. P40 and P30 are offered for the per-activity target only, in both places it appears: the Activity/Project pair on a scenario's summary card, and the default for new scenarios in Settings.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The two new values were added to the Activity dropdown alone rather than to the shared percentile list that drives the Monte Carlo results table, the CSV and Excel exports and the print report \u2014 widening that list would have added two columns to every one of those surfaces. The activity target does not need an entry there: it is evaluated against each activity's own distribution at whatever probability you pick, and values from 1% to 99% were already accepted by the schema.",
          "Tests pin both halves: that the Activity dropdown now leads with P30, P40, P50, and that the Project dropdown still contains neither. Both were confirmed to fail against the previous list before the change was kept.",
        ],
      },
    ],
  },
  {
    version: "0.67.23",
    date: "2026-09-14",
    sections: [
      {
        title: "Fixed",
        items: [
          "Entering your first estimate no longer shows a schedule error. On a new activity, Min, Most Likely and Max all start at 1. Typing a realistic Min \u2014 say 5 \u2014 and tabbing onward briefly left the three numbers in an impossible order (5, 1, 1), and the app answered with a red Schedule Error panel quoting its own internal maths engine. The estimate was never wrong; you simply had not finished typing it. That panel no longer appears while you are part-way through a row.",
          "What the panel was costing: it opened above the summary, pushed the whole page down by about an inch and pulled it back up again as you tabbed on, and it repeated the engine's own wording \u2014 including letters (a, c, b) that are not even in the order Min, Most Likely, Max. On the first activity of a new project it was unavoidable, because no left-to-right order escaped it: entering only Most Likely produced the same impossible order (1, 10, 1). It fired on the most ordinary thing anyone does in the app.",
          "What this does not change: while the three numbers are still in an impossible order the schedule genuinely cannot be worked out, so Duration, Start and End go on showing \u201c\u2014\u201d and the Gantt chart stays hidden until you finish the row. That is unchanged. This release removes the alarming red panel and the page jump that came with it \u2014 not the blank columns underneath, which are a separate piece of work.",
          "Real problems are still reported, and that is the careful part. The panel still appears the moment an estimate is genuinely left in the wrong order, alongside the existing amber list naming the activity, the red cell and the disabled Run Simulation button. Dependency-loop and work-calendar errors are untouched: they use the same panel but arise when your estimates are perfectly fine, so they are deliberately outside this change, and tests now pin that they still appear.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The change is a single condition in one small function, which gained the unit tests it had never had. Both failure modes were demonstrated by deliberately breaking the fix and confirming the tests catch it \u2014 including moving the new condition one branch too early, which is the mistake that would have silenced dependency-loop errors.",
          "One known gap is recorded rather than fixed: if you type one estimate and then click away without touching the other two, the schedule stays blank with nothing on screen explaining why. It is filed as follow-up work.",
        ],
      },
    ],
  },
  {
    version: "0.67.22",
    date: "2026-09-14",
    sections: [
      {
        title: "Internal",
        items: [
          "Nothing about the app changed. A reference copy of the shared security rules only: no application code, no behaviour, no appearance, no data.",
          "The reference-only copy of the Firestore rules is back in step with the canonical one. This project keeps a copy of the suite-wide Firestore security rules for reference. It is never deployed — the canonical file lives in the landing-page project and is released from there — but it is genuinely read: a test parses it from disk to check that every saved-preference key still appears in this app's allowlist. That is why it is kept, and why it has to stay in step.",
          "What moved belongs to another app. Landing-page 2.5.39 added a field allowlist to the SPERT Story Map project create rule, so a new Story Map project may only contain the fields that app actually uses. Updates there have been guarded since 2.5.17; creates now match. This copies that across, and nothing else. No rule enforced anywhere changed, because this file is not the one that is deployed.",
          "Why that change came in two releases: the Story Map client was fixed and deployed first, in its own 0.53.7 release, and only then did the rule land. Firestore rules are global and take effect within seconds, while a web client is a static bundle that can sit in an open browser tab — so tightening the rule first would have broken project duplication for anyone still running the older client.",
          "Nothing in this app behaves differently. No Scheduler rule, screen, calculation or stored value is touched.",
        ],
      },
    ],
  },
  {
    version: "0.67.21",
    date: "2026-09-13",
    sections: [
      {
        title: "Internal",
        items: [
          "Nothing about the app changed. A reference copy of the shared security rules only: no application code, no behaviour, no appearance, no data.",
          "The reference-only copy of the Firestore rules is back in step with the canonical one. This project keeps a copy of the suite-wide Firestore security rules for reference. It is never deployed — the canonical file lives in the landing-page project and is released from there — but it is genuinely read: a test parses it from disk to check that every saved-preference key still appears in this app's allowlist. That is why it is kept, and why it has to stay in step.",
          "What moved belongs to another app. Landing-page 2.5.38 added one field to the MyScrumBudget project rules and to the owner-only guard that stops a collaborator rewriting it. This copies that across, and nothing else. No rule enforced anywhere changed, because this file is not the one that is deployed.",
          "Nothing in this app behaves differently. No Scheduler rule, screen, calculation or stored value is touched.",
        ],
      },
    ],
  },
  {
    version: "0.67.20",
    date: "2026-09-13",
    sections: [
      {
        title: "Internal",
        items: [
          "Nothing about the app changed. A comment in a release check only: no application code, no behaviour, no appearance, no data.",
          "A note in the release checks said the licence is copied into nine projects. It is eight. The licence file is copied byte-for-byte into every project in the suite, and each project carries a check that its own copy still matches. The note explaining that check said the licence lives in nine projects. It has been eight since August 21, 2026, when one project — private, instructor-only and distributed to nobody — withdrew the open-source grant and deleted its copy.",
          "The note now says eight, and says why. It also warns against “correcting” the references to nine that remain in the same note: those describe the July 2026 audit, when there really were nine, and changing them would make them false.",
          "Worth a release on its own because the note is an instruction, not decoration. It tells whoever changes the licence next how many projects to update in the same pass, and a wrong number there sends them hunting for a project that no longer carries the file.",
        ],
      },
    ],
  },
  {
    version: "0.67.19",
    date: "2026-09-13",
    sections: [
      {
        title: "Changed",
        items: [
          "Licence text only. Nothing in the app changed — it behaves identically to 0.67.18.",
          "The licence's trademark clause now names famousdavis, LLC. The SPERT® Suite business — the spertsuite.com website, the hosting it runs on, and the SPERT®, Statistical PERT® and Estimation Made Easy® trademarks — transferred to that company on September 12, 2026. The clause still named the previous owner while the newly published Terms of Service named the company, so two published legal documents disagreed about who owns the marks.",
          "⚠️ Copyright in the software did not transfer, and the licence still says so. It is held by William W. Davis, MSPM, PMP personally and licensed to the company. The clauses requiring his name to be kept as the author, and withholding his name from promotional use, are unchanged — as are the copyright notices in every source file, the footer, and the About page's credit. Two different names now appear in the licence and both are correct: the company operates the service, the individual owns the code.",
          "Nothing you may do with this software changed. It is still the GNU General Public License v3 with the same additional terms — the code is free to take, change and share, a modified version must still be released under a different name, and credit to the original author must still travel with it.",
          "The licence is one file copied byte-for-byte into eight projects, each of which pins a checksum of it, so changing it in one place alone fails the other seven at once. All eight were updated in the same pass and are released separately.",
        ],
      },
    ],
  },
  {
    version: "0.67.18",
    date: "2026-09-12",
    sections: [
      {
        title: "Internal",
        items: [
          "Internal only. Nothing in the app changed — it behaves identically to 0.67.17.",
          "The copy of the Firestore security rules kept in this repository is back in step with the canonical file. It had fallen one release behind: the canonical rules in the SPERT® Suite landing-page repository widened an owner-only restriction on the MyScrumBudget project collection from two fields to six, and the change was not copied here.",
          "No rule that is enforced anywhere changed. The rules that actually govern the database are deployed from the landing-page repository, not from this one, and the fields involved belong to a different app's collection. This repository keeps a copy for a single reason: a test reads it from disk and checks that every preference in the app's schema appears in the settings allowlist. The copy is a test fixture, not a record of what is deployed.",
          "The canonical file's explanation of that restriction came across with it. The copy has always carried the canonical rule comments word for word, and the reasoning is the part worth having — including why one further field was deliberately left out of the restriction.",
        ],
      },
    ],
  },
  {
    version: "0.67.17",
    date: "2026-09-12",
    sections: [
      {
        title: "Changed",
        items: [
          "The activity grid gives space back to the activity names. The grid's columns are a fixed budget: every column except Name has a set width, and Name gets whatever is left over. Three of those fixed columns were wider than anything they could ever display, and the activity names were paying for it.",
          "Confidence and Status are now the width their longest value actually needs, which releases 28 pixels — all of which go to the name. On the sample project that takes the activity names visible in full from 14 of 40 to 19 of 40. The grid itself is no wider than it was, and it starts scrolling at a narrower window than before.",
          "A name that is cut off can now be read by hovering it. Names still run out of room — showing every name in the sample project would take more than four times the space this change recovered — so the cut-off is not something the column widths can fix, but it is no longer silent. Hover a name that is cut off and the whole name appears. Names that already fit show no tooltip, and what you see is always the name as it stands in the box, including edits you have not saved yet.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "The Distribution column stops cutting off its own value. On a row where the app suggests a different distribution, a small amber Tri / Norm label sat inside the Distribution cell beside the dropdown — and it took enough room that the dropdown could no longer show its own value. T-Normal was rendering as T-Norma.",
          "That suggestion is now a small amber dot in the same place, leaving the dropdown the whole column. It still does exactly what it did: click it to apply the suggested distribution, hover it to read why that distribution is suggested. Screen readers now announce it by name rather than as an abbreviation. LogNormal reads as LogNorm in the grid so the dot has clear space to sit in; everywhere else — the activity editor, the bulk toolbar, Settings, the printed report and the exported schedule — is unchanged.",
          "The Confidence column stops truncating its labels. Three of the ten confidence levels — Near certainty, Extremely low and Medium-high — did not fit the column and were shown cut short with an ellipsis, with no way to see the rest. The grid now shows short forms (Near cert., Ex. low, Med-high) that all fit, and the full wording is on hover, in the dropdown where you choose a level, and everywhere outside the grid. The column heading reads Conf. to match.",
        ],
      },
    ],
  },
  {
    version: "0.67.16",
    date: "2026-09-12",
    sections: [
      {
        title: "Fixed",
        items: [
          "The scenario comparison no longer declares a scenario you have not run the winner. Compare two scenarios where one has been simulated and the other has not, and the Duration w/Buffer row showed a number for both — but not the same kind of number. For the simulated scenario it showed the duration including its schedule buffer. For the one you had not run there was no buffer to include, so it quietly showed the duration without one, underneath a label promising the opposite.",
          "An unbuffered duration is always the shorter of the two, so the scenario with no simulation behind it was then marked green as the best of the comparison. On the sample project that margin ran to weeks: a scenario nobody had run appeared to finish well ahead of one that had been simulated properly.",
          "That cell is now left blank, which is what the two rows on either side of it — Buffer (days) and End Date (w/buffer) — already did. A scenario with no simulation results shows a dash in all three, and takes no part in the comparison until you run it.",
          "A winner is no longer marked between two numbers that read the same. The Mean row rounds to one decimal place for display, but chose its winner from the full-precision figures behind those. Two scenarios whose means differed in the second decimal therefore printed an identical 323.3 — with one of them bolded green and nothing on screen to explain why.",
          "Winners are now chosen from the figures as displayed, so two cells showing the same value are either both marked or neither. Where the values genuinely differ, nothing about the marking changes.",
          "Buffer (days) stays deliberately unmarked. A larger buffer is not straightforwardly better: it reflects how wide a spread the simulation found, which can mean an uncertain plan just as easily as a safe one.",
        ],
      },
    ],
  },
  {
    version: "0.67.15",
    date: "2026-09-11",
    sections: [
      {
        title: "Fixed",
        items: [
          "Changing the work calendar now clears the simulation results it invalidates. A project's work calendar \u2014 its holiday list, and any non-working days converted into working days \u2014 is one of the inputs the Monte Carlo simulation reads. Editing it did not clear the results of a simulation that had already been run, so the schedule buffer, the finish-with-buffer date and the milestone health readouts stayed on screen, presented as current, having been computed against the calendar you had just replaced.",
          "The deterministic dates beside them did recompute. So the summary card could show two figures drawn from two different calendars, with nothing to tell them apart: a finish-without-buffer date that had moved, next to a \"+58 days\" buffer and four green milestone ticks that had not. On a project with a scheduling constraint, adding a single holiday moves the simulated finish by a full day \u2014 and none of that movement reached the screen.",
          "All nine ways of editing a project's work calendar now clear the results: setting the project's holiday list; setting, adding or removing a converted work day; setting, adding or removing a forced work day; removing a work-day override; and upgrading one to a forced override. The panel returns to \"Run simulation to calculate schedule buffer\" and the export buttons disable, exactly as before a project's first run. Run the simulation again and the numbers come back, now computed against the calendar you actually have.",
          "Because the work calendar belongs to the project rather than to any one scenario, a calendar edit clears every scenario in that project.",
          "Two things are deliberately unchanged. A calendar edit the app refuses \u2014 converting a date that is one of the project's own holidays \u2014 changes nothing, and leaves your results alone. And Company Holidays, at the top of the Calendar page, is a global setting shared by every project rather than part of any one project's calendar; editing it still does not clear a project's results.",
        ],
      },
    ],
  },
  {
    version: "0.67.14",
    date: "2026-09-09",
    sections: [
      {
        title: "Changed",
        items: [
          "Milestone labels no longer sit on top of the timeline, or on each other. The Gantt chart's header packs a lot into a small space: the milestone names and dates, the timeline months, the finish date, and the Today and Target markers. Several of them were sharing the same band of pixels, so they overlapped.",
          "The milestone date labels sat in the same row as the timeline months and the finish date. The finish date overlapped a milestone date by about 50 pixels in every width and zoom level tried \u2014 it was the most reliable collision in the chart, and it is gone. Milestone names, dates and the timeline now sit in three separate rows with clear space between them, which is how the printed version has always been laid out.",
          "When milestone names are too close together to fit side by side, they now alternate between two rows instead of printing over one another. At the zoom level a projector uses, all four milestones in the sample project were overlapping in one continuous run; they are now legible. Nothing is shortened or hidden \u2014 the names are all still there in full.",
          "The chart no longer loses track of the year. Timeline labels that carry a year \u2014 Jan '27, Q1 '27 \u2014 are now placed before the plain month labels rather than after them, so a busy timeline drops a month instead of dropping a year. A chart running from September 2026 to January 2028 was showing no year change anywhere at the narrower width.",
          "Which labels get dropped is now worked out from how wide each one actually is. The old rule used one fixed distance for every label, so a long date needed more room than the rule allowed and a short month was hidden when it did not need to be. Timeline labels are also a point larger, which the previous rule could not have accommodated.",
          "The printed report is unchanged in what it shows, and now has real clearance between its header rows where before they were exactly touching.",
        ],
      },
    ],
  },
  {
    version: "0.67.13",
    date: "2026-09-08",
    sections: [
      {
        title: "Changed",
        items: [
          "Small text is bigger. The smallest text in the app was 9 pixels. On a laptop at arm's length that is legible; on a projector at the back of a room it is not. Nothing on screen is now smaller than 12 pixels \u2014 the size the rest of the interface already used for its small print. Twenty-one places moved up, and the chart labels that were sized separately moved with them.",
          "Faint grey text is darker. A large group of secondary labels used a pair of greys that got darker in dark mode, which is backwards, and fell below the accessibility standard for readable text in both themes. Seventy places now use the pair the rest of the app already used, which passes in both. Six deliberate exceptions remain, all of them icons, disabled controls or empty-field placeholders, where the standard does not apply.",
          "Coloured text is darker too. Status text, warnings, error messages and the small coloured badges were measured against the exact background each one sits on for the first time; thirty-seven were too faint in the light theme. Every one of them now meets the standard, and the dark theme already did.",
          "The axis numbers on the Histogram and CDF charts were the same mid-grey in both themes, which meant they were readable in the light theme and very hard to read in the dark one. They now follow the theme.",
          "Two column headings in the activity grid \u2014 Constraint and Actual \u2014 were overlapping the headings beside them at the larger size. Both columns are slightly wider.",
          "Nothing about your projects, your estimates or your results has changed. This release only changes how things look.",
        ],
      },
    ],
  },
  {
    version: "0.67.12",
    date: "2026-09-07",
    sections: [
      {
        title: "Changed",
        items: [
          "Leaving the Edit Activity window with unsaved changes can now discard them. Pressing Escape, or clicking outside the Edit Activity window, has always asked whether to save your unsaved changes \u2014 and offered only two answers: OK to save, Cancel to go back to editing. There was no way to leave by that route without either saving or staying. Abandoning a draft meant finding the Cancel button instead, which asks a different question.",
          "That window now offers all three answers \u2014 Keep editing, Discard and Save. Discarding closes the editor and leaves the activity exactly as it was.",
          "The Cancel button still asks its own question, and still cannot save. That asymmetry is deliberate and unchanged: Escape can be accidental, so it offers to keep your work; clicking a button labelled Cancel is not, so it does not.",
          "All three of this window's questions now appear in windows that match the app, in both light and dark themes, with buttons that say what they do instead of OK and Cancel. The keyboard starts on Keep editing every time, so pressing Enter never discards or saves anything, and dismissing one of these windows \u2014 with Escape or by clicking outside it \u2014 also means Keep editing. These were the last three of the app's browser confirmation boxes.",
          "The message about changes that cannot be saved now gives the right reason. An activity cannot be saved for either of two reasons: it has no name, or its scheduling constraint is missing its date or its mode. Leaving with unsaved changes said \"This activity needs a name\" in both cases. With a perfectly good name and a half-filled constraint that was simply untrue \u2014 and it was the only place you were told anything at all, because an incomplete constraint shows no message beside the fields the way a missing name does. The window now names whichever of the two is actually blocking the save.",
          "Known limitation: choosing Save or Discard closes the Edit Activity window and leaves the keyboard focus nowhere, so the next Tab starts again from the top of the page. That is how this window has always closed, including on routes that ask nothing at all, and it is tracked as its own item rather than half-fixed here. Choosing Keep editing, or declining a discard, returns the keyboard exactly where it was.",
        ],
      },
    ],
  },
  {
    version: "0.67.11",
    date: "2026-09-07",
    sections: [
      {
        title: "Changed",
        items: [
          "The question about recalculating estimates now says that your change is applied either way. Setting a distribution on several selected activities at once asks whether to recalculate their min and max from the current heuristic settings. That question used to arrive as the browser's own grey box, with only OK and Cancel to answer it \u2014 and Cancel has never meant \"stop\". The distribution was always applied whichever button you pressed; the box simply had no way to say so, and pressing Cancel reasonably looked like backing out of the whole thing.",
          "It now asks in a window that matches the app, in both light and dark themes, and the two buttons name what they actually do: Recalculate and Keep current min/max. The wording opens by saying the distribution is applied either way. Nothing here is destroyed, so the button is the ordinary blue rather than the red used by the delete confirmations.",
          "The keyboard starts on Keep current min/max, so pressing Enter applies your distribution change and leaves the existing min and max alone. This differs from the delete confirmations added in 0.67.9, where Enter dismisses and nothing happens at all: here the bulk change goes ahead on every answer, because that is what this question has always done.",
          "Answering it \u2014 with either button, or with Escape \u2014 leaves the keyboard on the select-all checkbox above the grid rather than nowhere. Dismissing by clicking outside the window leaves the keyboard wherever you clicked, as clicking on the page does anywhere else. A bulk change that asks nothing at all, because you only set a confidence level or a status, now leaves the keyboard on that same checkbox; it used to leave it nowhere.",
          "That leaves three browser confirmation boxes still to move, all three in the Edit Activity window.",
        ],
      },
    ],
  },
  {
    version: "0.67.10",
    date: "2026-09-07",
    sections: [
      {
        title: "Fixed",
        items: [
          "A sentence in the 0.67.9 notes named a button that only four of the five windows have. The 0.67.9 entry said the five new confirmation windows each have \"a red Delete button\". Four of them do. The fifth — resetting all preferences to their defaults — has a red Reset button. All five are red and all five name the action they will carry out, so only the label was wrong, but it was wrong for one window in five. The 0.67.9 entry now reads \"a red button naming the action\". Nothing in the app itself has changed.",
        ],
      },
    ],
  },
  {
    version: "0.67.9",
    date: "2026-09-06",
    sections: [
      {
        title: "Changed",
        items: [
          "Five confirmation boxes now match the rest of the app. Deleting an activity, deleting several selected activities at once, deleting a scenario, deleting a project whose stored data could not be read, and resetting all preferences to their defaults each used to raise the browser's own grey \"Are you sure?\" box. All five now ask in a window that matches the app, in both light and dark themes, with a red button naming the action and wording that says what will actually happen — including, where it is true, that Undo will bring it back.",
          "This changes how the keyboard behaves, and the change is deliberate. The browser's box put the keyboard on OK, so pressing Enter went ahead with the deletion. These windows put it on Cancel instead, so Enter now dismisses the question and nothing is deleted. Escape and clicking outside also dismiss. It is a safety improvement, but if you were used to confirming a deletion with Enter, that key now does the opposite.",
          "Answering one of these questions leaves the keyboard somewhere sensible rather than nowhere. Delete an activity and the keyboard moves to the next activity's name; delete several and it moves to the select-all checkbox above the grid; delete a scenario and it moves to the tab that is now active; remove an unreadable project and it moves to New Project. Dismissing any of them changes nothing at all — in particular, saying no to a bulk delete keeps your selection exactly as it was.",
          "Four confirmation boxes are deliberately left alone for now: the one that offers to recalculate estimates after a bulk change, and the three in the Edit Activity window.",
        ],
      },
    ],
  },
  {
    version: "0.67.8",
    date: "2026-09-06",
    sections: [
      {
        title: "Changed",
        items: [
          "A confirmation now declares that it sits above whatever opened it. A confirmation and the window that asked for it carried the same stacking level, so which one painted in front depended on which had opened more recently rather than on which was asking the question. Nothing is known to have been drawn in the wrong order; this makes the order explicit rather than incidental.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Confirmations can now be opened by the page itself, not only by a button of their own. Until now a confirmation window had to be attached to the button that opened it. It can now also be opened and closed by the page, which is what is needed to replace the browser's own grey \"Are you sure?\" boxes with windows that match the rest of the app. Nothing in the app uses this yet — every confirmation box you see today is unchanged.",
          "A separate window for unsaved changes. Where a question genuinely has three answers — save, discard, or carry on editing — it now has its own window with three buttons, kept deliberately apart from the two-answer confirmation. Version 0.67.3 shipped a Cancel button that offered to save and had to be withdrawn; keeping the two shapes apart is what stops that from being one setting away. Nothing uses this yet either.",
          "A confirmation opened by the page returns the keyboard to where it was. Confirmations attached to their own button already did this, and that path is deliberately left as it was.",
        ],
      },
    ],
  },
  {
    version: "0.67.7",
    date: "2026-09-06",
    sections: [
      {
        title: "Fixed",
        items: [
          "The About page describes all six additional license terms. Its License section said the LICENSE file's additional terms were made \"per Section 7(b)\" of the GPL v3 and covered attribution and notice preservation — two of the six terms, cited more narrowly than the license itself does. The sentence now matches the LICENSE file: the terms rest on Section 7 and cover attribution and legal-notice preservation, trademark reservation, marking of modified versions, endorsement, and indemnification. The LICENSE file itself is unchanged.",
        ],
      },
    ],
  },
  {
    version: "0.67.6",
    date: "2026-09-06",
    sections: [
      {
        title: "Fixed",
        items: [
          "\"1 working days\" is now \"1 working day\" wherever a count of days sits beside a number: the summary card's Duration and Duration w/Buffer, its Schedule Buffer and Constraint delay figures, the printed Project Summary, the Schedule Analysis in the Edit Activity window (duration, total float and free float), and the summary block at the top of the schedule export. Fractional figures such as the simulation's mean keep the plural, as they should.",
          "The keyboard shortcuts list matches the keyboard. Ctrl+Y (Cmd+Y on a Mac) has always redone the last undone action, the same as Ctrl+Shift+Z; the list now says so. Enter and Escape are now described as confirming or cancelling a name edit, which is what they do. In the Min, ML and Max cells they do nothing — those cells commit when you leave them — and the old wording claimed otherwise.",
        ],
      },
      {
        title: "Changed",
        items: [
          "The Calendar page is titled \"Calendar\", matching its entry in the navigation. \"Company Holidays\" becomes the first of its two sections.",
          "The About page has the same \"← Back to Projects\" link the Changelog page has, and its description of cloud storage now points at Sign in in the header, where it lives, as well as Settings.",
          "The scenario tab's Clone control is a proper icon rather than a typed symbol that depended on your font — it was seven pixels wide next to fourteen-pixel neighbours — and it now has a name for screen readers.",
          "The \"Loaded … run the simulation to see the buffer\" message after Load Sample stays on screen for eight seconds instead of three. It is often read from a projector, and it tells you what to do next.",
          "Changelog dates keep the spelled-out month, and a DD/MM/YYYY date preference now shows them day-first (\"6 September 2026\"). The numeric date formats are deliberately not applied here: a month written out has no day/month ambiguity to remove.",
        ],
      },
    ],
  },
  {
    version: "0.67.5",
    date: "2026-09-06",
    sections: [
      {
        title: "Fixed",
        items: [
          "Cancel in the Edit Activity window now asks before discarding your changes. Say yes and the window closes without saving anything; say no and you are back in the window with your work intact. With nothing changed it simply closes, as before.",
          "The reason for asking is that Cancel and Save sit next to each other, and a slip is easy to miss: you can walk away believing you saved when in fact everything was thrown away, and nothing on screen would have told you.",
          "Version 0.67.3 got this wrong in the opposite direction. There, Cancel offered to save your changes, and its only other answer was to carry on editing — so there was no way at all to abandon a change you had decided against. Cancel never saves; its question is only whether to discard.",
          "Pressing Escape, or clicking outside the window, still offers to save unsaved work, exactly as it always has.",
        ],
      },
    ],
  },
  {
    version: "0.67.4",
    date: "2026-09-06",
    sections: [
      {
        title: "Fixed",
        items: [
          "Undo no longer takes over while you are typing. Cmd+Z (Ctrl+Z on Windows) undid a project action wherever it was pressed, including with the cursor inside a text box — so correcting a typo in an activity name and pressing it did not bring back the characters you had just typed. It silently reverted an unrelated change somewhere else in the project, and the typo stayed. Redo behaved the same way.",
          "While the cursor is in a text field, undo and redo now belong to that field and do what they do everywhere else on your computer. Outside a text field they still step back and forward through project actions, exactly as before.",
          "The scenario notes box is a deliberate exception: undo there continues to move through project changes, which is what makes an edit in progress recoverable.",
        ],
      },
    ],
  },
  {
    version: "0.67.3",
    date: "2026-09-06",
    sections: [
      {
        title: "Fixed",
        items: [
          "Cancel in the Edit Activity window now warns before your edits are lost. Pressing Escape has always asked what to do with unsaved work; the Cancel button did not. It closed the window straight away and discarded everything in it — the name, status, estimates, constraint, dependencies, checklist, deliverables and notes — with no prompt of any kind, however much had been typed.",
          "Cancel now behaves exactly as Escape does. With unsaved changes it offers to save them, and declining leaves the window open with your draft still in it. If the activity's name has been cleared, so the changes cannot be saved, it warns before discarding them. With nothing changed it simply closes, as before.",
        ],
      },
    ],
  },
  {
    version: "0.67.2",
    date: "2026-09-05",
    sections: [
      {
        title: "Fixed",
        items: [
          "The Min, ML and Max cells in the activity grid follow the project. Until now they did not: once a row had been drawn, those three cells kept showing whatever number they were first given, no matter what changed the estimate afterwards. Undo, Redo, saving from the Edit Activity window, a bulk recalculation, an AI Connect edit and a change synced from another device all moved the stored number while the cell went on displaying the old one.",
          "Clicking a cell and clicking away no longer rewrites your estimates. This is the reason the release exists, and it was worse than a wrong number on screen: because a cell held a stale value, leaving that cell wrote the stale value back into the project — with nothing typed. Clicking into Min and clicking away was enough. So was tabbing along a row to read it.",
          "What that cost: the estimate you had just undone came back, the change was written to storage and sent to the cloud, and the saved simulation results were discarded. With heuristic estimation switched on, one such cell rewrote all three of a row's estimates at once, because Most Likely recalculates Min and Max.",
          "Nothing on screen said it had happened. The Duration column does not move when this occurs, and the totals row underneath rounds, so it can read the same before and after.",
          "Undo takes one press again. In the app as shipped, Undo needed a second press whenever focus had left the edited cell first — clicking the Undo button did exactly that, because pressing the button takes focus out of the cell, and that departure quietly recorded a change of its own. A blur that changes no number now records nothing at all: no undo step, no discarded simulation, no save. Tabbing through a row's three estimates is free.",
        ],
      },
      {
        title: "Notes",
        items: [
          "Estimates are still shown as whole numbers, and that is deliberate. Heuristic estimation can store a fraction — a new row at 75% / 200% stores a Min of 0.75 — and the grid rounds it to 1 for display. The stored 0.75 is now left alone: previously, looking at that cell replaced it with 1. The Edit Activity window still shows the exact stored value.",
          "Typing a decimal still rounds on save, unchanged: entering 3.7 stores 4.",
          "Cleared and out-of-order estimates behave exactly as before. A cleared cell still stays empty and is flagged rather than being silently refilled, and an out-of-order entry such as a Min above the Most Likely is still saved and flagged.",
        ],
      },
    ],
  },
  {
    version: "0.67.1",
    date: "2026-09-05",
    sections: [
      {
        title: "Fixed",
        items: [
          "When the activity grid has less room than it needs — a smaller window, a narrower screen, or the browser zoomed to 125% or 150% to make it readable across a room — it now scrolls sideways.",
          "Before, the columns on the right simply stopped: Status, Actual, Src and the row controls were cut off with no scrollbar, a two-finger swipe did not reach them, and zooming the page out did not reveal them either. They were still there — tabbing along a row would jump to one — but doing so slid the whole grid sideways with nothing to slide it back.",
          "As the grid ran short of room, the headings drifted out of step with the cells beneath them, until \"Dur.\" sat over the activity name and \"Min\", \"ML\" and \"Max\" sat over the dates. The drift grew as the window narrowed: slight at 125% zoom, and about a column and a half at 150%.",
          "The heading row, the small labels beneath it, the section headers and the totals row each sized the name column on their own, and they stopped agreeing once space ran short. All of them are now held to a single width, so every heading stays over its own column at any size.",
        ],
      },
      {
        title: "Notes",
        items: [
          "At a normal laptop window nothing changes — no scrollbar appears and the grid is laid out exactly as before. No column was moved, resized, hidden or added, and nothing about scheduling, simulation, estimates or storage changed.",
        ],
      },
    ],
  },
  {
    version: "0.67.0",
    date: "2026-09-05",
    sections: [
      {
        title: "Changed",
        items: [
          "Throughout the app, the Distribution column and field now sit to the left of Confidence rather than to the right of it. You pick a distribution first, and only then a confidence level — which is the order the two are actually decided in, because the distribution determines whether confidence means anything at all.",
          "This is changed everywhere the two appear together: the activity grid, the Edit Activity dialog, the printed report, and the exported schedule (both XLSX and CSV). Tabbing through a row follows the new order too.",
          "⚠️ If you have a spreadsheet, macro or template that reads the exported schedule by column position, those two columns have moved. Importing activities into SPERT Scheduler is unaffected — the importer matches columns by their heading, not their position, so files in either order import identically.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "Confidence only affects Normal and LogNormal distributions; for Triangular and Uniform the value has no effect on the result. The activity grid has always greyed the control out for those two — the Edit Activity dialog did not, so it looked as though the setting still mattered there.",
          "The dialog now greys it out in the same way, with the same explanation on hover, and it updates the moment you change the distribution rather than waiting for you to save. Your saved confidence level is kept, not discarded — switch back to a distribution that uses it and it is as you left it.",
        ],
      },
      {
        title: "Notes",
        items: [
          "No column widths changed and nothing was added or removed, so the grid takes up exactly as much room as before. Nothing about scheduling, simulation, estimates or storage changed.",
        ],
      },
    ],
  },
  {
    version: "0.66.2",
    date: "2026-09-05",
    sections: [
      {
        title: "Fixed",
        items: [
          "The small chip at the top right of every page — the one showing \"Local only\" and \"Sign in\", or your name once you are signed in — had text that was too faint to meet the accessibility standard for contrast.",
          "It was faint in both themes, but on different words: \"Sign in\" was hard to read in dark mode, while \"Local only\" and the small padlock were hard to read in light mode, which is the one most people use. All three are now darker or lighter as the theme requires.",
          "Nothing about the chip moved, resized or changed colour family — \"Sign in\" is still blue, the padlock is still grey — and your name, the round avatar and the cloud icon were already readable and are untouched.",
        ],
      },
      {
        title: "Notes",
        items: [
          "Appearance only. Nothing about scheduling, simulation, storage, your data or signing in changed.",
        ],
      },
    ],
  },
  {
    version: "0.66.1",
    date: "2026-09-05",
    sections: [
      {
        title: "Fixed",
        items: [
          "In dark mode the About and Changelog pages were largely unreadable: their headings were drawn in the same near-black as the page behind them, and their body text was too faint to read comfortably. Both pages now use the same light-on-dark treatment as the rest of the app.",
          "Hovering a project or scenario name to rename it painted a pale highlight behind text that was already pale, so the name disappeared under the cursor. The highlight now darkens in dark mode instead.",
          "The New Project, Clone Scenario and Add Scenario dialogs stayed white in dark mode. They now match the rest of the app, as does the amber validation notice above the activity grid, the scenario comparison panel's frame, and the Compare button.",
          "Opening those three dialogs dimmed the page but left the top navigation bar at full brightness, and the bar could overlap the dialog itself. All three now sit above the header, matching every other dialog in the app.",
        ],
      },
      {
        title: "Notes",
        items: [
          "Appearance only. Nothing about scheduling, simulation, storage, or your data changed. The comparison table and distribution chart stay on a white background on purpose, so that copying either as an image produces a picture you can paste into a light document. The printed report is unaffected and stays light.",
        ],
      },
    ],
  },
  {
    version: "0.66.0",
    date: "2026-09-05",
    sections: [
      {
        title: "Fixed",
        items: [
          "Clearing a milestone's name and clicking away could make the whole project fail to load the next time you opened it — the same failure that v0.65.0 fixed for activities, on the other name field. The project card was replaced by \"1 project could not be loaded\", and in cloud storage the project simply disappeared from the dashboard with no message at all.",
          "The gap was that adding a milestone had always required a name, while renaming one did not check. Projects affected by this now open normally. Nothing needs repairing: the milestone is still there, still unnamed, ready for you to name it.",
          "Clearing a milestone's name and tabbing away now leaves the name as it was, which is what the \"Add milestone\" form beside it has always done. A name of nothing but spaces is refused the same way — it used to be accepted, and then showed as blank everywhere the milestone appeared, which was hard to tell apart from a name that had simply gone missing. A name typed with extra spaces around it is saved without them.",
        ],
      },
      {
        title: "Improved",
        items: [
          "A milestone with no name used to render as blank space on the Gantt chart, in the milestone health list on the scenario summary, and in the printed report. It now reads \"(unnamed)\" in all three, matching how unnamed activities have been shown since the last release.",
          "This is a label, not a name — nothing is stored, and the \"Milestone name\" prompt in the milestone list is untouched.",
        ],
      },
      {
        title: "Notes",
        items: [
          "Your data is unchanged and no conversion happens on opening. Nothing about scheduling, simulation, estimates or storage changed. Milestone names remain limited to 200 characters, and milestones still cannot be created without a name through Connect AI.",
        ],
      },
    ],
  },
  {
    version: "0.65.0",
    date: "2026-09-05",
    sections: [
      {
        title: "Fixed",
        items: [
          "Adding an activity and leaving its name blank — or clearing the name of an activity that already had one — could make the whole project fail to load the next time you opened it. The project card was replaced by \"1 project could not be loaded\", and everything in it was out of reach: every other activity, every scenario, the schedule, the simulation. A single blank name in a fifty-activity project was enough.",
          "In cloud storage it was worse and quieter. There was no message at all — the project simply disappeared from the dashboard, for everyone it was shared with, on every device.",
          "Projects affected by this now open normally, wherever they are stored. Nothing needs to be repaired or re-created: the project opens as it was, with the unnamed activity still in place and still unnamed, ready for you to name it.",
          "A backup you exported while the project was in this state can now be imported again — and so can an \"Export All Projects\" file, which previously became unusable in its entirety, healthy projects included, if any one project in it had an unnamed activity.",
          "Clearing an activity's name in the grid and tabbing away now leaves the name as it was, rather than blanking it. A name typed with extra spaces around it is saved without them, which is what the activity editor already did.",
        ],
      },
      {
        title: "Improved",
        items: [
          "An activity with no name used to render as a blank space, which was hard to spot and, in the dependency and milestone pickers, impossible to select — the drop-down entry had no text at all. Anywhere an activity's name is displayed, one without a name now reads \"(unnamed)\": the grid, the Gantt chart and its tooltips, the printed report, the schedule spreadsheet and CSV, the dependency and milestone pickers, the sensitivity chart and the schedule warnings.",
          "This is a label, not a name. Nothing is stored, the activity's name stays empty, and the \"Add an activity name\" prompt in the grid is untouched — so a new row still shows it.",
        ],
      },
      {
        title: "Notes",
        items: [
          "Your data is unchanged and no conversion happens on opening. Nothing about scheduling, simulation, estimates or storage changed. Names remain limited to 200 characters, and activities still cannot be created without a name through spreadsheet import or Connect AI.",
        ],
      },
    ],
  },
  {
    version: "0.64.17",
    date: "2026-09-05",
    sections: [
      {
        title: "Fixed",
        items: [
          "Switching between Light, Dark and System left the Gantt chart in the previous theme's colours — a white chart on a dark page, or the reverse — while the rest of the page changed at once. The chart caught up only when something unrelated made it redraw, such as resizing the window or collapsing and reopening its panel, which is why the problem could look intermittent.",
          "The chart now changes with the page on every switch, including its background, activity names, bar colours and weekend shading.",
          "This also covers the case where the theme is set to System and the operating system switches between light and dark on its own, which had the same cause.",
        ],
      },
      {
        title: "Notes",
        items: [
          "Appearance only. Nothing about scheduling, simulation, storage, or your data changed, and no part of the chart moved — only its colours. The printed report is unaffected and stays light, because it is printed on paper.",
        ],
      },
    ],
  },
  {
    version: "0.64.16",
    date: "2026-09-05",
    sections: [
      {
        title: "Changed",
        items: [
          "Clicking an activity name in the Gantt chart's left column started renaming it in place. That is still available, on a double click — a single click now opens the activity, matching what a single click on its bar does.",
          "Because one click begins a double click, the name waits about a quarter of a second before opening the activity, so a second click can arrive and start a rename instead. Escape still cancels a rename, as before.",
          "Section header names are deliberately unchanged: a single click still renames a section, since there is nothing else for it to open.",
        ],
      },
      {
        title: "Notes",
        items: [
          "Nothing about scheduling, simulation, storage, or your data changed, and the chart is drawn exactly as before. Locked scenarios are unchanged — neither clicking nor double-clicking a name does anything in them. The printed report is unaffected.",
        ],
      },
    ],
  },
  {
    version: "0.64.15",
    date: "2026-09-05",
    sections: [
      {
        title: "Fixed",
        items: [
          "In Dependency Mode, clicking an activity's bar on the Gantt chart often opened the Edit Dependency dialog instead of the activity — sometimes in the middle of the bar, not just near its edge. Dependency arrows carry an invisible wider band so they are easy to click, and that band sat on top of the bars; arrows travelling between distant rows pass over bars in transit, so the more dependencies a schedule has, the more of each bar was covered. On the sample project, 14 of the 15 bars visible at once had part of their surface taken this way, the worst of them 78%.",
          "Bars now take the click wherever a bar and an arrow overlap. Arrows are unchanged everywhere else: clicking one in open space still opens the Edit Dependency dialog, including where an arrow crosses the hatched uncertainty extension.",
          "An activity of a day or two draws a bar only a few pixels wide, which was effectively impossible to hit — a one-day bar could not be clicked anywhere along its middle. Bars narrower than 14 pixels now get an invisible click target of that width, centred on the bar; wider bars are unchanged, so the hatched uncertainty extension beside them stays unclickable as before.",
          "Hovering directly over a bar previously showed no tooltip at all, and hovering a point where an arrow crossed a bar showed the dependency's tooltip. Hovering a bar now shows that activity's own name, dates and float, and no longer highlights an arrow underneath it.",
        ],
      },
      {
        title: "Notes",
        items: [
          "Nothing about scheduling, simulation, storage, or your data changed, and the chart is drawn exactly as before — this affects only what the mouse lands on. Locked scenarios are unchanged: the Gantt chart opens neither dialog in them. The printed report is unaffected.",
        ],
      },
    ],
  },
  {
    version: "0.64.14",
    date: "2026-09-03",
    sections: [
      {
        title: "Changed",
        items: [
          "A check in the release gate had been quietly skipping itself in exactly the situation releases are normally prepared in. It confirms that a project's internal notes file declares the same version number as everything else, and it skips when that file is not present — correct on the automated build server, where the file is deliberately excluded and genuinely absent.",
          "The same absence had a second, unrelated cause: when a release is prepared in a separate working copy, the tooling that creates that copy leaves excluded files behind. The check saw a missing file, assumed the build-server reason, and skipped, printing a skip line while the gate went green.",
          "The two reasons are now told apart. On the build server the check skips as before; otherwise it reads the notes file from the main working copy, and an absence that is neither is now a failure rather than a skip.",
        ],
      },
      {
        title: "Notes",
        items: [
          "Preventive here rather than a live fix — this project declares an empty list of version patterns, so that check never runs in it. The corrected script is taken to keep it byte-identical across the suite; four of the nine projects switch the check on and five, including this one, do not.",
        ],
      },
    ],
  },
  {
    version: "0.64.13",
    date: "2026-09-03",
    sections: [
      {
        title:
          "Development tooling only — a code-style exemption added yesterday was wider than it needed to be",
        items: [
          "Nothing about scheduling, simulation, storage or your data changed.",
          "The previous release added a release-time check that runs git, and the code-style tool objects to running a program found through the system search path. That objection was switched off correctly \u2014 naming an absolute path to git would break on the machines this has to run on, and the safer form was already in use, with arguments passed as a list so a branch name can never be read as a second command.",
          "It was switched off for every script in the project, nineteen files, when only the two shared release scripts needed it. This project's own habit for that particular objection is to name the file it applies to, and one script was already listed that way; the wide form quietly departed from it. Narrowed to the three files that actually need it.",
          "The measured count of style findings is unchanged at three, so nothing was hidden by the wide form today. The point is that it could have hidden something tomorrow, in a script with nothing to do with releases. No accepted count was raised at any point \u2014 the agreed number has been three throughout.",
        ],
      },
    ],
  },
  {
    version: "0.64.12",
    date: "2026-09-03",
    sections: [
      {
        title:
          "Release tooling only — a step in the release checklist was enforced by nothing",
        items: [
          "Nothing about scheduling, simulation, storage or your data changed.",
          "After a release is merged, the local copy of the project is supposed to be brought back into line with the copy on the server. Merging advances the server; it does not touch the local copy. If the local one is left behind, every report still reads as though the release arrived everywhere, and the next release is built on the wrong starting point. That step existed only as a written instruction.",
          "Two mechanisms that look like they should have covered it could not, and that is why it survived. The release gate runs before a release is merged, so the condition it would be checking does not exist yet. The automated checking cannot see it either, because it is a fact about the machine doing the release rather than about the project. The gap was invisible rather than merely unaddressed. This project was in exactly that state when the change was made: its local copy sat one release behind the server.",
          "Two checks now cover the two moments. Before a release, the gate refuses to proceed if the local copy is behind the server, so a release is never cut on a stale base; being ahead is normal and is not reported. After a release, a new command compares three sources — the local copy, the local record of the server, and the server's own answer — and reports which one disagrees. Three rather than two, because the first two can be stale together and agree with each other while both are wrong.",
          "The pre-release check deliberately does not require a clean working copy, and must not start to. It runs partway through a release, after the version and changelog edits and before they are committed, so uncommitted work is expected at that exact moment. Requiring cleanliness there would fail every release.",
          "Both compare fingerprints rather than reading a command's own message. The step had once been reported as done from the tail of a command whose informative line had been trimmed away, and a message saying everything was already current cannot distinguish a real check with nothing to do from no check at all.",
        ],
      },
    ],
  },
  {
    version: "0.64.11",
    date: "2026-08-27",
    sections: [
      {
        title:
          "Documentation only — a note in this project's copy of the shared database rules was claiming something that measurement refutes",
        items: [
          "Nothing about scheduling, simulation, storage or your data changed. Only comment lines were edited.",
          "This project keeps a read-only copy of the SPERT® Suite's shared database access rules. Nothing is ever published from it — the live copy lives in the Landing Page project and is deployed from there — but an automated check reads this copy so that the list of settings this app saves cannot drift away from the list the rules permit.",
          "A three-line note in that copy explained why two fields belonging to another app in the suite had once been missing from their permitted list without anything appearing to break. It said that a field written with an empty default is not counted when the rules examine which fields a save is touching, so an empty value would be waved through where a real value would not. That is false, and it has now been measured instead of reasoned about. Run against these exact rules, three checks settle it: a save touching only permitted fields is accepted; a save that adds one unpermitted field is refused; and a save that adds one unpermitted field whose value is empty is refused as well. An empty value is still a field that is present, so writing a field with an empty default buys nothing.",
          "The correction is written to stand on its own. The live copy carried the same false claim and was corrected in the Landing Page project's own release, but that wording ends by pointing at a background section for the three checks — and this copy has no such section, so borrowing it would have left a pointer to nothing. The note here states the measurement and its three checks in place.",
          "The rules themselves remain byte-for-byte identical to the live copy in both directions, before and after the edit — 409 lines, zero differences either way. The warning at the top of the file, which exists to stop anyone deploying from this copy, is untouched. The scheduled check that watches this copy for drift could not have caught any of this: it strips comment lines before comparing, so it reports the same result whether the note is true or false.",
        ],
      },
    ],
  },
  {
    version: "0.64.10",
    date: "2026-08-25",
    sections: [
      {
        title: "Documentation only — the wrong 0.45.9 record now points at its correction, and an invented claim in the storage code is replaced by a measurement",
        items: [
          "Nothing about scheduling, simulation, storage or your data changed.",
          "The v0.45.9 entry described the placeholder incident incorrectly: it said the clean-up step reduced the placeholder to an empty value and that live projects carried an empty last-changed time. Neither is true — the placeholder always carried a recognisable name inside it, and that is the shape that reached live data. This was established eleven days later in v0.47.4, which corrected the code comments and the automated check but never the v0.45.9 entry, so the two have disagreed since. v0.45.9 now carries a pointer to v0.47.4. Its original wording is deliberately untouched: it is published history somebody may have read, and a correction that quietly rewrites the record is worse than one standing beside it. The pointer was added to all three published copies of this changelog — the part with no automatic check behind it, since the in-app copy is only verified for its newest entry.",
          "A note in firestore-driver.ts was making a claim nothing supports. v0.64.9 rewrote two long comments to preserve the correct account, and in doing so added an explanation for why the wrong account might once have been true — that an earlier release of the database library behaved differently. That explanation was invented, never measured, and is false. Six releases spanning the library's whole modern line were installed and executed; all six behave as the corrected account describes. The lockfile from the v0.45.9 commit was read directly, so the version that shipped that release is known rather than inferred, and it is one of the six. This project has never used a version outside that line. The claim is replaced by the measurement, and the note now warns that searching the library's browser build for the property name returns nothing while running it returns the property — so a search would appear to confirm the false claim.",
          "Why this warranted its own release: an instruction to preserve a correct account is not an instruction to explain it, and the gap between the two is where a new false claim got written — inside the very change that was correcting one. Later work then read that invention, under a heading announcing it as the reliable account, and came close to citing it as evidence.",
        ],
      },
    ],
  },
  {
    version: "0.64.9",
    date: "2026-08-24",
    sections: [
      {
        title: "Changed",
        items: [
          "The time a project records as \u201clast changed\u201d is now written as plain text, matching the rest of the SPERT\u00ae Suite. Nothing about scheduling, simulation, or your data changed.",
          "Until now this app asked the database to stamp that moment itself, which produces a database-specific object rather than text. Four of the seven suite apps store it as text, and one of them reads projects this app can share with \u2014 formatting refuses rather than shrugs when handed an object, so that app\u2019s project list could fail to draw a row after somebody was added to a shared project. All three places this app writes that time now write plain text.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Two long explanatory comments in the storage code were rewritten rather than deleted. They existed only to explain why the stamp had to be attached after the data was cleaned up: the placeholder the database library returns has a visible internal property, so running it through the clean-up step turned it into a plain pair of keys instead of a real timestamp. That is a real incident from this project\u2019s history and it reached live data. The rule no longer applies at those two places, because they no longer use a placeholder \u2014 but it still applies where the app writes your profile, which deliberately still uses one. The comments now record the incident and point at where the rule is still live.",
          "This project holds two contradictory records of that incident and one is wrong. An older changelog entry says the clean-up step produced an empty value; the storage code says it produced a pair with a recognisable name in it. The storage code is right \u2014 the suite-wide survey that found the six affected projects detected them by that very name and could not have found them otherwise. The comments now say plainly which account is correct, so a future rewrite consulting the changelog does not carefully preserve the false one.",
          "One existing check was written against a place that no longer does the thing being checked, so it could not pass. Deleting it would have removed the only automatic guard on a rule that is still live. It was moved to the profile-writing path and confirmed there against a deliberately reintroduced version of the original fault.",
          "The copy of the shared database rules kept in this project was brought back in step by hand, with a full comparison in both directions including comments \u2014 identical, 824 lines each. The scheduled check that watches this file ignores comment lines, so it reported agreement both before and after and cannot see any of the eleven lines this release moved. The comparison done by hand is what confirmed it.",
        ],
      },
    ],
  },
  {
    version: "0.64.8",
    date: "2026-08-22",
    sections: [
      {
        title: "Internal",
        items: [
          "Internal only. Nothing in the app changed — it behaves identically to 0.64.7.",
          "The shared release-checking script no longer says there is no automated checking. That script is deliberately the same file in all nine SPERT® Suite projects, and the note at the top of it said there was no automated checking anywhere in the suite — that a green tick on a proposed change meant only that a preview copy had been built, and that nothing ran the tests. That has not been true since the script existed: automated checking runs on every one of the nine projects, on every proposed change and on every merge, and what it runs is this very script.",
          "The statement did not go out of date. It was untrue on the day it was written, because the same set of edits that added the script also switched the automated checking on. That distinction decides the remedy: a statement that decays can be helped by writing down when it was made; a statement that was never true cannot. What went wrong was that a claim about the projects was written into an explanation without being checked against them, and an explanation is read as background rather than as an assertion somebody has to verify.",
          "Two explanations were added while the file was open: that automated checking and a check run by hand catch different things, so neither is sufficient alone; and how the code-style step is judged — it holds a count steady rather than reading pass or fail, for opposite reasons in different projects, and the count must be removed rather than set to zero when it reaches zero.",
          "No drift check is proposed as the remedy, and that is deliberate. The file was identical in all nine projects for the whole time the claim was false, so a check comparing the copies to each other would have passed on every run. A guard that measures agreement between copies cannot detect a fault all the copies share.",
        ],
      },
    ],
  },
  {
    version: "0.64.7",
    date: "2026-08-21",
    sections: [
      {
        title: "Internal",
        items: [
          "Internal only. Nothing in the app changed — it behaves identically to 0.64.6.",
          "The copy of the shared database security rules kept in this repository is back in step with the canonical file. It had fallen two releases behind: the canonical rules gained field allowlists for two other apps in one release, and tidied a set of cross-repository code references in the next. Neither reached this copy.",
          "The change is 119 lines, and only 34 of them are rules. Most of the rest is the documentation of those rules — the warnings explaining that adding a field to an app's data without also adding it to the allowlist makes every save fail silently, with no error to read. Shipping the constraint and leaving its explanation behind would have been the worse half of the change.",
          "No rule enforced anywhere changed, and nothing here was ever deployed. The rules governing the database are deployed from the landing-page repository, never from this one. This copy exists because three tests read it from disk, and all three were confirmed against it. It is a test fixture, not a record of what is deployed. A scheduled check added last week now compares the two files every six hours; it had been reporting this gap since the day it was added, and now reports none.",
          "Also carried by this release: a comment in the invitation types now names the Cloud Function field it describes, rather than citing a line range in another repository that had drifted onto the neighbouring interface.",
        ],
      },
    ],
  },
  {
    version: "0.64.6",
    date: "2026-08-20",
    sections: [
      {
        title: "Internal",
        items: [
          "Internal only. Nothing in the app changed — it behaves identically to 0.64.5.",
          "Documentation inside this repository still said the shared database security rules were deployed by pasting them into the Firebase console. That stopped being true on 19 August 2026, when they began deploying automatically from the canonical repository, with a scheduled check reporting any divergence. Anyone following the old instruction would have triggered that check rather than performing a deploy. The wording is corrected in the three places it appeared.",
          "Two smaller corrections in the same area: a note that hardcoded a file path belonging to one particular machine now names the repository instead, and a cross-reference that pointed at a line number in a file which is periodically re-synced from elsewhere now names the section it means.",
        ],
      },
    ],
  },
  {
    version: "0.64.5",
    date: "2026-08-20",
    sections: [
      {
        title: "Internal",
        items: [
          "Internal only. Nothing in the app changed — it behaves identically to 0.64.4.",
          "The copy of the Firestore security rules kept in this repository is back in step with the canonical file. It had fallen one release behind: the canonical rules in the SPERT® Suite landing-page repository added a field to the Gantt chart app's snapshot allowlist, and the change was not copied here.",
          "No rule that is enforced anywhere changed. The rules that actually govern the database are deployed from the landing-page repository, not from this one, and the field involved belongs to a different app's collection. This repository keeps a copy for a single reason: a test reads it from disk and checks that every preference in the app's schema appears in the settings allowlist. The copy is a test fixture, not a record of what is deployed.",
        ],
      },
    ],
  },
  {
    version: "0.64.4",
    date: "2026-08-19",
    sections: [
      {
        title: "Changed — Microsoft sign-in now requires a work or school account",
        items: [
          "Signing in with Microsoft now needs a work or school account. Personal Microsoft accounts — outlook.com, hotmail.com, live.com — are no longer accepted. This is enforced by Microsoft itself, so a personal account is refused at the sign-in screen before any password is entered. The change was made for institutions evaluating the app, who reasonably expect “sign in with Microsoft” to mean an organisational account rather than any account at all.",
          "Nothing changes for personal use — sign in with Google instead. Google still accepts personal accounts, so anyone can still enable Cloud Storage. The sign-in window now says so, rather than letting you pick Microsoft and discover the restriction from an error message.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Corrected documentation that described Firestore rules as being deployed by pasting them into the Firebase Console. Since v0.64.3 they deploy automatically from the canonical repository, and a scheduled check reports any divergence.",
        ],
      },
    ],
  },
  {
    version: "0.64.3",
    date: "2026-08-19",
    sections: [
      {
        title: "Security — signed-in users could list other people's cloud projects",
        items: [
          "A signed-in user could retrieve every project stored in cloud storage, including projects never shared with them. Opening someone else’s project directly was already refused — that check was correct and has always worked. But the separate rule governing listing the project collection required only that you be signed in to any SPERT® Suite app. Anyone querying that collection with their own database client, rather than through this app, would have received every project in it. The app’s own screens never did this; the app has always asked only for your projects. The protection was relying on the app asking politely, which is not a protection at all.",
          "Listing now enforces the same membership check that opening always did, on the server, so it applies no matter what client is used. You receive only the projects you own or have been shared on. The same correction was applied to all seven SPERT® Suite apps that share the database, and it is covered by an automated test that runs against a local database emulator — the test fails if the rule is loosened again, and equally if it is tightened so far that the app can no longer load your own projects.",
          "Projects kept in Local Storage were never affected. They are never sent to the database. If you have never signed in and enabled Cloud Storage, none of the above applied to your data at any point.",
        ],
      },
      {
        title: "Security — deployment response headers",
        items: [
          "The app now sends the response headers its SECURITY.md has recommended all along. X-Content-Type-Options, X-Frame-Options, Referrer-Policy and Permissions-Policy were documented as recommended but were never actually configured, so the live site sent none of them. X-Frame-Options is the one that mattered: the Content-Security-Policy is delivered as an HTML meta tag, and the directive that blocks framing is ignored when delivered that way — so nothing prevented the app from being embedded invisibly in a frame on another site.",
        ],
      },
      {
        title: "Internal",
        items: [
          "The firestore.rules file in this repository is a reference-only mirror of the canonical suite-wide ruleset and is never deployed from here. It has been re-synced, which also clears a stale anonymous_sessions rule that had drifted from what is actually deployed.",
        ],
      },
    ],
  },
  {
    version: "0.64.2",
    date: "2026-08-17",
    sections: [
      {
        title: "Changed",
        items: [
          "Finish dates inside Gantt bars no longer show the year. A bar that used to read “10/21/2026” now reads “Oct 21”. The year was the least useful part — you can already tell it from where the bar sits on the timeline — and it was the widest. Because a label is only drawn when it fits inside its bar, carrying the year meant short activities showed no date at all. On a forty-activity sample the number of bars showing a finish date went from 14 to 27. Bars still too narrow to fit a date show nothing, exactly as before.",
          "The month stays a word rather than becoming a number — “Oct 21”, not “10/21”. A Gantt chart is usually read by people who did not set your date-format preference: printed, pasted into a deck, screenshotted. “5/8” means May 8 to some of them and August 5 to others, and that is true of roughly two dates in five. A spelled-out month is never ambiguous and costs about two characters. Your date-format preference still decides the order, so it reads “Oct 21” or “21 Oct”.",
        ],
      },
    ],
  },
  {
    version: "0.64.1",
    date: "2026-08-17",
    sections: [
      {
        title: "Fixed",
        items: [
          "Adding or editing a dependency from the activity editor no longer throws away the rest of your edits. Opening an activity, changing anything in it — the name, an estimate, a constraint, the description, a task, a deliverable, a note — then expanding Dependencies and choosing “Add Dependency” or “Edit” closed the editor and discarded every one of those changes, without asking and without saying so. The unsaved-changes prompt existed, but only pressing Escape or clicking outside the window ever reached it; those two buttons went around it.",
        ],
      },
      {
        title: "Changed",
        items: [
          "The dependency window now opens on top of the activity editor instead of replacing it. Add a dependency, save it, and you are still in the activity you were editing, with the Dependencies list open and the new link already showing — ready to add the next one. Before, each dependency sent you back to the project page, so adding a second one meant finding the activity again, reopening it, and expanding Dependencies a second time. Closing the dependency window — by saving, by cancelling, or with Escape — now returns you to the activity rather than to the page behind it.",
        ],
      },
    ],
  },
  {
    version: "0.64.0",
    date: "2026-08-03",
    sections: [
      {
        title: "Changed",
        items: [
          "NO BEHAVIOUR CHANGE. Nothing in the app looks or works differently from v0.63.2. This entry records the close of a multi-day codebase-quality campaign whose visible results were already shipped, one at a time, in the releases from v0.60.0 to v0.63.2. The full record \u2014 what was measured, what was decided, and what was got wrong \u2014 is in docs/CLOSEOUT_codebase-quality-v0.63.2.md.",
          "Cognitive-complexity findings went from 23 to 3, and the three that remain are recorded decisions rather than debt. Each was examined, measured, and deliberately left alone for a reason written into the code beside it \u2014 one because the tests around it are already as strong as a rewrite would make them, one because the only available restructuring could not be costed without doing it, and one because its own measurement said the change was not worth the risk.",
          "Six defects were found and fixed along the way, and none of them were found by the complexity metric. Every one surfaced from writing tests for code that had never run, or from a person looking at a rendered page: a project page that could open with nothing selected, an edit modal that discarded your work without asking, a mis-pluralised import summary, scenario tabs unreachable by keyboard, a dependency cycle that blamed your estimates, and an estimate field that looked cleared but was not.",
          "The test suite grew by roughly seven hundred tests, to 2,827 across 138 files \u2014 concentrated on the parts of the app that nothing had ever executed, rather than spread evenly to raise a percentage.",
          "Four measurement tools were hardened after each was caught reporting a false clean. The complexity measurer had silently skipped suppressed functions; the mutation runner reported survivors for edits that never applied; a chart-geometry contract passed while two of the functions it claimed to cover were untested; and a coverage figure read as healthy while the code beneath it had never branched. Each is now unable to fail the same way.",
        ],
      },
    ],
  },
  {
    version: "0.63.2",
    date: "2026-08-03",
    sections: [
      {
        title: "Changed",
        items: [
          "Licensing only. Nothing in the app changed — it behaves identically to 0.63.1.",
          "The conditions attached to this project's licence now number six rather than four, and each follows the wording of the standard licence itself rather than paraphrasing it. What the licence permits is unchanged: anyone may still use, study, modify and share this software freely. The wording matters because the standard licence lets whoever receives the software delete any added condition that strays outside the short list it allows — so a condition worded too ambitiously protects nothing at all.",
          "Two conditions are new. The author's name may not be used to endorse or promote a product built from this software without permission — the project's trademarks are protected whether the licence mentions them or not, but a personal name has no such protection. And anyone who resells this software with a warranty or support contract of their own covers any liability those promises impose on the original author.",
          "The condition covering on-screen credit was rewritten. It used to require any modified version with a user interface to display a notice; the standard licence permits requiring that existing notices be preserved, not that new ones be created. It now requires that where a modified version already shows legal notices, the original author's name is kept among them.",
          "Two smaller changes: a modified version may no longer misrepresent where this software came from, and the trademark condition now says plainly that naming this project to describe honestly what a fork was derived from is not itself prohibited, provided it does not suggest this project endorses the result.",
          "This is the last of the nine SPERT® Suite repositories to receive the change; the other eight shipped it on August 2.",
        ],
      },
    ],
  },
  {
    version: "0.63.1",
    date: "2026-08-03",
    sections: [
      {
        title: "Fixed",
        items: [
          "Clearing an estimate field in the activity grid no longer looks like it worked when it did not. Selecting the number in Optimistic, Most Likely or Pessimistic, deleting it and tabbing away left the box empty on screen while the old number was still stored \u2014 with nothing to tell you which one was real. The field is now marked with an error and the project shows its validation summary, so an empty estimate is visible rather than silent.",
          "What you typed stays on screen. The old number is not quietly put back \u2014 you cleared it on purpose, and having the app undo that without saying so would be the same problem in the other direction.",
          "An estimate that is a number but out of order \u2014 a Pessimistic below the Optimistic, say \u2014 was already reported this way. Only an emptied field went unreported, so the two are now consistent.",
        ],
      },
    ],
  },
  {
    version: "0.63.0",
    date: "2026-08-02",
    sections: [
      {
        title: "Added",
        items: [
          "An imported project file is now checked for broken activity dependencies, and you are told before it lands. Every other way of creating a dependency already refused to build a broken one \u2014 the spreadsheet importer, the Dependencies panel, the AI tools \u2014 but a project JSON file went in unchecked. A file carrying a circular chain of dependencies, a link to an activity that is not in the file, or an activity depending on itself now shows a warning in the import preview naming each affected project and scenario, and the import summary repeats the count afterwards.",
          "Nothing about your file is changed. The projects are imported exactly as they are, and skipping one remains your choice \u2014 the warning tells you what you are about to bring in, it does not edit it or refuse it.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "A circular dependency now says so, instead of blaming your estimates. When a scenario's dependencies form a loop the schedule cannot be calculated, and the resulting message was the generic one: \"Check the affected activity's estimates and settings.\" The estimates were never the problem. The banner now reads \"Dependency Cycle\" and points at the Dependencies panel, where the loop can actually be broken.",
        ],
      },
    ],
  },
  {
    version: "0.62.2",
    date: "2026-08-02",
    sections: [
      {
        title: "Fixed",
        items: [
          "Scenario tabs can now be reached and used with the keyboard, and screen readers announce which scenario is active. Selecting a scenario was a click handler on a plain container — there was no button to tab to, and nothing in the page told assistive technology which tab was current. The scenario name is now a real button carrying aria-current, so it takes focus in the normal tab order and is announced as the current scenario. The drag-to-reorder handle, previously the only focusable thing in a tab and both invisible and unnamed until hovered, now has a label and a visible focus ring. Mouse behaviour, drag-to-reorder and double-click-to-rename are unchanged.",
        ],
      },
    ],
  },
  {
    version: "0.62.1",
    date: "2026-08-02",
    sections: [
      {
        title: "Fixed",
        items: [
          'The import summary read "1 project were skipped"; it now reads "1 project was skipped". Display grammar only — nothing about which projects are skipped, or why, has changed. The line appears when exactly one project is set aside because your project list changed while the import preview was open.',
        ],
      },
    ],
  },
  {
    version: "0.62.0",
    date: "2026-08-01",
    sections: [
      {
        title: "Fixed",
        items: [
          "Clearing an activity's name in the edit modal could discard every other change without warning. The Save button correctly refused an empty name — an activity must have one — but nothing told you why, and the \"you have unsaved changes\" prompt was itself conditional on the form being saveable. So an empty name switched off the very guard that protects your work: dismissing the modal closed it straight away and threw out the status, estimates, constraint and notes you had also edited, with no prompt at all. The name field now says that a name is required, and dismissing a form that cannot be saved asks before discarding.",
        ],
      },
    ],
  },
  {
    version: "0.61.0",
    date: "2026-08-01",
    sections: [
      {
        title: "Fixed",
        items: [
          "Opening a second project directly from the first could leave the page with no scenario selected. Navigating from one project straight to another keeps the same page on screen, and the scenario you had active in the first project stayed selected — it belonged to the project you had just left, matched nothing in the new one, and so nothing appeared. Returning to the dashboard first always worked, which is why this was easy to miss. The active scenario is now worked out from the project you are viewing rather than remembered and corrected afterwards, so there is no moment at which the wrong one can be held.",
        ],
      },
      {
        title: "Changed — verification",
        items: [
          "The scheduling core now has a mutation baseline it never had. Ten files that had never been measured — the constraint engine, the dependency graph, the buffer maths, the milestone parameters and all four probability distributions — were checked with mutation testing, which deliberately breaks the code to see whether the tests notice, rather than only checking that they pass. The core scored 90.56%, better than the single file that had previously had a dedicated multi-week effort. Unmeasured had been assumed to mean weak; it was not.",
          "Three real gaps that measurement found are now closed. The function that picks a probability distribution for every activity had two protective branches nothing exercised, one of them the branch that copes with a project file saved by an older version of the app. The soft-violation check for Finish No Earlier Than — the one constraint with a previous arithmetic bug — had a whole branch no test reached. And the range check on the triangular distribution's percentile lookup was unverified. All three are covered, and the core now sits at 92.34%.",
          "The tool used to measure code complexity stopped under-reporting. It silently skipped any function whose finding had been set aside, then reported that every function measured zero — something it had never actually checked. Two of the largest functions in the codebase were invisible to it. It now measures every function and marks which ones are set aside.",
        ],
      },
      {
        title: "Added — tests",
        items: [
          "Every testable piece of the interface layer's shared logic is now covered, up from none of fifteen. These are the parts that work out the Gantt chart's layout, the milestone buffers, the working calendar, the light/dark theme, and the storage-mode and invitation flows.",
          "189 new tests, bringing the suite to 2,493.",
        ],
      },
      {
        title: "Why this is safe",
        items: [
          "Nothing here except the scenario fix changes what the app does, and that is backed by evidence rather than asserted. A 41-case output contract for the scheduling engine — written before the restructuring that touched it, comparing the complete computed schedule exactly, and built so that it cannot be regenerated to agree with a changed result — passed unaltered throughout. Every test that existed beforehand still passes without being modified.",
        ],
      },
    ],
  },
  {
    version: "0.60.0",
    date: "2026-08-01",
    sections: [
      {
        title: "Changed — internal restructuring of project import",
        items: [
          "Nothing you can see changed. The app behaves exactly as it did in 0.59.13, and every existing test passed without being modified — which is the evidence that nothing shifted, rather than an assurance that it didn't.",
          "The rules that decide what an import should do — add a project, replace one, keep both, skip it, or refuse because something changed underneath you — were tangled into the code that also writes to storage and syncs to the cloud. They are now a separate, self-contained piece that can be checked on its own. This had been a known shortcut since 0.43.0.",
          "Two of the most convoluted parts of the codebase became straightforward, and the project's own limit on complexity was tightened as a result — the first time it has been lowered rather than merely held.",
          "Three near-identical copies of the save-and-count-failures logic became one.",
        ],
      },
      {
        title: "Added — tests",
        items: [
          "Fifteen new tests exercise the import rules directly, which the old structure made impossible. They cover what happens when a project is deleted or renamed between the moment you preview an import and the moment you confirm it, that replacing a project keeps its original owner and creation date, and that importing several same-named projects at once gives each a distinct name.",
        ],
      },
    ],
  },
  {
    version: "0.59.13",
    date: "2026-08-01",
    sections: [
      {
        title: "Fixed — importing projects",
        items: [
          "Importing two projects that share a name, and choosing to keep both, used to give both copies the same name. The suffix was worked out against the project list as it stood when the import started, so the second copy could not see the first one being created beside it and both ended up as \"Name (Copy)\". They are now \"Name (Copy)\" and \"Name (Copy 2)\". The projects were always separate and nothing was ever merged or lost — only the labels matched.",
          "If browser storage failed during the tidy-up step of an import, the whole operation stopped with an error and you never saw the summary — even though the projects had already been imported successfully. That step now reports the problem in the import summary like any other storage failure, and finishes the rest of the tidy-up.",
        ],
      },
      {
        title: "Added — tests",
        items: [
          "New tests covering what happens when a project changes between the moment an import is previewed and the moment it is applied — for example a project being deleted or renamed in another tab while the import dialog is open. These protections already existed; nothing had been verifying them.",
          "Each new test was checked by deliberately breaking the protection it covers and confirming the test noticed. Two faults in the checking tool itself were found and fixed this way — it had been reporting success while never actually running.",
        ],
      },
    ],
  },
  {
    version: "0.59.12",
    date: "2026-07-31",
    sections: [
      {
        title: "Changed — copyright and licence notices",
        items: [
          "Nothing in the app changed. It behaves exactly as it did in 0.59.11, and no schedule, estimate or setting is affected.",
          "The copyright and licence notice at the top of every source file was reformatted to match the rest of the SPERT® Suite. The wording is unchanged — the same sentences, wrapped across three lines instead of two. 339 files were affected, which was every two-line notice left anywhere in the suite.",
          "This project's own written instructions were the reason it drifted: they gave the two-line form as the template, so every file written to spec inherited it. Those instructions also contained an error that would have made a script unrunnable if anyone had followed it literally. Both are corrected.",
          "A new automated check now refuses a release if any source file is missing the notice or carries the wrong form, including files that have not yet been committed. Every way it could fail was deliberately triggered and confirmed to be caught before it was trusted.",
        ],
      },
    ],
  },
  {
    version: "0.59.11",
    date: "2026-07-31",
    sections: [
      {
        title: "Added — stronger tests for the simulation engine",
        items: [
          "Nothing in the app changed — it schedules identically to v0.59.10, and no schedule, setting or saved project is affected.",
          "v0.59.10 repaired the tool that plants small deliberate bugs in a copy of the scheduling code to check the automated tests catch them. This release closes the gaps its first honest report found: ten new tests now pin down the largest and smallest outcomes a simulation reports, exactly when progress updates fire during long runs, and how extreme outliers are excluded from the results histogram. The tool's score for the simulation engine rose from 72% to 87%, and every bug it can still plant undetected has been individually reviewed and recorded rather than left unexamined.",
        ],
      },
    ],
  },
  {
    version: "0.59.10",
    date: "2026-07-31",
    sections: [
      {
        title: "Fixed — the test-quality tool was reporting nonsense",
        items: [
          "Nothing in the app changed — it schedules identically to v0.59.9, and no schedule, setting or saved project is affected.",
          "This project uses mutation testing: a tool plants small deliberate bugs in a copy of the scheduling code and checks that the automated tests catch them. On longer runs the tool had quietly stopped planting the bugs properly, so it reported that the tests were catching almost nothing — a false verdict on the scheduler's safety net. It is now configured to check each planted bug in a fresh process, and the results were re-verified from scratch: the tests catch what the tool previously claimed they missed.",
        ],
      },
    ],
  },
  {
    version: "0.59.9",
    date: "2026-07-31",
    sections: [
      {
        title: "Changed — the release checks now cover every copy of this page",
        items: [
          "Nothing in the app changed — it schedules identically to v0.59.8, and no schedule, setting or saved project is affected.",
          "This project keeps its version history in three places: this page, a file alongside the source, and a served copy. Only one of them was ever checked before a release. The served copy had gone five months out of date as a result, and nothing would have caught it happening again. All three are now checked, and a release is refused if any of them falls behind.",
        ],
      },
    ],
  },
  {
    version: "0.59.8",
    date: "2026-07-31",
    sections: [
      {
        title: "Changed — release checks now use this project's own Node version",
        items: [
          "Nothing in the app changed — it schedules identically to v0.59.7, and no schedule, setting or saved project is affected.",
          "The automated checks that run before a release now read the version of Node.js this project pins, from the file kept alongside the source, rather than a version written separately into the checks themselves. The two were free to disagree with each other.",
        ],
      },
    ],
  },
  {
    version: "0.59.7",
    date: "2026-07-31",
    sections: [
      {
        title: "Fixed — a release with no date on it",
        items: [
          "Nothing in the app changed — it schedules identically to v0.59.6.",
          "Version 0.42.0 has been showing 2026-05-XX on this page since the day it was released. The date was a placeholder that never got filled in, and it was visible here the whole time — eighty-five days and eighty-two releases. It now reads 2026-05-07, the day the release was actually made.",
          "Every other release date on this page, and in the changelog file kept alongside the source code, has been checked. This was the only one, and the same check across the eight other SPERT® Suite apps found nothing.",
        ],
      },
      {
        title: "Added — a check that dates are real",
        items: [
          "Release dates are now verified automatically on every test run: each one has to be a day that actually exists, and the two copies of the changelog have to agree on it. Previously nothing looked at the dates at all — a release could carry a placeholder, or a day like February 30th, and every check would still pass.",
          "A written instruction to check for this by hand had existed since v0.47.0. Nothing ever ran it, and the placeholder it was meant to catch was already in the file when it was written. It is a test now.",
        ],
      },
    ],
  },
  {
    version: "0.59.6",
    date: "2026-07-31",
    sections: [
      {
        title: "Changed — the repository's changelog record",
        items: [
          "Record-keeping only. Nothing in the app changed — it schedules identically to v0.59.5.",
          "The last three releases that were listed here in the app but missing from the changelog file kept alongside the source code — v0.16.1, v0.16.3 and v0.16.4 — have now been copied across. The two records are complete and identical for the first time, covering all 217 releases back to v0.1.0.",
        ],
      },
    ],
  },
  {
    version: "0.59.5",
    date: "2026-07-31",
    sections: [
      {
        title: "Changed — the repository's changelog record",
        items: [
          "Record-keeping only. Nothing in the app changed — it schedules identically to v0.59.4.",
          "Thirty releases — v0.1.0 through v0.15.1 — have always been listed here in the app but had never been written into the changelog file kept alongside the source code. They have now been copied across word for word, so both records tell the same story back to the very first release. Three more, from the v0.16.x series, are still outstanding; they sit between existing entries rather than at the end, so they are being done separately, and they are tracked automatically in the meantime.",
        ],
      },
    ],
  },
  {
    version: "0.59.4",
    date: "2026-07-30",
    sections: [
      {
        title: "Changed — release checks",
        items: [
          "Release-process work only. Nothing in the app itself changed — it schedules identically to v0.59.3.",
          "Every proposed change is now checked automatically before it can be merged: the full test suite, the linter, a production build, and a check that the version number agrees everywhere it appears. This is the first automated checking this project has ever had — previously a green checkmark meant only that a preview had been built, not that the 2,105 tests had been run, because nothing ran them.",
          "The shared definition that lets this app and the Connect AI service understand each other is now checked automatically. Keeping the two copies identical had always been a written rule with a helper command, but the command only displayed a fingerprint for a person to compare by eye — nothing failed if the two ever drifted apart. That fingerprint is now verified on every test run.",
          "Added automatic checks that this changelog stays consistent with the copy kept in the repository, that the license file still matches the canonical copy shared across the suite, and that every file the app links to actually exists.",
        ],
      },
      {
        title: "Fixed — a missing release heading",
        items: [
          "Version 0.57.1 appeared on this page but had no heading of its own in the repository's changelog file — its notes had been absorbed into the 0.57.2 entry. The content was never lost; the release simply had no entry. It has been restored, and the new consistency check is what found it.",
        ],
      },
    ],
  },
  {
    version: "0.59.3",
    date: "2026-07-29",
    sections: [
      {
        title: "Fixed \u2014 the downloadable changelog file was out of date",
        items: [
          "Alongside the changelog you are reading, this app publishes a plain-text copy of its release history at spertscheduler.vercel.app/CHANGELOG.md. That copy had not been updated since March 2026 and was 43 releases behind, so anyone opening that address directly saw a version history that stopped last spring. It is now up to date.",
          "This page was never affected and has been correct throughout \u2014 it is built from a separate source inside the app. Only the directly-downloaded file was stale.",
          "A new automated check now compares the two on every test run and fails the build if they ever fall out of step again, so this cannot quietly recur.",
          "Nothing in the app itself changed.",
        ],
      },
    ],
  },
  {
    version: "0.59.2",
    date: "2026-07-29",
    sections: [
      {
        title: "Changed \u2014 the license now reserves the SPERT\u00ae brand",
        items: [
          "The license file has always required that the original author be credited, but it said nothing about the brand name itself \u2014 which left room to read the licence\u2019s freedom to copy and modify the code as carrying the name along with it. That was never the intent.",
          "Two clauses were added. The first names \"SPERT\", \"Statistical PERT\" and \"Estimation Made Easy\" as registered trademarks and \"GanttApp\" and \"MyScrumBudget\" as common-law trademarks, and grants no right to use any of them \u2014 alone, combined with other words, or as a logo. The second requires anyone who modifies the app to release it under a different name.",
          "The effect is that the code is still free to take, change and share, credit to the original author still has to travel with it, and the brand does not. The GNU GPL v3 text itself is unchanged.",
          "Two errors in this app\u2019s copy of the license were corrected at the same time: the heading carried the retired \"Statistical PERT\u00ae Software Suite\" name instead of \"SPERT\u00ae Suite\", and the additional terms were an older, weaker wording that left out both the ban on replacing the author\u2019s name with someone else\u2019s and the requirement that the credit appear somewhere visible in the interface. The retired name in this app is what prompted the review of all nine SPERT\u00ae Suite repositories.",
          "Nothing in the app itself changed.",
        ],
      },
    ],
  },
  {
    version: "0.59.1",
    date: "2026-07-29",
    sections: [
      {
        title: "Fixed — shared project members showed an internal account ID",
        items: [
          "When someone was added to a project through an emailed invitation, the sharing list could show a long string of random-looking characters instead of their name or email address. This happened whenever that person had used another SPERT\u00ae Suite app but had never personally signed into SPERT Scheduler.",
          "The sharing list now falls back to the shared suite-wide profile, so the name or email appears straight away \u2014 including for members who were added before this release. Nothing needs to be re-invited and no action is required.",
        ],
      },
    ],
  },
  {
    version: "0.59.0",
    date: "2026-07-27",
    sections: [
      {
        title: "Added — Load Sample Project",
        items: [
          "New to SPERT Scheduler, or want to see what a finished plan looks like before building your own? There is now a \"Load Sample Project\" button on the Projects page — in the header, and front and centre when you have no projects yet. One click creates a complete, fully worked example project you can open, explore, edit, or delete like any other.",
          "The sample is \"Cloud ERP Solution\": a vendor-neutral cloud ERP implementation run by a systems integrator, starting just after contract signature and finishing roughly fourteen months later. It contains 40 activities across six workstreams, 68 dependencies, 4 milestones, and 8 colour-coded section headers.",
          "It is built to teach the tool, not just to fill the screen. Dependency mode is on, so the Financials, Order Management, and CRM tracks genuinely run in parallel and re-converge at system integration testing — which means the Gantt chart, the critical path, and the schedule buffer all show real behaviour rather than a single straight line. All four distribution types appear, each matched to the character of the work: log-normal on the data-migration, integration, and testing activities where real projects develop long tails, and uniform on the two activities whose timing is controlled by outside parties.",
          "Every activity carries a plain-language description of its scope, two deliverables, three checklist tasks, and a notes field with practical completion advice and the \"gotchas\" that catch project managers out.",
          "The sample adapts to when you load it: the schedule starts on the next Monday and the milestone target dates move with it, so it always reads as a current, forward-looking plan. A US holiday calendar covering the schedule is included, and can be edited or removed like any other project calendar.",
          "Loading the sample more than once is safe. Each copy is fully independent, with its own identifiers, so edits to one never affect another or anything else in your workspace.",
        ],
      },
    ],
  },
  {
    version: "0.58.1",
    date: "2026-07-26",
    sections: [
      {
        title: "Internal — repository maintenance",
        items: [
          "Repository housekeeping only. No functional, data, or interface changes — SPERT Scheduler behaves identically to v0.58.0. Corrects a stale file path in a source-code comment and brings the project's internal version numbers back into agreement.",
        ],
      },
    ],
  },
  {
    version: "0.58.0",
    date: "2026-07-18",
    sections: [
      {
        title: "Added — Bulk add notes via Connect AI",
        items: [
          'Added a new Connect AI tool, scheduler_bulk_append_notes, that appends a note to many existing activities in a single call (up to 100). Previously an AI assistant had to add notes one activity at a time; now a request like "add a risk-to-watch note to every activity" is one operation instead of many. Each note is appended independently — any that would push an activity\'s notes past the 2000-character limit are skipped and reported as "too long" in the AI activity feed, while the rest apply. Note: appending is not idempotent, so re-running the same call adds the notes again.',
        ],
      },
    ],
  },
  {
    version: "0.57.10",
    date: "2026-07-18",
    sections: [
      {
        title: "Changed — Styling engine update",
        items: [
          "Updated the Tailwind CSS engine (4.2.4 → 4.3.0, with its matching Vite plugin). A routine maintenance update to the current stable release of the utility-CSS engine that generates the app's styling. Verified with a full visual smoke: the app renders identically in both light and dark mode, charts and the schedule grid display correctly, and the generated stylesheet is unchanged in size. No user-facing change.",
        ],
      },
    ],
  },
  {
    version: "0.57.9",
    date: "2026-07-18",
    sections: [
      {
        title: "Changed — Test-runner update",
        items: [
          "Updated the test runner (Vitest 4.1.5 → 4.1.6, with its matching coverage plugin). Development-only tooling — not part of the deployed application. The full test suite (2,065 tests across 94 files) and the mutation-testing dry-run both pass on the new version. No user-facing change.",
        ],
      },
    ],
  },
  {
    version: "0.57.8",
    date: "2026-07-18",
    sections: [
      {
        title: "Changed — Development tooling updates (lint / test)",
        items: [
          "Updated development-only tooling: ESLint 10.2.1 → 10.4.0, typescript-eslint 8.59.1 → 8.59.4, globals 17.5.0 → 17.6.0, and fast-check 4.7.0 → 4.8.0. These affect only the local linting and property-testing setup — none are part of the deployed application, and there is no user-facing change. The full test suite passes and linting shows no new findings.",
        ],
      },
    ],
  },
  {
    version: "0.57.7",
    date: "2026-07-18",
    sections: [
      {
        title: "Changed — React and state-library updates",
        items: [
          "Updated React (19.2.5 → 19.2.6) and Zustand (5.0.12 → 5.0.13). Routine maintenance updates to the current stable, well-soaked releases of the app's UI runtime (React / React DOM) and its in-memory state store (Zustand). There is no user-facing behavior change — the app boots, loads projects from local or cloud storage, and renders charts exactly as before. Verified against the full test suite and a live render check (project load + chart rendering).",
        ],
      },
    ],
  },
  {
    version: "0.57.6",
    date: "2026-07-18",
    sections: [
      {
        title: "Changed — Firebase SDK update",
        items: [
          "Updated the Firebase SDK (12.12.1 → 12.13.0). Firebase powers the app's optional cloud storage — account sign-in and cross-device project sync. This is a routine maintenance update to the current stable release; there is no change to how sign-in, sharing, or cloud sync behave, and no action is needed. Local-only use is entirely unaffected — the app runs with zero Firebase code when cloud storage isn't configured.",
        ],
      },
    ],
  },
  {
    version: "0.57.5",
    date: "2026-07-18",
    sections: [
      {
        title: "Security — Development-toolchain dependency updates",
        items: [
          "Cleared four security advisories in the app's build tooling. Updated the build tool (Vite 7.3.2 → 7.3.6) and pinned two transitive build/test dependencies to their fixed versions (esbuild 0.28.1 and qs 6.15.2, applied via npm overrides scoped to their exact parent packages), resolving four advisories flagged by npm audit — two in Vite, one in esbuild, and one in the qs query-string parser reached only through the mutation-testing toolchain. All four affect only the local development server and build step: they are absent from the deployed application, never reachable by end users, and additionally Windows-only and dev-server-only. There is no runtime, data, or behavior change — this is a supply-chain hygiene update. The two remaining, accepted npm audit entries (exceljs → uuid) are unchanged: their vulnerable code path is never exercised, and npm's only offered \"fix\" is a major downgrade of exceljs.",
        ],
      },
    ],
  },
  {
    version: "0.57.4",
    date: "2026-07-18",
    sections: [
      {
        title: "Security — AI Connectivity audit hardening",
        items: [
          "Hardened validation of AI-submitted edits. When a connected AI assistant submits changes, the app now validates them more strictly at the point they're applied in your browser: activity estimates are bounded to a sane maximum, dependency relationship types and lag values are checked against their allowed set and range, note text must be actual text, and the number of checklist/deliverable items in a single operation is capped. Malformed values are skipped with a clear reason in the activity feed instead of being stored — which, before this change, could in rare cases have left a project unable to reload. AI edit operations were already server-authored and never writable directly by a paired assistant; these checks are an additional safety layer.",
          "Clearer Read-Mode consent copy. The Connect AI consent screen now spells out that Read Mode shares your activity notes, descriptions, and checklist/deliverable text (not only the schedule and activity ids), so the disclosure matches what the AI actually receives.",
          "More resilient consent toggling. If turning Read Mode on or off fails to reach the server, the app now consistently reverts to the last confirmed state and stops the session rather than showing Read Mode as enabled when the server didn't record it.",
          "Reduced console exposure. If an AI operation errors, only its type and sequence number are logged — no longer the full operation payload, which could contain your own activity names and notes.",
        ],
      },
    ],
  },
  {
    version: "0.57.3",
    date: "2026-07-18",
    sections: [
      {
        title: "Fixed — Schedule exports now include constraint columns in sequential mode",
        items: [
          "Since 0.52.1 the activity grid shows the Constraint column in a sequential-mode scenario as soon as any activity carries a constraint — and sequential Monte Carlo honors those constraints when computing the very dates being exported. The XLSX and CSV schedule exports, however, still included the four constraint columns (Type / Date / Mode / Note) only in dependency mode, so a constrained sequential schedule exported its constraint-shifted dates with no explanation. Both exports now use the same rule as the grid: dependency mode always includes the constraint columns, and sequential mode includes them once any activity has a constraint. Dependency-only columns (floats, predecessors, successors) are unchanged, as is every export where no constraint exists.",
        ],
      },
    ],
  },
  {
    version: "0.57.2",
    date: "2026-07-18",
    sections: [
      {
        title: "Fixed — Connect AI session and feed corrections",
        items: [
          "Resuming an AI session after a page reload no longer resets the snapshot's progress marker. The Read-Mode snapshot carries an asOfSeq marker telling the AI how far its operations have been applied; previously, reconnecting to a live session after a reload wrote the next snapshot with asOfSeq 0 — below values the AI had already seen — which could make an assistant conclude its applied writes never landed. The marker is now seeded from the browser's saved per-session cursor on resume.",
          "The Read-Mode snapshot now refreshes when you switch scenarios or change your work calendar. Previously the snapshot only refreshed on a project edit, so switching the open scenario (or changing the global work week / holidays in Settings, which shifts every scheduled date) left the AI reading a stale view — including a wrong \"open scenario\" — until the next edit. Both now schedule the same debounced snapshot rewrite.",
          "The AI activity feed no longer mixes sessions. Feed rows were keyed by each operation's per-session sequence number, which restarts at 1 in every new session — so after a disconnect/reconnect, rows from two sessions could collide (duplicate React keys, with possible misrendered rows). Rows now carry unique keys, and disconnecting clears the feed, matching its session-scoped intent.",
        ],
      },
      {
        title: "Changed — Internal restructuring of the AI batch service (no behavior change)",
        items: [
          "The AI batch service was split along its existing seams into a four-module family: the op contract, the singular handlers with their shared item-level cores, the bulk/composite/reorder handlers, and the dispatcher. Public API, op semantics, and the AI op contract are all preserved exactly; the full pre-existing test suite passes unmodified.",
        ],
      },
      {
        title: "Dependencies",
        items: [
          "zod 4.3.6 → 4.4.3, jsdom 29.1.0 → 29.1.1 (the only outdated packages whose latest stable release is older than 60 days; all newer releases and all major-version bumps were deliberately deferred).",
        ],
      },
    ],
  },
  {
    version: "0.57.1",
    date: "2026-07-18",
    sections: [
      {
        title: "Changed — Connect AI prompt now advertises the reorder tool",
        items: [
          "The \"Copy prompt\" text for connecting an AI assistant now lists scheduler_reorder_activities under the Read-Mode tools, with how to use it: re-read the project immediately before calling, pass the complete current activity-id set in the order you want, and verify after. It spells out the mode dichotomy (in a sequential scenario reordering changes start/finish dates; in a dependency-mode scenario it changes display order only and no dates move — simulation results are cleared either way), the two rejection paths (invalid_order for a repeated id, stale_order for a missing or extra id — meaning the project changed, so re-read and rebuild), and that section-header bands follow their anchor activity so a visual grouping may shift. Prompt text only — the tool shipped in 0.57.0 and went live server-side first, so the assistant is never told about a tool the server cannot yet handle.",
        ],
      },
    ],
  },
  {
    version: "0.57.0",
    date: "2026-07-18",
    sections: [
      {
        title: "Added — Connect AI can reorder a scenario's activities",
        items: [
          "A connected AI assistant can now reorder the activities in a scenario (reorder_activities) — for example, \"put the activities in the order I'd present them to the client.\" You (via the AI) supply the full list of activity ids in the order you want; it must be exactly the scenario's current set, so the tool re-reads your project first and verifies afterward.",
          "What reordering does depends on the scheduling mode, and the AI is told which applies: in a sequential scenario, activities are scheduled in list order, so reordering changes start and finish dates; in a dependency-driven scenario the schedule follows the dependency graph, so reordering changes display order only — no dates move. Either way, simulation results are cleared and re-run, exactly as a manual drag-reorder already does.",
          "It is all-or-nothing and guarded against a stale view: the requested list must be an exact permutation of the scenario's current activities. A repeated id is rejected as an invalid order, and any missing or extra id is rejected as a stale order (the project changed since the AI last read it — it is asked to re-read and rebuild the list). Section-header bands stay in place and follow their anchor activity, so a visual grouping may shift when its activity moves.",
        ],
      },
      {
        title: "Note",
        items: [
          "As with the bulk tools, the new tool goes live server-side first; the \"Copy prompt\" text that tells your assistant about it ships in a follow-up (0.57.1) so the assistant is never told about a tool the server cannot yet handle.",
        ],
      },
    ],
  },
  {
    version: "0.56.1",
    date: "2026-07-18",
    sections: [
      {
        title: "Changed — Connect AI prompt now advertises the Phase 2 bulk tools",
        items: [
          "The \"Copy prompt\" text for connecting an AI assistant now lists the two new bulk tools and how to use them: scheduler_bulk_update_activities (patch names/estimates/confidence/distribution/descriptions across up to 100 activities in one call — absent fields unchanged, empty-string description clears, repeated ids apply in order) and scheduler_bulk_import (build a whole schedule — activities, milestones, assignments, dependencies — in one call, with the section order, the dependency all-or-nothing rule, and the not-found cascade spelled out). The general steering was widened from \"creating more than ~3 of anything\" to \"creating or updating more than ~3.\" Prompt text only — the tools shipped in 0.56.0 and went live server-side first, so the assistant is never told about a tool the server cannot yet handle.",
        ],
      },
    ],
  },
  {
    version: "0.56.0",
    date: "2026-07-17",
    sections: [
      {
        title: "Added — Bulk AI tools, Phase 2: update many activities and import a whole schedule",
        items: [
          "A connected AI assistant can now update many activities in one call (bulk_update_activities): change names, three-point estimates, confidence, distribution, or descriptions across up to 100 activities at once. Each activity patches only the fields you send — anything you omit is left unchanged, and an empty-string description clears it. Every activity is validated on its own; the ones that fail (e.g. an estimate where min ends up above max) are skipped individually while the rest apply.",
          "A connected AI assistant can now build an entire schedule in a single call (bulk_import): activities, milestones, milestone assignments, and dependencies together. Sections apply in order, so an assignment or dependency can safely reference an activity or milestone created earlier in the same call. If one activity or milestone is skipped, the assignments and edges that depended on it are skipped too (as \"not found\") rather than silently attaching to nothing.",
          "An import that includes dependencies is all-or-nothing: if the target scenario does not have dependency mode enabled (or it gets turned off before the import is applied), the whole import is declined with a single message instead of a half-built schedule. Re-running a completed import changes nothing — every item comes back as an already-present skip.",
        ],
      },
      {
        title: "Note",
        items: [
          "The two new tools go live server-side first; the \"Copy prompt\" text that tells your assistant about them ships in a follow-up so the assistant is never told about a tool the server cannot yet handle.",
        ],
      },
    ],
  },
  {
    version: "0.55.1",
    date: "2026-07-17",
    sections: [
      {
        title: "Changed — Connect AI prompt now lists the bulk tools",
        items: [
          "The \"Copy prompt\" text for connecting an AI assistant now advertises the four bulk tools and how to use them (batch sizing for activities; the cycle-ordering note for dependencies). Prompt text only — the tools shipped in 0.55.0 and went live server-side first, so the assistant is never told about a tool the server cannot yet handle.",
        ],
      },
    ],
  },
  {
    version: "0.55.0",
    date: "2026-07-17",
    sections: [
      {
        title: "Added — Connect AI can build a schedule in a handful of calls (bulk tools)",
        items: [
          "The AI connection gained four bulk tools: create many activities, milestones, milestone assignments, or dependencies in a single call instead of one call per item. A 27-activity / 34-dependency / 5-milestone project that used to need ~130 tool calls now takes four. Creating activities in bulk can also seed each activity's scope description and an initial note in the same call.",
          "Per-item results stay visible. A bulk call is all-or-nothing where it is queued, but items apply independently in your browser: the AI activity feed now shows how many items applied versus skipped and why — duplicate id, would-create-a-cycle, unknown reference, invalid estimate, limit reached. An acyclic dependency set still applies in full regardless of the order it was sent.",
          "Bulk dependency creation keeps the single-edge guardrails: it requires Read Mode and a dependency-mode scenario, and re-checks dependency mode in your browser before applying. If you turn dependency mode off between the AI's call and your browser applying it, the whole dependency call is skipped rather than half-applied.",
          "Internal robustness: closed a latent gap where the 2001st dependency on a scenario could be applied in memory and later make the project fail to load. No schema or simulation-engine change (SCHEMA_VERSION stays 23; ENGINE_VERSION stays 1.1.1).",
        ],
      },
    ],
  },
  {
    version: "0.54.1",
    date: "2026-07-17",
    sections: [
      {
        title: "Fixed — Schedule buffer no longer double-counts constraint waiting time",
        items: [
          "When a scenario waits on a hard date constraint — for example a \"Start No Earlier Than\" that parks an activity for weeks — the Schedule Buffer used to come out too large because it counted that idle waiting time twice. The buffer is now measured the same way the simulation measures duration, so \"Finish w/Buffer\" always matches the target-percentile date in the Percentile Summary. On a constrained project the buffer and the buffered finish date get noticeably tighter; unconstrained projects are unchanged.",
          "New \"Constraint delay\" figure. The summary card, printed report, and schedule export now show how many working days a scenario is waiting on hard date constraints, so the arithmetic reads cleanly: Duration + Constraint delay + Schedule Buffer = Duration w/Buffer. It appears only when there is a delay to explain.",
          "Schedule-health (Green/Amber/Red) target dates now use the same date math as the Percentile Summary, so a borderline health indicator may shift by a step. Finish dates for scenarios that start on a weekend or holiday — previously a working day early — are also fixed.",
        ],
      },
    ],
  },
  {
    version: "0.54.0",
    date: "2026-07-17",
    sections: [
      {
        title: "Fixed — \"Must Finish On\" and \"Finish No Earlier Than\" constraints now simulate finishing on the constraint date",
        items: [
          "When an activity had a hard \"Must Finish On\" or \"Finish No Earlier Than\" date constraint, the Monte Carlo simulation modeled it finishing one working day too early — even though the schedule and every date shown already put the finish on the constraint date. The simulation now matches, so the constrained percentiles are no longer understated by a day.",
          "This only affects projects that use a hard \"Must Finish On\" or \"Finish No Earlier Than\" constraint. After re-running the simulation on such a project, some of the higher percentiles may rise by up to one working day. Projects that use only \"Start No Earlier Than\" / \"Must Start On\" — or no hard date constraints — are unchanged.",
        ],
      },
    ],
  },
  {
    version: "0.53.4",
    date: "2026-07-16",
    sections: [
      {
        title: "Added — Projected finish dates and a copy button in the Percentile Summary",
        items: [
          "The Percentile Summary table (below the simulation charts) now shows a \"Finish date\" column next to \"Duration (days),\" giving the projected calendar finish date for each percentile from P5 to P99. Dates use the same working-day and holiday math as the rest of the schedule and follow your date-format preference; the P95 (target) row matches the \"Finish w/Buffer\" date on the summary card. The column appears whenever the scenario has a start date. (Correction in 0.54.1: this match held only for schedules without hard-constraint idle; the buffer was corrected to agree for all schedules in 0.54.1.)",
          "The Percentile Summary now has a copy-to-image button in its header — the same one the Distribution Histogram and Cumulative Distribution charts already have — so you can drop the table straight into a status report or email.",
        ],
      },
      {
        title: "Fixed — Copy-image icon on the Cumulative Distribution chart now lines up with the histogram's",
        items: [
          "The copy-image icon on the Cumulative Distribution chart sat lower than the matching icon on the Distribution Histogram, because the \"Finish by\" lookup row pushed it down. Both icons are now positioned in their panel's title row, so they align at the same height.",
        ],
      },
    ],
  },
  {
    version: "0.53.3",
    date: "2026-07-16",
    sections: [
      {
        title: "Changed — Projects can now hold up to 50 scenarios",
        items: [
          "The per-project scenario limit has been raised from 20 to 50. If you add a scenario every week — for example a weekly snapshot of an active project — a single project now comfortably holds more than a full year's worth, with room to spare. Existing projects are unaffected; you simply won't run into the old limit.",
          "The \"+\" (add) and clone buttons on the scenario tabs, and the \"import activities into an existing project\" flow, now show a clear message when a project is already at the 50-scenario maximum. Removing a scenario frees a slot again.",
        ],
      },
    ],
  },
  {
    version: "0.53.2",
    date: "2026-07-15",
    sections: [
      {
        title: "Fixed — Gantt chart in the PDF report shows more of each activity name",
        items: [
          "In the printed and PDF Gantt chart, long activity and section names were shortened with an \"…\" even when there was unused space in the name column — for example \"Respond to Vendor Questions\" showed as \"Respond to Vendor Questi…\". The name column is now filled to its real capacity, so names that fit are shown in full and only genuinely too-long names are shortened. This is a print-only change: the timeline and bars are unchanged, so charts for long, multi-year projects keep exactly the same spacing.",
        ],
      },
    ],
  },
  {
    version: "0.53.1",
    date: "2026-07-15",
    sections: [
      {
        title: "Changed — Friendlier message when a project can't be shown",
        items: [
          "Opening a project that's no longer in your list — because you just deleted it, it was un-shared or removed on another device, or you followed an old link — now shows \"This project is no longer available\" with a short explanation, instead of the error-sounding \"Project not found.\" The \"Back to projects\" link is unchanged.",
        ],
      },
      {
        title: "Added — AI Privacy Notice link in the footer",
        items: [
          "The footer now links the suite-wide AI Privacy Notice, alongside Terms of Service, Privacy Policy, and License. It explains how your data is handled when you use Connect AI; the link was already in the Connect AI consent dialog but had been missing from the footer since Connect AI shipped.",
        ],
      },
    ],
  },
  {
    version: "0.53.0",
    date: "2026-07-14",
    sections: [
      {
        title: "Fixed — Zero-uncertainty activities now schedule instead of silently breaking",
        items: [
          "An activity whose Min, Most Likely, and Max are all the same value (a fixed, no-uncertainty duration — e.g. a 7-day cruise) is now fully supported. Previously, with the default Triangular distribution, such an activity caused the Gantt chart and schedule to silently never appear — no error, no explanation, so the app looked broken. This also fixes the common workflow of laying out all your activities and dependencies before entering any real estimates: new activities default to 1/1/1, which now schedules cleanly as a 1-day bar. Any older project that contained such an activity — and couldn't be scheduled or simulated at all — will simply start working.",
        ],
      },
      {
        title: "Fixed — Schedule and simulation failures are now shown instead of swallowed",
        items: [
          "When a schedule or Monte Carlo run can't be computed (for example, an activity with an impossible estimate that arrived via import or an older file), the app now shows a clear message naming the affected activity, rather than a button that appears to do nothing. This covers the Gantt/schedule banner, the Run Simulation button, auto-run, the scenario comparison table, and schedule export.",
          "Calendar configuration problems now show the calendar-specific guidance for both kinds of misconfiguration — an all-non-working-week and an impossible date range / excessive-holiday run — where before only the first kind was recognized.",
        ],
      },
    ],
  },
  {
    version: "0.52.1",
    date: "2026-07-13",
    sections: [
      {
        title: "Changed — Constraint column now shows in sequential mode",
        items: [
          "When dependency mode is off, the activity grid's Constraint column now appears as soon as any activity has a scheduling constraint. Previously it only showed with dependency mode on, so a constraint you'd set was hidden in the grid — visible only on the Gantt chart or inside the activity's edit modal. With no constraints set, the column stays hidden and the Name column keeps the extra width, exactly as before.",
        ],
      },
    ],
  },
  {
    version: "0.52.0",
    date: "2026-07-12",
    sections: [
      {
        title: "Added — Activity Description field",
        items: [
          "Activities now have an optional Description — a plain-language summary of what the activity entails, separate from Notes. Use it to capture the scope you'd want to read back or hand off months later, when \"just a sentence or two\" is all you need (Tasks and Deliverables still cover structured breakdowns).",
          "Edit a description from the activity edit modal, in the General section right below Name and Status.",
          "Descriptions are included in the CSV and Excel schedule exports (a new Description column) and get their own section in the printable PDF report. Long descriptions and the Task/Deliverable Details columns now wrap in Excel instead of running off a single line.",
          "The Connect AI assistant can read and set descriptions: create_activity accepts a description, and a new set_activity_description tool overwrites it (an empty value clears it). Like renaming or re-estimating, setting a description clears the current simulation results until you re-run.",
        ],
      },
    ],
  },
  {
    version: "0.51.1",
    date: "2026-07-10",
    sections: [
      {
        title: "Added — Connect AI Guide on the About page",
        items: [
          "The About page now includes a downloadable Connect AI Guide (PDF), right next to the existing Quick Reference Guide. It's a printable walkthrough for pairing an AI assistant with your project using the Connect AI feature.",
        ],
      },
    ],
  },
  {
    version: "0.51.0",
    date: "2026-07-05",
    sections: [
      {
        title: "Added — Connect AI: work on your project with an AI assistant",
        items: [
          "You can now connect an AI assistant to the project you have open and let it read and edit your schedule for you. Click Connect AI, approve the connection, and you'll get a short pairing code to give your AI client. From then on the assistant can make changes — and each one is shown in a live feed as it happens. The app never sends your data to an AI on its own; it only applies the changes the assistant asks for, in order, through the same checks your own edits go through. Disconnect at any time to end the session.",
          "You stay in control with two levels of access. Read access lets the assistant see a snapshot of your project only. Edit access — which you approve separately — is required before it can change anything.",
          "What an assistant can do: create activities and update their three-point estimates, confidence, and distribution; add notes, checklist items, and deliverables; create and edit milestones and assign activities to them; and add, remove, or change dependencies (dependency mode must already be on for that scenario). What it can't do, on purpose: delete activities, milestones, scenarios, or projects; create or copy scenarios; change scheduling constraints or an activity's status; or start a simulation run.",
          "Works with both local and cloud-synced projects, and a whole set of AI changes can be undone in one step.",
        ],
      },
    ],
  },
  {
    version: "0.50.1",
    date: "2026-07-03",
    sections: [
      {
        title: "Fixed — protection against edits from outdated app versions (cloud)",
        items: [
          "Cloud projects saved by a newer version of SPERT Scheduler than the one you're running are now detected and set aside instead of being loaded with data missing. Previously — as noted in the v0.50.0 changelog — an out-of-date browser tab could load such a project without its newer fields and silently drop them for everyone sharing the project on its next save. This closes that gap.",
          "A project in this state appears in the dashboard's notice banner labeled \"Newer version\" with instructions to update the app. It is not shown in the project list and can't be edited from the outdated tab — and it is completely unharmed. The banner's Export and Delete recovery actions are hidden for this case, since the project isn't corrupted and deleting it would be a mistake; everything returns to normal once the tab picks up the current version.",
          "If a teammate on a newer version updates a shared project while you have it open in an outdated tab, the project is removed from view with an explanatory notification, and any unsaved edit in flight is stopped before it can overwrite the newer data. Refreshing the tab restores full access.",
        ],
      },
    ],
  },
  {
    version: "0.50.0",
    date: "2026-07-03",
    sections: [
      {
        title: "Added — override company holidays per project",
        items: [
          "You can now make a company-wide holiday a working day for a single project. The Calendar page's per-project converted work days panel is now a unified override editor: one date field and one chip list handle both weekend conversions and company-holiday overrides. Adding a holiday date asks for confirmation first, and when the holiday spans multiple days a \"Convert all N days\" button converts the whole range in one click — weekend days inside the range are never silently converted to work days.",
          "Project-specific holidays are absolute: only holidays that come from the company-wide calendar can be converted. Attempting to convert a project holiday is blocked with guidance to remove it from the project's holiday list instead.",
          "Override chips now show live status. If a holiday later lands on one of your converted dates, its chip grays out with an explanation — and when the date can be recovered (a company holiday shadowing a converted day), a one-click \"Convert to forced override\" action restores it.",
          "Fixed: with auto-run enabled, the simulation now re-runs automatically when calendar settings change (holidays, converted or forced work days, work week). Previously the displayed results could go stale until you edited something unrelated.",
          "Heads-up for shared cloud projects: teammates running an older version of the app won't see holiday overrides, and saving from an old version can drop them. Everyone sharing a project should refresh to the current version.",
        ],
      },
    ],
  },
  {
    version: "0.49.10",
    date: "2026-06-29",
    sections: [
      {
        title: "Improved — full activity names in the Dependencies panel",
        items: [
          "Linked activity names in the Dependencies panel are no longer cut off with an ellipsis. Each predecessor and successor name now shows in full — on one line when there's room, and wrapping to its own line (kept whole) on a narrow panel.",
        ],
      },
    ],
  },
  {
    version: "0.49.9",
    date: "2026-06-28",
    sections: [
      {
        title: "Maintenance — internal code-quality refactor",
        items: [
          "Reworked how the schedule's calendar-configuration error is computed internally so it is derived rather than set while the page renders, eliminating a React anti-pattern flagged during the recent tooling upgrade. This is an internal-only change with no effect on the app's behavior, your data, or any feature.",
        ],
      },
    ],
  },
  {
    version: "0.49.8",
    date: "2026-06-28",
    sections: [
      {
        title: "Maintenance — development dependency updates",
        items: [
          "Updated several development and testing dependencies (the lint plugin, property-testing, and browser-globals libraries) to their latest soaked minor releases. This is a tooling-only change with no effect on the app's behavior, your data, or any feature.",
        ],
      },
    ],
  },
  {
    version: "0.49.7",
    date: "2026-06-28",
    sections: [
      {
        title: "Maintenance — test toolchain refresh",
        items: [
          "Updated the test runner (Vitest) and mutation-testing tools (Stryker) to their latest patch releases. This is a development-tooling-only change with no effect on the app's behavior, your data, or any feature.",
        ],
      },
    ],
  },
  {
    version: "0.49.6",
    date: "2026-06-28",
    sections: [
      {
        title: "Maintenance — ESLint 10 toolchain upgrade",
        items: [
          "Upgraded the ESLint linter (9 → 10) and its React Hooks plugin (7.0.1 → 7.1.1). This is a development-tooling-only change with no effect on the app's behavior, your data, or any feature.",
          "Annotated a few existing, intentional React patterns to satisfy the stricter new lint rules; no runtime code changed.",
        ],
      },
    ],
  },
  {
    version: "0.49.5",
    date: "2026-06-27",
    sections: [
      {
        title: "Maintenance — TypeScript 6 compiler upgrade",
        items: [
          "Upgraded the TypeScript compiler from 5.9.3 to 6.0.3 (a major version). This is a build-time-only change with no effect on the app's behavior, your data, or any feature.",
          "Modernized the TypeScript project configuration for TypeScript 6 (removed a deprecated option and made path mappings relative); module resolution is unchanged.",
        ],
      },
    ],
  },
  {
    version: "0.49.4",
    date: "2026-06-27",
    sections: [
      {
        title: "Security — production dependency cleanup and Node 24 LTS adoption",
        items: [
          "Upgraded Firebase (12.11.0 → 12.12.1) and React Router (7.13.2 → 7.15.1), clearing a critical remote-code-execution advisory chain and several high-severity advisories in production dependencies.",
          "Refreshed the test and build toolchain (jsdom, @types/node) and adopted Node.js 24 LTS for local development and deployment.",
          "The remaining advisories are all dev/build-time only — two Windows-only Vite issues and a related esbuild issue (deferred to an upcoming follow-up), plus an export-library issue that only a breaking downgrade would resolve — and none reach the shipped app.",
        ],
      },
    ],
  },
  {
    version: "0.49.3",
    date: "2026-06-19",
    sections: [
      {
        title: "Security — updated the build toolchain to close three advisories",
        items: [
          "Upgraded the Vite build/development toolchain from 7.3.1 to 7.3.2 to close three published security advisories: two High-severity (an arbitrary file read via the dev-server WebSocket, and a server.fs.deny access-control bypass) and one Moderate (a path traversal in optimized-dependency source maps).",
          "This is a build-time-only change — Vite is not part of the shipped app — so there is no change to any feature, to your data, or to how the app behaves.",
          "Two remaining Windows-only advisories are intentionally deferred to a follow-up (around the end of July 2026), because their fix is in a Vite release that has not yet cleared our 60-day fresh-release waiting period.",
        ],
      },
    ],
  },
  {
    version: "0.49.2",
    date: "2026-06-10",
    sections: [
      {
        title: "Improved — export filenames now include a time-of-day stamp",
        items: [
          "Every file you export now has a THH-MM-SS time qualifier appended after the date (e.g. ...2026-06-10T15-48-30.json), so when several exports land in the same folder on the same day, the most recent one is obvious at a glance.",
          "Applies everywhere the app downloads a file: the per-tile single-project export, Settings → Export Projects, Settings → Schedule Export, the dashboard Export All / corrupted-project recovery exports, and the project-page schedule (XLSX/CSV) and simulation-results (CSV) exports.",
          "The time is your local wall-clock time and uses hyphens instead of colons so the filename stays valid on Windows, macOS, and Linux.",
        ],
      },
    ],
  },
  {
    version: "0.49.1",
    date: "2026-06-10",
    sections: [
      {
        title: "Added — one-click project export from the dashboard",
        items: [
          "Hover any project tile on the dashboard to reveal a new download icon — the first of the four icons in the tile's bottom-right corner. One click exports just that project as a JSON backup, with no trip to Settings → Export Projects.",
          "Exports are named spert-scheduler-<project name>-<date>.json, so each download is easy to attribute to a project (and to this app).",
          "It's the same JSON format as the Settings export and re-imports normally. Simulation results are excluded to keep the file small (the Settings export default), and global preferences are never bundled into a single-project export.",
        ],
      },
    ],
  },
  {
    version: "0.49.0",
    date: "2026-06-10",
    sections: [
      {
        title:
          "Improved — smarter forecasts for in-progress activities (conditional Monte Carlo sampling)",
        items: [
          'When an activity is in progress, the simulation now conditions on what it has observed — that the activity has already run for its elapsed time and isn\'t finished — instead of sampling as if it hadn\'t started. This fixes the classic "90%-done-for-three-weeks" optimism, where a long-running activity kept forecasting "almost done" no matter how far it overran.',
          'Each in-progress activity\'s Monte Carlo draws are conditioned on "duration > elapsed-so-far," so the P95 and the schedule buffer widen honestly as an activity slips — while the deterministic schedule and your published dates stay anchored to the plan.',
          'With Parkinson\'s Law turned off, an in-progress activity can no longer draw a duration shorter than the time it has already consumed (no more "finishing in the past").',
          "When an in-progress activity has run so long that its original estimate carries essentially no remaining information, the simulation flags it as model-exhausted rather than inventing a precise number — a prompt to re-estimate or split it. The simulation engine version advances to 1.1.0.",
          "Planned and complete activities, and all percentiles for projects without in-progress activities, are unchanged.",
        ],
      },
      {
        title:
          "Fixed — dependency-mode constraints in the synchronous simulation fallback",
        items: [
          "If the Web Worker failed to start and the simulation fell back to the main thread, dependency-mode runs silently ignored hard scheduling constraints (MSO/SNET/MFO/FNET), producing different percentiles than the normal worker path. The fallback now applies the same constraints as the worker.",
        ],
      },
    ],
  },
  {
    version: "0.48.0",
    date: "2026-06-04",
    sections: [
      {
        title: "Improved — redesigned project tiles on the dashboard",
        items: [
          "Grab anywhere on a project tile to drag and reorder it — the small dotted drag handle is gone. A single click still opens the project; a deliberate drag reorders it.",
          "Click a project's name to open it from the keyboard too (Tab to the name, then press Enter or Space).",
          "Action icons now live in the tile corners. The trash icon is always visible in the top-right; the share, archive, clone, and color-picker icons appear when you hover the tile (top-right delete, bottom-right archive/clone/color, bottom-left share).",
          "Deleting a project now uses the app's standard confirmation dialog (with dark-mode styling) instead of the plain browser pop-up.",
          "New Share icon (cloud mode, projects you own) opens a sharing dialog right on the dashboard — no need to open the project first.",
          "Choosing a tile color now tints the whole card with a soft wash of that color, in addition to the colored left edge, in both light and dark mode.",
          "The color picker moved to the bottom-right of the tile.",
        ],
      },
    ],
  },
  {
    version: "0.47.6",
    date: "2026-06-04",
    sections: [
      {
        title: "Improved — Gantt tooltips now wait for you to settle before appearing",
        items: [
          "Gantt tooltips (on activity bars, the finish-target line, and dependency arrows) now appear only after the cursor has rested on the same element for 1.5 seconds. Previously they appeared instantly and repositioned on every move, so sweeping the cursor across the chart popped a constant stream of flickering tooltips.",
          "Moving the cursor across the chart cancels each pending tooltip the moment you leave an element, so quick passes never surface a tooltip — you only see one when you deliberately pause on something.",
          "Once the delay elapses the tooltip still follows the cursor while you stay on that element, and the dependency-arrow highlight remains instant for responsive visual feedback.",
        ],
      },
    ],
  },
  {
    version: "0.47.5",
    date: "2026-06-03",
    sections: [
      {
        title: "Improved — resizable, taller Notes box in the Activity edit modal",
        items: [
          "The Notes field in the Activity edit modal (opened by clicking a Gantt bar or an activity's edit pencil) now opens at 5 lines instead of 3, showing two more lines of text without scrolling.",
          "A native grab handle in the bottom-right corner lets you drag the Notes box taller (vertical only) — the same handle style used elsewhere in the SPERT Suite. Because the resize is handled by the browser, releasing the mouse anywhere (even outside the modal or window) completes the resize cleanly.",
          "A minimum-height floor equal to the 5-line open size means you can grow the box but never drag it smaller than how it opens.",
        ],
      },
    ],
  },
  {
    version: "0.47.4",
    date: "2026-06-02",
    sections: [
      {
        title:
          "Fixed — Firestore serverTimestamp() write-path comments/test (internal) + Cloud Function timestamp consistency",
        items: [
          "Internal correctness and data-quality hardening around the updatedAt server timestamp written to spertscheduler_projects documents. No user-facing behavior change in the app itself.",
          "Corrected the v0.45.9 guard documentation and regression test. The comments in firestore-driver.ts and the test in firestore-driver.test.ts claimed the Firebase client SDK serverTimestamp() sentinel has no enumerable own properties and that the recursive sanitizeForFirestore pass degrades it to {}. That is not true for the installed SDK (firebase 12.11.0): the sentinel has an enumerable _methodName property, so the sanitizer rebuilds it as { _methodName: 'serverTimestamp' } — the exact shape that leaked into production project docs before v0.45.9 moved the sentinel to a post-sanitize sibling key. Comments now describe the real shape, and the test fixture uses the real production sentinel shape so the guard fails loudly (via reference-equality) if the sentinel is ever run back through the sanitizer. No behavioral change — all three current write paths (create, doSave, migrateLocalToCloud) were already correct.",
          "Cloud Function timestamp consistency (separate repo, deployed). The suite's claimPendingInvitations Cloud Function was writing updatedAt: Date.now() (a plain JS number) to spertscheduler_projects when a user claimed a project invitation — inconsistent with the Firestore Timestamp written by every other path. It now writes FieldValue.serverTimestamp(), so all live write paths to the collection produce a consistent Timestamp. Deployed to the spert-suite project; combined with the admin-tool patch of the existing pre-v0.45.9 sentinel docs, the collection is consistent end-to-end.",
        ],
      },
    ],
  },
  {
    version: "0.47.3",
    date: "2026-05-28",
    sections: [
      {
        title: "Fixed — local-mode projects and preferences reset on app reopen",
        items: [
          "In localStorage mode with Firebase configured, project data and user preferences could be reset when the app was reopened. This was a regression in v0.47.0–v0.47.2 (May 26–28, 2026); cloud-mode users and deployments without Firebase were never affected.",
          "Root cause: the onAuthStateChanged(null) Firebase callback — which fires on every page load to resolve the initial auth state — ran the sign-out cleanup sequence unconditionally, even when no user had ever signed in. At that moment StorageProvider's namespace effect had not yet run (it guards on authLoading), so the active namespace was still 'local'. The cleanup deleted every spert:project:local:* key in localStorage and reset all user preferences to defaults.",
          "The else-branch cleanup was added in v0.47.0 (audit finding E1-3) to clear residue after an externally-revoked session, but it was never gated for the initial-load case. The wasSignedIn flag added in v0.47.2 gated the recovery toast but not this cleanup call.",
          "The full impact while the regression was live: project tiles could appear briefly then vanish, or simply be empty on later reopens (projects reset); theme and default settings reset (preferences reset); last-active scenario tab reset (scenario memory reset).",
          "Fix: the cleanup call is now gated on hadSession — whether a non-null Firebase user was observed this page load. Genuine sign-out events (deliberate sign-out, ToS-mismatch forced sign-out, and externally-revoked credentials) are unaffected, and the v0.47.0 E1-3 hardening for revoked sessions is preserved (in-session revocation still runs cleanup). Two tests added: TC-5 (initial load does not clean up) and TC-6 (post-sign-in revocation still does). A test-only _resetSignOutFlagsForTests() export ensures test-order independence.",
          "Data already reset is not recoverable from localStorage. If you previously used Export All Projects, your .json export file is the recovery path.",
        ],
      },
    ],
  },
  {
    version: "0.47.2",
    date: "2026-05-28",
    sections: [
      {
        title: "Changed — surface the sign-out local-cache wipe to the user",
        items: [
          "When you sign out of cloud storage, SPERT Scheduler wipes the locally-cached copy of your cloud projects from this browser profile (v0.42.6 M4 hardening — prevents a shared device from leaking your data to the next user). Until now the wipe was completely silent across all three sign-out paths (deliberate sign-out, ToS version mismatch, externally-revoked credentials). A user who hadn't seen the auth event would return to an empty project list and reasonably conclude their data was lost.",
          "Deliberate sign-out (Path 1): the auth chip's Sign Out action now opens a confirmation modal explaining that locally-cached projects on this device will be removed and that the cloud-side data is unchanged. Cancel is default-focused (the non-destructive choice), matching the precedent set by KeepOrDiscardLocalModal.",
          "ToS mismatch or externally-revoked credentials (Paths 2 & 3): if the user's session ends without them having clicked Sign Out (token expiry, server-side revocation, forced sign-out from a ToS version bump), a persistent info toast now fires explaining what happened and that signing in again restores everything from cloud storage. The toast does NOT auto-dismiss — the default 3-second toast duration is too short for a 150+ character explanation of an empty project list. The user must dismiss it explicitly.",
          "Initial page loads with no auth session (no user ever signed in this session) suppress the toast — there is no cached state to explain.",
          "Classification is via two module-level flags in AuthProvider: expectedSignOut (set when the app initiates sign-out via useAuth().signOut()) and wasSignedIn (set when any authenticated user has been observed). The toast fires only when wasSignedIn && !expectedSignOut.",
          "The wipe itself is unchanged — the v0.42.6 security guarantee is preserved. The only difference is that the user is now informed.",
          "Regression tests added: 4 in SignOutConfirmModal.test.tsx (render + Cancel/Sign-out button behavior + default focus on Cancel) and 4 in AuthProvider.test.tsx (one TC per observable sign-out transition — Path 1 / Path 3 / initial-load-null — plus an explicit duration: 0 lock against future timeout normalization refactors).",
        ],
      },
    ],
  },
  {
    version: "0.47.1",
    date: "2026-05-27",
    sections: [
      {
        title: "Fixed — cloud storage create/delete races",
        items: [
          "Add Project race (critical, user-reported): in cloud storage mode, creating a new project produced a 'A project was removed because you no longer have access' toast followed by a 'Project Not Found' screen. Root cause was that addProjectListener was called synchronously in the 'create' branch before driver.create() resolved — the Firestore SDK sends the listen request and the setDoc request as independent operations and the listen frequently reached the server first, where the get rule evaluated against a null resource → permission-denied → the v0.45.3 eviction path fired. The listener is now attached inside the .then() callback of driver.create(), matching the loadAll and spert:models-changed paths which already gate on a confirmed Firestore read.",
          "Zombie reappear on delete — Path A (loaded project + concurrent edit): a project loaded via loadAll or spert:models-changed has a real-time listener attached. User clicks Delete. Before deleteDoc acks, a collaborator's server-side edit triggers an onSnapshot delivery. mergeProject sees existing === undefined and falls into the [...state.projects, merged] branch, re-inserting the deleted project. Fixed by refactoring unsubscribersRef from Unsubscribe[] to Map<string, Unsubscribe> (eliminating the now-redundant listenedIdsRef) and tearing down the project's listener inline in the 'delete' branch before driver.remove() fires.",
          "Zombie reappear on delete — Path B (fast add-then-delete during in-flight create): emitDelete fires before driver.create() resolves. No listener exists yet to tear down. When create eventually resolves, the .then() callback would normally attach a listener, whose initial snapshot would then re-insert the locally-deleted project. Fixed by adding a getProject(project.id) guard in the create's .then() callback — since deleteProject's set() runs before emitDelete fires, getProject is already undefined by .then() time and addProjectListener is skipped.",
          "Failed-create ghost project: if driver.create() rejects (network outage, transient backend error), the .catch() previously left the project in the local store. Each subsequent edit emitted emitSave → doSave → setDoc({mergeFields}) against a never-written document → Firestore's create rule rejected (no members in payload) → PERMISSION_DENIED on every keystroke. The .catch() now also calls driver.cancelPendingSave(project.id) (kills any debounced save the user armed during the in-flight create) and removeProjectLocally(project.id) (rolls back the local entry). removeProjectLocally is correct rather than deleteProject because the document was never written, so emitDelete / driver.remove() must not fire.",
          "Bug 2 explicitly retired in code comments: an earlier draft proposed chaining doSave calls behind the in-flight create. The Firestore SDK (memoryLocalCache) serializes writes from a single client through an internal mutation queue (FIFO), so driver.create()'s setDoc is always enqueued before any subsequent doSave() setDoc and the server processes them in submission order regardless of network latency. No chaining is needed; a comment in the 'save' branch documents the invariant in place of the absent code.",
          "Regression tests added: use-cloud-sync-create.test.ts (4 tests — TC-1 Bug 1, TC-2 Path B, TC-3 Path A, TC-4 failed-create rollback).",
        ],
      },
    ],
  },
  {
    version: "0.47.0",
    date: "2026-05-26",
    sections: [
      {
        title: "Fixed — cloud storage hardening (7 findings from dual audit)",
        items: [
          "Scenario notes textarea: added echo guard (local buffer + focus guard ref) preventing server-ack snapshots from overwriting in-progress typing. Per-keystroke commits preserved so undo/redo grouping continues to work correctly. Character count now reflects typed text during focus rather than the lagging store value (A3-1).",
          "Permission-denied eviction: pending debounced save is now cancelled before project is removed from local state, eliminating a spurious 'Cloud sync error' toast that appeared alongside the 'project removed' message (I2-1).",
          "Externally-revoked sign-out (token expiry) now runs full cleanup — zeroing in-memory state and clearing per-user localStorage — matching the behavior of user-initiated sign-out. All cleanup steps are idempotent for the double-run that follows explicit sign-out (E1-3).",
          "driver.load(): re-attaches owner from the raw Firestore document after Zod parse, matching the existing pattern in subscribeToProject and processProjectDoc (H2-1).",
          "spert:models-changed re-fetch: added data-loss guard matching the initial-load path; a transient 0-project response no longer wipes the in-memory project list (I1-1).",
          "setProjects: preserves in-memory simulationResults for already-loaded projects during re-fetches, applying the same mergeWithLocalSimulationResults helper introduced in v0.46.4. Benefits both the invitation-claim re-fetch path and the initial cloud load (SC1-1).",
          "Changelog date parsing: documented pre-merge grep guard scoped to the date: field to catch placeholder dates before they reach production (M3-1).",
        ],
      },
    ],
  },
  {
    version: "0.46.4",
    date: "2026-05-24",
    sections: [
      {
        title: "Fixed — simulation results no longer vanish moments after Run in cloud mode",
        items: [
          "In cloud storage mode, clicking Run Simulation showed results that then disappeared within a second. The bug did not occur in local mode and was invisible offline. Root cause was a Firestore-echo race against the Zustand store.",
          "setSimulationResults wrote the new run into the in-memory store and queued a cloud save. FirestoreDriver.save() (debounced 200 ms) calls stripSimulationResultsForCloud() before writing — simulation results are large, transient, and recomputable, so they never round-trip through Firestore.",
          "Firestore acknowledged the write and fired an onSnapshot echo with hasPendingWrites: false. The driver's existing hasPendingWrites guard catches only the optimistic local-write snapshot; this second snapshot passed through and reached mergeProject, which wholesale-replaced the in-memory project with a copy that had simulationResults: undefined on every scenario. The user's results were silently wiped.",
          "mergeProject now preserves in-memory simulationResults per-scenario (matched by scenario ID) when a snapshot arrives. Simulation results are local-only ephemeral state — we never accept them from a Firestore snapshot. Lookup-by-ID correctly handles collaborator scenario add/remove/reorder.",
          "setSimulationResults no longer emits a cloud save. The cloud save it triggered produced no useful Firestore delta (results are stripped on the way out) and was the most common trigger of the echo race. localStorage save is preserved.",
          "A new mergeWithLocalSimulationResults helper encodes the preservation logic at module scope to keep mergeProject's nested-function depth within lint limits.",
          "Known gap (documented in setProjects): the initial cloud-load and spert:models-changed re-fetch path still wholesale-replaces state. Acceptable today because the initial load runs before the user can compute anything, and models-changed only fires on invitation claims.",
          "Regression tests added: echo with simulationResults: undefined preserves the in-memory run; a remote-added scenario has simulationResults: undefined while existing scenarios retain theirs; setSimulationResults emits no cloudSyncBus save event.",
        ],
      },
    ],
  },
  {
    version: "0.46.3",
    date: "2026-05-24",
    sections: [
      {
        title: "Changed — About page QRG button label standardized",
        items: [
          "Renamed the QRG download button from \"Quick Reference Guide\" to \"Open Quick Reference Guide (PDF)\" so the label matches the canonical convention used across the SPERT® Suite (Forecaster, MyScrumBudget, AHP, Story Map).",
        ],
      },
      {
        title: "Fixed — footer \"Keyboard shortcuts\" link styled blue",
        items: [
          "The \"Keyboard shortcuts\" button in the global footer was the only footer link rendered in gray. All sibling links (Version, SPERT® Suite, Terms of Service, Privacy Policy, License) use the blue link color. Restyled to match.",
        ],
      },
    ],
  },
  {
    version: "0.46.2",
    date: "2026-05-24",
    sections: [
      {
        title: "Fixed — milestone names + project/scenario rename inputs no longer drop characters in cloud mode",
        items: [
          "v0.46.1 fixed the activity grid name input and section header name input against the cloud-sync echo race. v0.46.2 extends the same fix to two component files (MilestonePanel + the shared InlineEdit), covering three rename sites.",
          "Milestone name (MilestonePanel) — was a fully controlled per-keystroke input, identical to the pre-v0.46.1 activity name pattern.",
          "Project rename and scenario tab rename — both backed by the shared InlineEdit component, which had the same useState + sync useEffect pattern as pre-v0.46.1 BandHeaderRow (sync without focus guard, vulnerable to mid-typing overwrite from server-ack snapshots).",
          "InlineEdit was migrated to use useBufferedField internally; both call sites inherit the fix. To support InlineEdit's reject-empty-trim policy, the hook's onCommit callback now receives a controls argument (controls.reset()) that allows a caller to resync the buffer after a rejected commit — distinct from revertValue() (which reverts to the focus-time snapshot and arms the Escape/blur-suppress flag). BufferedFieldControls is exported from the hook for use at call sites.",
          "InlineEdit's Enter handler now calls inputRef.current?.blur() explicitly before exiting edit mode. The prior implementation relied on React firing a synthetic blur event during the conditional unmount of the focused input — version-inconsistent behavior. The explicit .blur() removes the dependency.",
          "Same behavioral semantics as v0.46.1 apply to all three sites: commit timing is now per-edit-session (focus loss / Enter / click-away) instead of per-keystroke; external rename while focused is suppressed (last-blur-wins); a focused-and-blurred-without-typing field does not overwrite remote updates that arrived during focus.",
        ],
      },
      {
        title: "Added — Escape revert on milestone name input",
        items: [
          "Pressing Escape on a milestone name input now reverts the typed text to the value at the time of focus. No Escape handling existed on this input before v0.46.2.",
        ],
      },
      {
        title: "Changed — Escape revert on InlineEdit (project + scenario rename) now uses focus-time snapshot",
        items: [
          "Previously, InlineEdit's Escape reset to the current prop value at the time of Escape. The new behavior reverts to the value at the time the user entered edit mode (the focus-time snapshot). In a concurrent-edit scenario, this means Escape shows the value the user saw when they started editing, not a value that arrived from a collaborator mid-edit. The display span shows the current store value once edit mode exits in both cases.",
        ],
      },
      {
        title: "Not migrated (intentionally)",
        items: [
          "The ActivityEditModal name field and notes textarea are not migrated. The modal uses useState(prop) initializers without a sync useEffect; while open, the modal's local state is not subscribed to external store updates. It commits atomically on the Save button with no per-keystroke write path. Migrating it to useBufferedField would not fix a real bug.",
          "The NewProjectDialog, NewScenarioDialog, and CloneScenarioDialog follow the same Save-button pattern and are similarly unaffected.",
        ],
      },
    ],
  },
  {
    version: "0.46.1",
    date: "2026-05-23",
    sections: [
      {
        title: "Fix — activity name and section header name inputs no longer drop characters in cloud mode",
        items: [
          "The activity name input and the section (band) header name input no longer drop or revert characters during cloud sync. The bug was structural and exposed in v0.45.7: per-keystroke controlled input + per-keystroke debounced cloud save means every debounced Firestore write produces a server-ack snapshot (hasPendingWrites: false) that flows back through subscribeToProject → mergeProject and replaces the project in the Zustand store with the value at debounce-fire time — silently overwriting any keystrokes typed since.",
          "Reverting v0.45.7's 500ms → 200ms debounce reduction is not the fix: fast typists hit the same race at 500ms, and the shorter window is needed to prevent losing click-driven changes on fast refresh. The fix is at the input layer.",
          "Both inputs now buffer their value in local state via a new useBufferedField hook. While focused, external state updates (Firestore echoes, undo, collaborator renames) are ignored. On focus loss the buffer commits to the store if and only if the typed value differs from the value the user saw when they focused the field (a focus-time snapshot, not compared against the live external value). A user who focuses and blurs without typing never overwrites a remote update that arrived while focused.",
          "Commit timing: name persists on any focus loss (Tab, Shift+Tab, Enter, click-away, modal open) — not per keystroke. Undo granularity changes from per-keystroke to per-edit-session.",
          "Enter (activity name) commits via the resulting blur and advances focus to the next tab-order field (Min in standard mode, ML in heuristic mode). Enter (section header) commits via blur and advances focus to the Add Activity button. Escape reverts to the value at the time the field was focused.",
          "Concurrent-edit note: if a collaborator renames a field while your cursor is in it, your focus-loss value wins (last-blur-wins; accepted for a primarily single-user tool).",
          "Follow-up (v0.46.2): the ActivityEditModal name field and notes textarea (highest impact remaining — long-form typing), milestone names, scenario rename, and project rename carry the same structural exposure and will be moved onto useBufferedField next.",
        ],
      },
    ],
  },
  {
    version: "0.46.0",
    date: "2026-05-23",
    sections: [
      {
        title: "Added — insert an activity at any position in the grid",
        items: [
          "The activity grid now supports inserting a new blank activity at any row position, not just appending to the bottom. Hover between any two rows to reveal an inline insert strip with a small ⊕ marker; click it to add a new activity at that exact position. The new row's name input auto-focuses immediately so you can type without an extra click.",
          "After an activity row: the new activity is spliced immediately after the hovered one. Existing bands are untouched.",
          "After a band header row: the new activity joins the band's section with correct anchor semantics in every case — single-band groups, multi-band shared-anchor groups (only bands at-or-before the clicked one re-anchor; later siblings keep their original anchor), and trailing bands (earlier trailing bands move with the new activity, later trailing bands stay trailing).",
          "Suppression rules: the strip is hidden on the last row in the grid (since \"+ Add Activity\" covers that case), on locked scenarios, and while any row is being dragged.",
          "Accessibility: the strip is mouse-accessible in this release, consistent with the existing edit-pencil precedent. Keyboard-driven positional insert is a planned follow-up.",
          "Implementation: new pure service functions insertActivityAfter and insertActivityAfterBand; new store actions insertActivityAfterActivity and insertActivityAfterBand that return the new activity's ID on success and pre-check the snapshot to avoid phantom undo + persist + cloud emit on no-op paths; useGridFocus extended with signalActivityAddById and an existence-check that defends the cloud-sync race; drag suppression wired through DndContext's lifecycle callbacks into local grid state.",
        ],
      },
    ],
  },
  {
    version: "0.45.9",
    date: "2026-05-22",
    sections: [
      {
        title: "Cloud — fourth pass: the actual root cause was a Zustand commit-order race",
        items: [
          "The Gantt color persistence bug we chased through v0.45.6 → v0.45.7 → v0.45.8 was never a Firestore problem. The real failure was a synchronous execution-order race: persist() calls cloudSyncBus.emitSave(projectId) synchronously while still inside the Zustand set((state) => ...) updater. The bus subscriber in use-cloud-sync.ts reads the project back via useProjectStore.getState(), which returns the COMMITTED state — but Zustand hasn't committed yet, so the bus handed driver.save() the PRE-update project. Firestore got the stale snapshot, onSnapshot echoed it back into local state, and the user's change was silently dropped.",
          "Why localStorage was fine: repo.save(project) inside persist receives the new project by argument and writes the correct data directly — it never re-reads getState(). Local-mode users never saw the bug.",
          "Why v0.45.6 helped partially: the deleteField() sentinels still removed the prior customs from Firestore even when the bus emit fired with a stale read, so stale colors from earlier sessions stopped resurrecting. The newly-picked color was never in any payload, ever. v0.45.7's debounce reduction and v0.45.8's mergeFields switch were both no-ops for this bug — they attacked the write semantics, but the right payload never reached the write path.",
          "Fix: persist() in use-project-store.ts now defers cloudSyncBus.emitSave with queueMicrotask. The microtask runs after the set() updater returns and commits, so the subscriber's getState() read sees the committed state. The microtask is consumed by the existing 200 ms debounce window — no perceptible delay.",
          "Secondary fix: serverTimestamp() was being silently corrupted into {} by the recursive sanitizeForFirestore pass — Object.entries(sentinel) returns [] for the Firestore FieldValue, so the sanitizer rebuilt it as an empty map. Production saves have been writing updatedAt: {} instead of a real server timestamp. doSave and create now attach updatedAt: serverTimestamp() AFTER the sanitize pass so the sentinel survives intact.",
          "Correction, recorded 2026-08-25 — see the v0.47.4 entry. The mechanism described in the item above is wrong. Object.entries() on the client serverTimestamp() sentinel has never returned an empty array: it returns a one-entry array carrying _methodName: 'serverTimestamp', so the shape that reached production was { _methodName: 'serverTimestamp' } and not {}. That was established at the time — eleven days later, against the SDK this release shipped on — and v0.47.4 records it. v0.47.4 corrected the code comments and the regression test but never this entry, which is why the two have disagreed since. The original text above is left exactly as written; v0.47.4 is the account to trust.",
          "Regression tests: persist → emitSave ordering test in use-project-store.test.ts subscribes to the bus, fires updateGanttAppearance with a new custom color, and asserts the subscriber sees the post-update state. Driver test mocks serverTimestamp() with a sentinel-shape object and asserts the same reference arrives at setDoc.",
          "Credit: independent codebase review caught what three rounds of Firestore-focused debugging missed.",
        ],
      },
    ],
  },
  {
    version: "0.45.8",
    date: "2026-05-22",
    sections: [
      {
        title: "Cloud — third pass: replace merge:true with mergeFields for Gantt color saves",
        items: [
          "Diagnosis: the v0.45.6 deleteField() fix worked for clearing stale sub-fields, but mixing deleteField() sentinels with regular values inside the same nested ganttAppearance map (deleteField for customPlannedColor next to a real string for customCompletedColor) was unreliable in practice — the freshly-set sibling value did not survive end-to-end. The Blue-preset-then-pick-green sequence kept losing the green Completed color even after waiting a long time before refresh.",
          "Switched doSave from { merge: true } to { mergeFields: [...] }. Each top-level field listed in mergeFields is wholesale REPLACED on the server document — no deep merge and no sentinels. The ganttAppearance map is now atomically swapped out on every save; cleared sub-fields are simply absent from the new map. Owner/members are explicitly excluded from mergeFields so the debounced save path never touches the ACL fields managed by create() and removeCollaborator().",
          "Removed sanitizeForFirestoreMerge() and its tests — no longer needed. Both create() and doSave() use the original strip-undefined sanitizeForFirestore now.",
          "Rewrote the v0.45.6 driver regression to assert the new mergeFields semantics: freshly-set color present in payload, cleared sub-fields absent (no sentinels), mergeFields contains ganttAppearance/scenarios/updatedAt and excludes owner/members.",
        ],
      },
    ],
  },
  {
    version: "0.45.7",
    date: "2026-05-22",
    sections: [
      {
        title: "Cloud — second pass: custom colors persist through fast browser refresh",
        items: [
          "Follow-up to v0.45.6. The deleteField() fix closed the deep-merge bug that resurrected stale customs, but exposed a separate race: click Blue preset → click green for Completed → fast Cmd-R, and the green save was lost because the 500ms debounce hadn't fired yet, the beforeunload flush only started the setDoc request, and the page unloaded before the network round-trip completed. v0.45.6's refresh-window toast suppression made the failure silent.",
          "Shortened the save debounce from 500ms to 200ms. 200ms still batches normal typing (most users have >250ms gaps between keystrokes) but is fast enough that click-driven changes commit before a manually-issued refresh. Rationale documented at the save() method in firestore-driver.ts.",
          "Added pagehide as a secondary flush trigger alongside beforeunload in use-cloud-sync.ts. pagehide is the standards-track replacement and fires more reliably on mobile and across the bfcache path. Both events route through the same handleBeforeUnload callback so the unload latch and pending-save flush stay in lockstep.",
          "Regression test in firestore-driver.test.ts locks the 200ms debounce window: no fire at 150ms, fires by 250ms.",
        ],
      },
    ],
  },
  {
    version: "0.45.6",
    date: "2026-05-22",
    sections: [
      {
        title: "Cloud — custom Gantt colors persist correctly + quieter refresh",
        items: [
          "Fix: custom Gantt bar colors no longer revert after a browser refresh in cloud mode. The Firestore save path uses setDoc with { merge: true } to preserve owner/members, but Firestore's deep merge means keys that transitioned to undefined locally (e.g. a preset click clearing customPlannedColor / customInProgressColor / customCompletedColor) were silently left in place on the server document. The sanitizer stripped those keys instead of marking them for deletion, so the stale values reappeared on next load. New sanitizeForFirestoreMerge in firestore-sanitize.ts replaces undefined map-keys with Firestore's deleteField() sentinel; doSave uses it, while create() keeps the existing strip-undefined behavior. Arrays still strip-undefined — they're atomic under merge:true and deleteField() is forbidden inside array elements.",
          "Suppressed the \"Cloud sync error — changes may not have saved. Check your connection.\" toast during two narrow false-positive windows: (a) the first ~2 seconds after the initial cloud load settles (where write-forward migration saves and other transient races can fire) and (b) any period after beforeunload has latched (where in-flight setDoc calls can race a hard refresh). Errors continue to log to the console regardless, and real connectivity errors during an active editing session still surface normally.",
          "New regression tests in firestore-sanitize.test.ts (merge sentinels for cleared keys, array element handling) and firestore-driver.test.ts (doSave payload contains the delete sentinel for cleared Gantt color fields).",
        ],
      },
    ],
  },
  {
    version: "0.45.5",
    date: "2026-05-22",
    sections: [
      {
        title: "Bug fix — no more phantom uncertainty hatching on completed activities",
        items: [
          "Completed activities without an actualDuration no longer render uncertainty hatching on the Gantt chart. The gate in computeActivityUncertaintyDays (src/core/schedule/deterministic.ts) previously required both status === 'complete' AND actualDuration != null to suppress hatching; if either was missing, the activity fell through to the planned/in-progress branch and picked up projectTarget − activityTarget hatching. Any status === 'complete' activity now returns hatchedDays = 0, with the solid bar falling back to the deterministic duration when actualDuration is missing.",
          "Mark-complete data consistency: the single-row status dropdown (UnifiedActivityRow.tsx) and the Activity Edit modal (ActivityEditModal.tsx) now default actualDuration to the scheduled deterministic duration when a user flips status to 'complete' without an actualDuration entered — mirroring the bulk Mark-complete path in UnifiedActivityGrid.tsx that already did this. Closes the entry point that left activities in the inconsistent state in the first place.",
          "Regression test added in deterministic.test.ts covering the complete-without-actualDuration case.",
        ],
      },
    ],
  },
  {
    version: "0.45.4",
    date: "2026-05-22",
    sections: [
      {
        title: "Section headers — inline rename in the Gantt + tinted rows in the grid",
        items: [
          "Section header names can now be edited directly on the Gantt chart by clicking the section label, mirroring the existing inline-rename behavior on activity names. Enter commits, Escape cancels, blur commits. The chart's input overlay reuses the same positioning math; for bands it looks up the band's slot from renderItems (the unified activity+band render list) rather than the activity-only rowIndex. Rename is disabled when the scenario is locked.",
          "In the Activity Grid, picking a color for a section from the band color picker now also paints the row background with a faint matching tint (default alpha 0.18). Choosing \"None\" reverts to the standard gray. The tint is derived in JS rather than via color-mix() so behavior matches the v0.44.3 cross-browser guarantees.",
          "New src/ui/helpers/color-utils.ts adds hexToRgb() and hexToTintedBackground() with their own tests. The latter returns null for invalid hex so callers fall back to default styling on garbage input.",
        ],
      },
    ],
  },
  {
    version: "0.45.3",
    date: "2026-05-22",
    sections: [
      {
        title: "Security — close three findings from the v0.45.2 audit",
        items: [
          "UID-namespace the spert:user-preferences and spert-scheduler:active-scenarios keys. v0.42.6 (M4) namespaced the project keys but left preferences and the last-active-scenario map under single shared keys. On a shared device, if User A's session ended without an explicit sign-out (crash, tab close), the next user on the same browser could pick up A's preferences — especially in local mode, where no cloud sync overwrite fires. Both keys now key as :{namespace} (\"local\" when signed out / local mode, UID when cloud). Sibling pattern to local-storage-repository.ts. Pre-v0.45.3 unscoped keys auto-migrate to :local on module load with read → write-and-verify → delete ordering so a mid-migration crash leaves data under both keys, never under neither. clearPreferences and clearAllLastScenarios now scope to the active namespace only.",
          "Bump simulation generation on mode-switch teardown. The sign-out cleanup in StorageProvider calls bumpSimulationGeneration() before cancelPendingSaves() so any worker callback still in flight short-circuits before touching the about-to-be-cleared store. The useCloudSync mode-switch teardown (Cloud → Local, including the Discard path) skipped the bump and relied on updateScenarioInList no-op'ing on missing IDs. That's benign today but a defense-in-depth gap. The hook now matches the registry's ordering: bump first in both the cleanup return and the Cloud → Local else branch.",
          "Evict the local mirror on permission-denied snapshot errors. When a project owner removes another member, the removed member's open onSnapshot subscription fails with permission-denied. The error callback used to log and drop the listener ID, but leave the project in the in-memory store — the user kept seeing stale data with no signal they'd lost access. New removeProjectLocally store action — strictly analogous to deleteProject minus cloudSyncBus.emitDelete — is called from the subscribeToProject error path when code === \"permission-denied\". Surfaces a user-friendly toast (\"A project was removed because you no longer have access.\") so the user understands what happened.",
          "1,520 tests passing (up from 1,505 — 15 new tests cover namespace isolation, legacy-key migration idempotency, mid-migration crash recovery, and cross-namespace clear* scoping for both preferences and scenario memory).",
        ],
      },
    ],
  },
  {
    version: "0.45.2",
    date: "2026-05-22",
    sections: [
      {
        title: "Refactor — extract clean seams across files modified since v0.42.5",
        items: [
          "project-service.ts: cloneScenario's two ID-remap passes (activities + milestones) now share a generic cloneWithIdRemap helper that returns { items, idMap }. Behavior unchanged; covered by existing tests.",
          "ProjectPage.tsx: the 40-field useShallow store selector that dominated the top of the component is now useProjectActions() in src/ui/hooks/use-project-actions.ts. Same fields, same subscription semantics.",
          "PrintableReport.tsx: print-only section JSX extracted into seven sub-components in src/ui/components/print-sections.tsx (Summary, Activity Table, Dependencies, Constraints, Item Table, Milestones, Simulation Results). The main component is now a clean composition. No visual or print-output change.",
          "UnifiedActivityGrid.tsx: focus and selection state extracted into useGridFocus and useGridSelection hooks in src/ui/hooks/use-grid-state.ts. Add buttons call signalActivityAdd() / signalBandAdd() instead of poking useRef.current = true. Identical keyboard, drag, and bulk-action behavior.",
          "All 1,505 tests pass; lint baseline unchanged at 18 errors / 1 warning. No dependency upgrades and no changes to the import subsystem.",
        ],
      },
    ],
  },
  {
    version: "0.45.1",
    date: "2026-05-22",
    sections: [
      {
        title: "Gantt chart — Finish Target now always visible when toggled on",
        items: [
          'Fix: when the "Finish Target" toggle is on and the target date falls past the buffered project finish, the dashed target line is now drawn at the right edge of the Gantt chart instead of being silently clipped out of view. The empty stretch between the buffer line and the target marker visualizes available slack to target.',
          "The timeline range automatically extends to include the target date in both the interactive Gantt and the printable PDF report. Bars compress proportionally in fit-to-window mode; fixed-density (week/month) modes scroll further.",
          "Tick suppression now also avoids drawing a quarter, month, or semi-annual tick gridline directly underneath the target dashed line — preventing a visual merge when the target falls on a tick boundary.",
          'Label cleanup: the Gantt appearance toggle "Show Finish Target Date" is renamed to "Finish Target" — shorter and matches the "Finish Target" field label in the project summary card. The chart legend entry "Target" is also renamed to "Finish Target" so the legend mirrors the canonical name. The compact "Target" label that sits directly above the dashed line on the chart is unchanged — its position next to the line provides its own context.',
        ],
      },
    ],
  },
  {
    version: "0.45.0",
    date: "2026-05-22",
    sections: [
      {
        title: "New Feature — Section Headers",
        items: [
          'New "+ Section" button next to "+ Add Activity" inserts a section header at the bottom of the list; drag it to any position',
          "All activities following a section header appear below its label on the Gantt chart",
          "Each section header has an editable name, an optional color chosen from a palette, and a delete button",
          "Up to 50 section headers per scenario are supported",
          "Locked scenarios prevent all changes to section headers",
          "Section headers appear in the Gantt chart as a bold label with a horizontal rule spanning the full chart width",
          "Section headers appear in printed PDF reports",
          "Section headers appear in CSV and Excel exports as labeled rows",
          "CSV and Excel re-import skips section rows without error; section labels are not reconstructed on re-import — export to JSON to preserve section headers across export/import round-trips",
          "Section headers carry no scheduling logic and do not affect simulation results",
        ],
      },
    ],
  },
  {
    version: "0.44.3",
    date: "2026-05-22",
    sections: [
      {
        title: "Scenario comparison — table copy actually works now",
        items: [
          "Fix: the comparison-table copy button was still failing in v0.44.2. Root cause: the table's alternating-row class compiles in Tailwind v4 to a color-mix(in oklab, ...) expression that html2canvas couldn't parse. The neutralizer now recognizes oklch, oklab, and color-mix and routes all three through Canvas2D's fillStyle. Every copy-image button in the app benefits — same fix applies wherever Tailwind v4 opacity modifiers are used in a captured region.",
        ],
      },
    ],
  },
  {
    version: "0.44.2",
    date: "2026-05-21",
    sections: [
      {
        title: "Scenario comparison — copy fixes",
        items: [
          "Fix: the copy-image button on the metrics table now works. Failure was caused by html2canvas being unable to compute bounds on a bare wrapper div inside the inline-block + overflow-hidden comparison container; the captured element now has explicit bg-white + inline-block styling.",
          "Fix: removed a duplicate copy button that was floating in the top-right of the cumulative distribution chart. The component-internal button predated the v0.44.0 chrome additions and was no longer needed once the parent provided its own.",
          "Copy failures now log the underlying error to the browser console in addition to showing the toast — useful for diagnosing future issues.",
        ],
      },
    ],
  },
  {
    version: "0.44.1",
    date: "2026-05-21",
    sections: [
      {
        title: "Scenario comparison — copy button placement fix",
        items: [
          "The copy-image button on the comparison table was overlapping the rightmost scenario name when names were long. Replaced the floating top-right placement with a header bar above the table (label on the left, copy button on the right). The CDF chart got the same chrome treatment for consistency. Neither header is in the captured screenshot — what you paste is still the data alone.",
        ],
      },
    ],
  },
  {
    version: "0.44.0",
    date: "2026-05-21",
    sections: [
      {
        title: "Gantt customization",
        items: [
          "The Completed bar color can now be customized per project, just like the Planned and In Progress bar colors. Choose a custom color from the swatch picker in the Gantt appearance panel, or click any color preset to reset all three back to the preset's values.",
        ],
      },
      {
        title: "Scenario comparison",
        items: [
          "The scenario comparison view now has two copy-image buttons — one for the metrics table and one for the cumulative distribution chart. One click copies a clean PNG to your clipboard; paste directly into slides, docs, or any program that accepts images.",
        ],
      },
    ],
  },
  {
    version: "0.43.0",
    date: "2026-05-20",
    sections: [
      {
        title: "Import — Level 4 retrograde",
        items: [
          "Import now detects name conflicts in addition to ID conflicts, with separate per-conflict resolution (skip / replace / copy). ID conflicts default to 'skip' (avoiding silent overwrite); name conflicts default to 'copy' (incoming is probably worth keeping).",
          "In cloud mode, the file picker now waits for your projects to finish loading before enabling — preventing imports against an empty list during sign-in or invitation-claim refresh. An amber notice explains the wait.",
          "If your cloud projects loaded (or were refreshed by a peer invitation claim) while a preview was open, the conflict list rebuilds automatically and an amber banner reports what changed (conflicts that vanished, new conflicts, kind changes).",
          "Copying an imported project now produces a disambiguated name (e.g., \"Q4 Plan (Copy)\", \"Q4 Plan (Copy 2)\") with fully regenerated internal IDs — re-importing the same file no longer creates aliased scenarios or activities.",
          "Fix: replacing a cloud-shared project on import now preserves its owner, sharing settings, creation date, and archived status. Previously the imported file's owner field could overwrite these (the rules engine prevented data loss, but the metadata was silently changed in the in-memory state).",
          "Fix: importing a file that includes user preferences now offers an opt-in toggle (default off) to apply them. Previously the preferences field in the export was silently ignored.",
          "Fix: importing an activity CSV into a new project no longer trips the new conflict guards — the unconditional-add path is preserved via a typed escape-hatch.",
          "Fix: stale error state from a prior bad file pick is now cleared when a new file is selected, in both the project-bundle and activity-CSV import surfaces.",
        ],
      },
      {
        title: "Internal",
        items: [
          "New useImportState hook centralizes the import state machine (idle / error / preview / applying / done) with named transition helpers and reactive cloud-data-readiness guards. ImportSection is now a thin controlled view.",
          "Store action importProjects rewritten as a decision-based action returning ImportOutcome. Decisions carry kind ('id' | 'name') and originalExistingId for Layer 2 stale-data guards (the same Layer 2 protections that prevent silent data clobber when peers mutate the workspace between preview and confirm).",
          "Layer 2 drift guards symmetric across ID-conflict-replace and name-conflict-replace branches — if a target disappears AND a new collision appears, the project is added to outcome.driftSkipped rather than written.",
          "New cloudDataLoaded reactive store field, written at 7 sites in use-cloud-sync.ts (4 initial-load + 3 model-refresh) so peer-invitation refreshes re-validate any open preview.",
          "Applying-state observability uses flushSync + a setTimeout(0) macrotask yield so aria-busy commits to the DOM and the browser paints the spinner before the synchronous merge runs.",
          "Double-confirm protection via inFlightRef apply-active ref — closure-stale state guard alone is insufficient because rapid clicks can re-enter the same useCallback closure before React commits.",
        ],
      },
    ],
  },
  {
    version: "0.42.6",
    date: "2026-05-09",
    sections: [
      {
        title: "Security",
        items: [
          "H3 (paired app-code fix) — findUserByEmail in firestore-sharing.ts now passes limit(1) to the Firestore query. Pairs with the spertscheduler_profiles rule split (allow get + limit-bounded list). Both sides now hold the line independently. Closes the bulk profile-enumeration vector that allowed any signed-in user to harvest the entire Scheduler user roster (emails, displayNames, photoURLs) in a single getDocs(collection(...)) call.",
          "M1 — Runtime role validation in bulk-invite. BulkSharingSection.handleSend now refuses to call the sendInvitationEmail Cloud Function unless role is exactly 'editor' or 'viewer'. New isValidInviteRole type-guard helper in invitation-utils.ts. Defense-in-depth: TypeScript narrowing is erased at runtime, so a DOM/devtools modification of the <select> could otherwise feed any string to the CF.",
          "M2 — Worker simulation results discarded post-sign-out. New simulation-cancellation module exports a generation counter; useAutoRunSimulation and ProjectPage.handleRunSimulation capture the generation at dispatch and short-circuit if it doesn't match at result-time. Sign-out cleanup registry calls bumpSimulationGeneration() first. The worker is not terminated (terminating mid-run can leave the worker unrecoverable); discarding the result downstream is functionally equivalent and structurally safer.",
          "M3 — Auth-guarded beforeunload flush. useCloudSync.handleBeforeUnload now returns early when user is null. Closes a race where session expiry between handler registration and tab close would attempt a Firestore write with revoked credentials, silently swallowed.",
          "M4 — UID-namespaced localStorage keys. Project keys moved from spert:project:{id} to spert:project:{namespace}:{id} where namespace is 'local' for signed-out users and {uid} for cloud users. Cross-user data visibility is now a structural guarantee rather than procedural. Existing unscoped keys migrate to 'local' on module load using read → write-and-verify → delete ordering so a mid-migration crash leaves duplicate data, never lost data.",
          "M5 — Architectural-security-model comments. Added a SECURITY MODEL block above the spertsuite_invitations rule documenting that allow write: if false is the architectural backstop for the resend cap and emailSendCount tamper-proof guarantee. Mirrored the comment above BulkSharingSection.handleResend so v0.43.x's LegacySharingSection cleanup cannot accidentally remove the security-model documentation.",
        ],
      },
      {
        title: "Internal",
        items: [
          "New src/infrastructure/simulation/simulation-cancellation.ts module (5 unit tests).",
          "LocalStorageRepository API extended with optional namespace constructor argument; legacy-key migration runs once at module load (10 unit tests covering namespace switching, constructor override, migration, idempotency, ordering safety).",
          "isValidInviteRole type guard added to invitation-utils.ts (4 unit tests).",
          "findUserByEmail test added (2 tests verifying limit(1) is passed to the query and email normalization).",
          "Test count: 1310 → 1333 (+23 new security-fix tests).",
        ],
      },
    ],
  },
  {
    version: "0.42.5",
    date: "2026-05-09",
    sections: [
      {
        title: "Internal",
        items: [
          "Refactor pass — large-file decomposition along clean seams. ActivityEditModal.tsx (1193 → 893 LOC) sheds ScheduleContextRow, Section, DependenciesDisplaySection, ScheduleAnalysisSection, and the pure computeConstraintUpdates helper into a new activity-modal-sections.tsx. New activity-modal-sections.test.ts covers computeConstraintUpdates (7 tests).",
          "UnifiedActivityRow.tsx (801 → 691 LOC) sheds the pure tab-navigation helpers (constraintBadgeClass, constraintBadgeLabel, maxTabTarget, buildTabFieldOrder, handleOffOrderTabNav, getActivityRowIds, handleCrossRowTabNav, handleInRowTabNav) into a new unified-activity-helpers.ts. New unified-activity-helpers.test.ts covers all eight helpers in isolation (35 tests) — closing a coverage gap where keyboard-navigation logic was previously only exercised through full-row integration paths.",
          "schedule-export-service.ts (519 → 237 LOC) splits the orthogonal CSV and XLSX formatters into export-csv-formatter.ts (exportScheduleCsv) and export-xlsx-formatter.ts (exportScheduleXlsx, xlsxSanitize). The service module retains all shared builders (buildSummaryData, buildGridRows, buildPredecessorMap, buildSuccessorMap) and re-exports the formatters so existing imports — including schedule-export-service.test.ts — continue to work unchanged.",
          "No production behavior change. No dependency upgrades (every available upgrade was either inside the 60-day fresh-release window or required major-version owner approval).",
        ],
      },
    ],
  },
  {
    version: "0.42.4",
    date: "2026-05-08",
    sections: [
      {
        title: "Fixed",
        items: [
          "Invitation banner reload-loop on auto-fail. Effect 4's 30-second grace timer in useInvitationLanding transitioned to 'idle' without consuming the INVITE_SESSION_KEY first. After auto-fail, late spert:models-changed events gated on the key could re-fire the banner. The same hygiene now applies in dismiss(), so all three exit paths from pre_auth (claim-success in Effect 3, timeout in Effect 4, manual dismiss) consume the key symmetrically. (Lesson 59.)",
          "Post-send refresh in BulkSharingSection no longer fail-fast. After a successful bulk-invite send, the members-list and pending-invitations refreshes ran sequentially with await, so a transient rejection in the first blocked the second from updating. Now wrapped in Promise.allSettled so each list refreshes independently. Each callback already swallows its own errors, so no extra logging needed at the call site. (Lesson 64.)",
          "Members-fetch failures in BulkSharingSection now surface visibly. Previously the loadMembers catch silently swallowed errors — a transient Firestore failure left the list rendering empty with no signal to the user that anything went wrong. The boolean isOwner check is replaced with a four-state OwnerStatus enum (loading | owner | not-owner | error); the error state replaces the section's inner content with \"Couldn't load sharing details. Refresh the page to try again.\" while keeping the section header collapsible. Synchronous ownership derivation from project.owner (Lesson 38) is preserved; non-owners still see the members list (informational), only the bulk-invite form is owner-gated — matching pre-existing UX. (Lesson 60.)",
        ],
      },
    ],
  },
  {
    version: "0.42.3",
    date: "2026-05-07",
    sections: [
      {
        title: "Changed",
        items: [
          "Invitation banner restyled as a centered card. The pre-auth invitation prompt now renders as a max-w-lg (512px) centered card instead of a full-width banner spanning the page. The dismiss × is anchored to the card's top-right corner instead of floating ~800px from its content. A subtitle (\"Sign in to claim your invitation.\") clarifies the call-to-action below the headline. Visual hierarchy bumped to text-base font-semibold for the headline. Behavior — state machine, dismiss handler, ToS gate, mutual-exclusion with FirstRunBanner / LocalStorageWarningBanner — all unchanged.",
        ],
      },
    ],
  },
  {
    version: "0.42.2",
    date: "2026-05-07",
    sections: [
      {
        title: "Fixed",
        items: [
          "Invite-link landing now triggers the sign-in banner. Pasting https://scheduler.spertsuite.com/?invite=<token> into a fresh browser correctly captures the token and prompts Google/Microsoft sign-in. Previously the token was silently discarded because the router's index redirect (<Navigate to=\"/projects\" replace />) fired its useEffect deepest-first — stripping the query string before Layout's useInvitationLanding Effect 1 could read it. The URL capture now runs at module load (synchronously, before any React rendering), decoupling it from effect-ordering entirely. Effect 1 now owns only the React-state transition.",
        ],
      },
    ],
  },
  {
    version: "0.42.1",
    date: "2026-05-07",
    sections: [
      {
        title: "Fixed",
        items: [
          'Bulk-invite result chips now show the email. "✓ Added" and "✉ Invited" rows were rendering with the email missing because the client mistyped the Cloud Function\'s response — the CF returns string[] for added and invited, not {email, ...}[]. (✗ Failed rows were unaffected; that array type was already correct.)',
          'Sharing section width — Members list, bulk-invite form, and Pending invitations are now constrained to max-w-3xl (768px) instead of spanning the full project-page width. Eliminates the "controls floating off across the screen" effect on wide monitors. Applied to both the active BulkSharingSection and the dormant LegacySharingSection (rollback path) for consistency.',
        ],
      },
    ],
  },
  {
    version: "0.42.0",
    date: "2026-05-07",
    sections: [
      {
        title: "Added",
        items: [
          "Bulk-sharing invitation system — project owners can paste multiple email addresses to invite collaborators at once. Existing SPERT Scheduler users are added to the project immediately; new users receive an invitation email and claim the project automatically when they sign in. Invitations carry editor or viewer roles. The Sharing section grows a textarea with comma/newline/semicolon-tolerant input, a role select, and chips listing the result of the call: ✓ Added, ✉ Invited, or ✗ Failed (reason).",
          "Pending invitation management. When invitations are outstanding, the Sharing section shows a list with a Resend button (capped at 5×) and a Revoke button (with confirmation dialog). The send-count display (N/5) greys out at the cap. Revoking removes the invitation immediately so the recipient can no longer claim it.",
          "Invite link landing flow. A user arriving at scheduler.spertsuite.com?invite=<token> sees a precedence banner that prompts sign-in and auto-switches to cloud storage if their local data is empty (Lesson 28: never wipe local projects). Once signed in, the invitation is claimed automatically and the banner shows the model names just unlocked. The token is stripped from the URL on capture so it never persists in browser history.",
          "Suite-wide profile collection. Every sign-in now writes a profile doc to spertsuite_profiles/{uid} in addition to the existing spertscheduler_profiles/{uid} doc — the bulk-invite Cloud Function reads the suite-wide collection to discover existing users across SPERT apps. No visible UX change.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "Sharing section visible immediately on new and cloned projects (latent v0.41.0 regression — Lesson 38). Previously, after Add Project or Clone Project in cloud mode, the Sharing section was suppressed until a page reload because the in-memory Project carried no owner field. The store now seeds project.owner at create/clone time, the Firestore load paths re-attach _owner as owner, and the snapshot listener preserves the field after each Zod parse.",
          "AuthProvider callback restructure. setLoading(false) now fires unconditionally as the first statement of every onAuthStateChanged callback, eliminating a transient loading-stuck state on the ToS-stale sign-out path (the early-return previously skipped it). setUser(...) is now a single call site at the bottom of the callback. Defensive — the symptom was brief but real.",
        ],
      },
      {
        title: "Changed",
        items: [
          "Profile writes now use updatedAt (server timestamp) instead of lastLogin. Existing Firestore docs retain the old field; new writes add the new one.",
          "Microsoft display names in 'Last, First' form are now normalized to 'First Last' at profile write time, not just at read time. The UI display was already normalized via getDisplayName; this changes the stored value.",
          "Member removal in the Sharing section now routes through FirestoreDriver.removeCollaborator (atomic transaction with three app-side guards) — same end state as the deleted removeProjectMember helper, simpler call surface.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Feature gate. New INVITATIONS_ENABLED flag in src/app/featureFlags.ts. Ships flag-off in v0.42.0 and is flipped on in PR 3 (single-line change, no version bump — suite canonical pattern).",
          "Project.owner: string | null is now a required schema field. Zod default null covers existing local docs and import paths; addProject(name, owner) and cloneProject(sourceId, owner) take an explicit owner argument so the local/cloud decision is made at the call site.",
          "CSP adds https://*.run.app to connect-src for forward-compat with Cloud Functions Gen 2 routing through Cloud Run.",
          "useSignInWithTosGate hook consolidates the consent-gate state machine that was previously duplicated across StorageLoginModal and StorageModeSection. The new shared <SignInButtons /> and <AuthProviderLogos /> components eliminate the inline-SVG copies. <ConfirmDialog /> is a new Radix-based component.",
          "useInvitationLanding hook captures the invite token, runs the auto-flip-to-cloud logic, listens for spert:models-changed, and runs a 30-second grace timer. Lifted to Layout.tsx as the sole call site so the state machine is single-instance and state can gate the visibility of FirstRunBanner / LocalStorageWarningBanner (mutual exclusion).",
          "removeProjectMember and upsertUserProfile deleted from firestore-sharing.ts after their last call sites swapped over. shareProject and the legacy SharingSection variant are retained as the rollback safety net per Lesson 23 — scheduled for deletion in v0.43.x once v0.42.x ships stably.",
        ],
      },
    ],
  },
  {
    version: "0.41.0",
    date: "2026-05-04",
    sections: [
      {
        title: "Added",
        items: [
          'Clone Project from the Projects tab. Each project tile now carries a Clone button on its right-side action rail (between the drag handle and the archive button). Clicking it produces an immediate, fully-detached copy of the source project — every project, scenario, activity, dependency, milestone, checklist item, and deliverable item gets a freshly-minted ID via the same ID-remapping pipeline that already powered scenario cloning, so there is zero ID overlap between source and clone. The clone\'s name is `"{original} (Copy)"`, auto-incrementing to `(Copy 2)`, `(Copy 3)`… on collision against any existing project name (active or archived). Cloning an archived project produces an unarchived clone — the source is preserved unchanged. Cached Monte Carlo simulation results are dropped from every cloned scenario; users re-run the simulation on the clone (matches the cloud-sync stripping convention). All cosmetic state — tile color, target finish date, gantt appearance settings, holiday calendar override, converted work days, show-target-on-gantt, show-activity-IDs — survives the copy. Cloud sync uses the existing emitCreate path, so cloud-mode users see the new project appear in Firestore the moment they click.',
          "The clone workflow exists primarily to enable a debug-export use case: clone a real project, scrub the corporate names by hand, export the JSON, and share it as a reproducer for issues — without exposing client data. The toast confirmation surfaces the new project name so users know the clone landed.",
        ],
      },
      {
        title: "Changed",
        items: [
          "Project tile color picker moved from the right-side action rail to immediately left of the project name, inline in the title row. The 4 px tile-color left border has always served as the visual indicator of the chosen color; placing the swatch picker next to the name makes it read like a category dot (Notion/Linear/GitHub-label style) and visually merges with the border accent. Moving the swatch off the right rail also frees vertical space for the new clone button without crowding the existing drag handle, archive, and delete controls. The popover now anchors to the left of the swatch and expands rightward (was right-anchored when the swatch lived on the right edge of the tile).",
        ],
      },
      {
        title: "Internal",
        items: [
          'New `cloneProject(source, newName)` exported from src/app/api/project-service.ts. Implementation reuses the existing `cloneScenario` per scenario rather than duplicating the ID-remap logic — every scenario inside the clone goes through the same pipeline that re-mints activity IDs, remaps dependency endpoints, remaps milestone references on activities, and re-generates the rngSeed. The project layer adds the cosmetic-state copy and the new `id`, `createdAt`, and `schemaVersion`. Calendar and gantt-appearance objects are shallow-copied (and `convertedWorkDays` / `globalCalendarOverride.holidays` arrays are spread) so the clone never aliases mutable references back to the source.',
          'New `cloneProject(sourceId)` action on the Zustand store. Mirrors `addProject` for persistence — `repo.save(clone)` followed by `cloudSyncBus.emitCreate(clone.id)` — and returns the new project so the caller can navigate or toast on it. A module-scoped `nextCloneName(base, existing)` helper computes the collision-safe name; capped at "(Copy 99)" with a timestamp fallback that should never trigger in practice.',
          'ProjectTile gained an optional `onClone` prop and a paired clone button SVG (two overlapping rectangles, blue hover). The TileColorPicker JSX moved from the right-rail flex column into the title-row flex container, before the `<h2>`. No prop signature changes for tile-color handling — `onChangeTileColor` still optional, still scoped to the tile. ProjectsPage wires the new action through a `handleClone(id)` callback that calls the store and emits a `toast.success("Cloned to \\"{name}\\"")` on success.',
          'Schema version unchanged (still v20). Cloning is a runtime-only ID-remap operation; nothing about the persisted project shape changed. No migration written, no Zod schema bumped, no Firestore rule field added.',
        ],
      },
    ],
  },
  {
    version: "0.40.4",
    date: "2026-05-03",
    sections: [
      {
        title: "Fixed",
        items: [
          "Comprehensive form-field hygiene sweep across the entire UI. Chrome's DevTools Issues panel previously surfaced ~50 form-related warnings spanning four rule classes — autocomplete attribute valid value, Form field element should have an id or name attribute, No label associated with a form field, and orphan <label> elements with no associated control. Almost every <input>, <textarea>, and <select> in the codebase now carries a stable, semantic name attribute (camelCase: projectName, activityName, estimateMin, confidenceLevel, ganttShowToday, etc.). Every separate <label> is now paired with its control via htmlFor + id generated by React's useId() (no hardcoded ids, collision-free across modal instances and list rows). Implicit-wrap labels (input as label child) were left unchanged where already valid. Display-only <label> elements that were labeling read-only <p> text — and section headings that visually looked like labels but didn't associate with a single control — were converted to <div>/<span> to remove the orphan-label warning without changing visual presentation.",
          "Adjacent accessibility fixes done in passing on elements already being touched. ToggleSwitch (a <button role=\"switch\">) now accepts an optional ariaLabel prop and the seven existing usages pass meaningful labels (Dependency mode, Parkinson's Law, Heuristic estimation enabled, Enable Dependencies/Heuristic/Parkinson by Default, Warn on startup when using local storage). The Constraint Mode radio group in ActivityEditModal now has role=\"group\" + aria-label. Activity-row select/input elements gained aria-label to disambiguate per-row controls that share names across rows.",
        ],
      },
      {
        title: "Internal",
        items: [
          'Two shared wrappers extended with optional accessibility props (non-breaking). InlineEdit accepts name (default "inlineEdit") and optional ariaLabel (defaults to placeholder text); the two callers in ScenarioTabs and ProjectPage now pass meaningful values. EstimateInputs automatically derives name from each estimate field\'s dataField (estimate-min / estimate-ml / estimate-max) and adds aria-label from the field title. ConfidenceLevelSelect\'s internal filter input gained name="confidenceLevelFilter", autoComplete="off", and aria-label="Filter confidence levels".',
          "name reuse is intentional in repeated-row contexts (activity rows, milestone rows, holiday-edit rows, dependency rows). None of these inputs coexist inside the same real <form> element — Chrome's \"id or name\" rule is satisfied by the presence of name regardless of duplication, and the per-row aria-label provides a unique accessible name for each instance.",
          "No behavior changes, no new files, no test changes — purely additive prop wiring and label association. Schema, migrations, Firestore rules, simulation logic, and visual styling all unchanged. Typecheck and lint baseline (15 errors / 1 warning) hold; 1221 tests pass across 59 files.",
        ],
      },
    ],
  },
  {
    version: "0.40.3",
    date: "2026-05-03",
    sections: [
      {
        title: "Fixed",
        items: [
          'Cloud project create and delete failures are now surfaced to the user via toast. v0.40.2 wired onSaveError for the debounced save path, but the driver.create(...) and driver.remove(...) call sites in useCloudSync are direct one-shot calls whose .catch handlers logged to the console only. A failed project create or delete in cloud mode therefore left the user unaware that their action did not persist. Both .catch handlers now also emit toast.error("Cloud sync error — changes may not have saved. Check your connection."), the same copy used by the existing save-failure toast — consistent messaging is the right call for a patch; per-error-type nuance is a future UX decision.',
        ],
      },
    ],
  },
  {
    version: "0.40.2",
    date: "2026-05-03",
    sections: [
      {
        title: "Fixed",
        items: [
          'Cloud sync write failures are now surfaced to the user via toast. FirestoreDriver already exposed an onSaveError(cb) hook that fires for every write failure (doSave, create, saveImmediate, savePreferences), but useCloudSync never wired a callback after constructing the driver, so errors were swallowed (logged to the console only). The hook now installs a callback immediately after new FirestoreDriver(user.uid) that emits toast.error("Cloud sync error — changes may not have saved. Check your connection.") on every write failure. The toast is intentionally not debounced or deduplicated at this layer; doSave is already debounced 500 ms and write errors should only surface during genuine connectivity loss.',
          "Real-time project listeners no longer die silently on permanent failures. subscribeToProject previously called onSnapshot with only the success callback, so if a listener failed permanently (PERMISSION_DENIED, network cut, project deleted by another user), the Firebase SDK silently stopped delivering events with no app-level notification. The method now accepts an optional onError?: (error: unknown) => void parameter and passes it as the snapshot listener's error handler. The signature change is backward-compatible — the existing single-callback call signature continues to work without modification. useCloudSync.addProjectListener now passes an error handler that logs the failure and removes the project ID from listenedIdsRef, allowing future calls to addProjectListener to re-subscribe (note: nothing currently triggers resubscription for existing projects — a full reconnect mechanism is deferred and is documented inline).",
        ],
      },
      {
        title: "Internal",
        items: [
          'Added missing autoComplete attributes to two form inputs. The type="email" member-invite input in SharingSection.tsx was the only input in the codebase producing an active browser autofill warning; it now carries autoComplete="off" because it accepts another user\'s email (sharing/lookup), not the signed-in user\'s own email. The "Search projects..." text input in ProjectsPage.tsx also gained autoComplete="off" as preemptive hygiene — the input has no id or name attribute today, so the browser does not currently warn for it, but search/filter fields should always opt out of autofill regardless. No other inputs needed changes: placeholder="Locale", placeholder="Milestone name", placeholder="My Project", and similar app-domain fields are not personal-data fields and are correctly excluded from the audit.',
        ],
      },
    ],
  },
  {
    version: "0.40.1",
    date: "2026-04-30",
    sections: [
      {
        title: "Added",
        items: [
          "Browser tab favicon and apple-touch-icon. Previously the app shipped with no favicon link in index.html, so browser tabs and bookmarks displayed the default blank/globe icon. The new SPERT mark (192×192 PNG with transparent rounded corners) now appears in the tab strip, bookmarks, and iOS home-screen shortcuts.",
          "Inline SPERT icon in the top-nav header. The 28×28 mark now sits to the left of the \"SPERT® Scheduler\" wordmark in Layout.tsx, vertically centered inside the existing brand <Link>. The icon is served from /public via a plain <img> tag (no module import or build hashing) and uses width/height attributes to reserve layout space and prevent CLS.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Added public/spert-favicon-scheduler.png (192×192) and public/favicon.ico (32×32, PNG-format fallback). The .ico ships PNG bytes rather than a true ICO container — modern browsers accept this universally and it keeps the file at ~1.2KB versus the ~285KB true-ICO output from the npx png-to-ico build path. CSP is unaffected (img-src 'self' already permits the new asset). No PWA manifest added.",
        ],
      },
    ],
  },
  {
    version: "0.40.0",
    date: "2026-04-30",
    sections: [
      {
        title: "Changed",
        items: [
          "Editing scenario notes now collapses into a single undo entry per editing session. Previously each keystroke pushed its own snapshot, so a sentence-long note consumed dozens of slots from the 50-entry undo stack and required dozens of Ctrl+Z presses to revert. Notes editing now produces exactly one undo entry from focus through blur, restoring the textarea to its pre-edit state with a single Ctrl+Z. Pressing Ctrl+Z mid-edit and continuing to type re-establishes the group cleanly so the post-undo edits also collapse to a single entry.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Added commit-based undo grouping primitive to the project store: module-scoped activeUndoGroup state, a project-id-scoped guard at the top of pushUndo, and two new actions (beginUndoGroup / endUndoGroup) wired to scenario-notes textarea onFocus/onBlur. The defensive onChange wrapper at the ProjectPage layer also calls beginUndoGroup, making the group self-heal after a mid-edit undo()/redo(). undo() and redo() close any active group before popping; setProjects and clearAllData null the group on session boundaries.",
          "Three new test cases in use-project-store.test.ts cover the grouping mechanism: single-entry collapse across repeated updates, cross-project mutations not suppressed, and group self-heal after mid-edit undo (1221 tests passing across 59 files).",
        ],
      },
    ],
  },
  {
    version: "0.39.1",
    date: "2026-04-23",
    sections: [
      {
        title: "Fixed",
        items: [
          "Settings → Cloud Storage radios appearing unchecked after opening then dismissing the auth-chip modal. The modal's radio group shared name=\"storage-mode\" with StorageModeSection, so the browser treated all four radios as a single native group. When the modal rendered and then closed, the Settings page's radios were left visually unchecked even though React state was unchanged. Renamed the modal's radios to name=\"storage-mode-modal\" to keep the two groups isolated.",
        ],
      },
    ],
  },
  {
    version: "0.39.0",
    date: "2026-04-23",
    sections: [
      {
        title: "Changed",
        items: [
          "Standardized auth chip click behavior across all three states (signed-out, signed-in-local, signed-in-cloud). Every click now opens the Storage & Sign In modal — the previous inline popover for signed-in states (with Switch to Cloud Storage and Sign out buttons) has been removed. Modal open state now lives at the Layout level rather than inside AuthButton.",
          "Storage & Sign In modal now handles all three auth/storage combinations in-place. After successful sign-in the modal no longer auto-closes and navigates to /settings; instead it transitions to the signed-in-local layout so the user can flip to Cloud Storage without leaving the modal. Signed-in states show an identity card with avatar, display name (Microsoft 'Last, First MI' reversed to 'First MI Last' via the new getDisplayName helper), email, and inline Sign out. Radio group is interactive when signed-in: selecting Cloud triggers the upload-confirm/migration flow, selecting Local triggers the Keep/Discard confirmation.",
          "Modal now includes an always-visible Notifications section with the Warn me on startup when using local storage toggle — a second entry point to the same preference already in Settings → Notifications. Both surfaces read and write the same suppressLocalStorageWarning preference (intentionally left cloud-synced alongside the rest of UserPreferences; not migrated to a local-only key).",
          "Sign-in button row now wraps (flex-wrap) below ~320px viewports instead of overflowing. Modal gains an explicit × close button in the title row (backdrop, Escape, and the dismiss text button continue to work)."
        ],
      },
      {
        title: "Internal",
        items: [
          "Extracted src/ui/hooks/use-storage-mode-switch.ts — shared state machine for migration progress, migration result/error, and the Keep/Discard confirmation flow. Consumed by both StorageLoginModal (new) and StorageModeSection (settings page). Eliminates drift risk between the two mode-switch entry points.",
          "Added getDisplayName() to src/ui/helpers/format-user.ts alongside the existing getFirstName() — reverses Microsoft 'Last, First MI' display names to natural 'First MI Last' order for the identity card. getFirstName semantics unchanged.",
          "Removed openedWhileSignedOutRef + post-sign-in auto-navigate effect from StorageLoginModal. Signed-in vs signed-out layout is now pure state-driven off the {user, mode} tuple.",
          "Settings → Cloud Storage section retained as a secondary entry point; refactored to consume the shared hook. Settings → Notifications section retained — two entry points to the same toggle is intentional."
        ],
      },
    ],
  },
  {
    version: "0.38.6",
    date: "2026-04-23",
    sections: [
      {
        title: "Internal",
        items: [
          "Lint debt paydown: eliminated all 48 sonarjs/no-nested-conditional errors and reduced sonarjs/cognitive-complexity errors from 26 to 14 across 24 files. Total lint errors: 74 → 15 (plus one cosmetic warning). Batched three coordinated PRs (B2-a → B1 → B2-b) into a single release because the changes have cross-plan code coupling and zero user-visible behavior.",
          "B2-a — Pure-logic complexity reduction (5 CC errors). use-milestone-buffers.ts: two-level extraction of computeMilestoneSlack + computeSingleMilestoneInfo with a MilestoneComputeContext param object. build-simulation-params.ts: extracted resolveConstraintOffsets (DRYs the constraint-resolution loop across sequential and dependency modes). gantt-utils.ts: replaced generateTicks's 7-branch if/else if chain with a TICK_GENERATORS dispatch table + 7 per-level generator functions — bit-identical output. local-storage-repository.ts: loadWithDiagnostics restructured as a flat chain over a PhaseResult<T> discriminated union with four focused helpers. firestore-driver.ts: extracted processProjectDoc as a private method, documented the write-forward side-effect in JSDoc.",
          "B1 — Nested-ternary elimination (48 errors across 20 files). Added shared milestone-health helpers to src/domain/helpers/format-labels.ts: MilestoneHealth type + computeMilestoneHealth, milestoneHealthDotClass, milestoneHealthTextClass, milestoneHealthLabel. Applied three fix patterns: Pattern A (if/return helpers or let + if/else if for 3+ branch selectors — const hoisting does not clear this rule), Pattern B (pickBestHighlight generic for .map() data-shape producers), Pattern C (early-null-return formatters for outer-null-guards wrapping inner ternaries). firebase.ts rewrite preserves local-only-mode contract (initializeApp now only called when isFirebaseConfigured is true). GanttChart.tsx and PrintGanttChart.tsx edited in one commit to preserve print parity. Interim CC reduction side-effect: 22 → 17 (B1's helper extractions dropped 5 CC errors as a bonus).",
          "B2-b — UI complexity reduction (3 CC errors; plan expected 4 but ScenarioTabs already cleared by B1's let tabTitle extraction). UnifiedActivityRow.tsx handleTabNav (CC 33 after B1's partial reduction): extracted 5 helpers — buildTabFieldOrder, handleOffOrderTabNav, getActivityRowIds, handleCrossRowTabNav, handleInRowTabNav. use-gantt-layout.ts and PrintGanttChart.tsx tick suppression: extracted shared suppressOverlappingTicks + shouldSuppressTick + TickSuppressionParams interface to gantt-utils.ts. Both call sites now collapse to a single-line memoized call; raw layout primitives pass through the param object rather than a callback to preserve per-param memoization stability. Dead inline consts deleted post-refactor.",
          "Known cosmetic lint warning: PrintGanttChart.tsx:165 retains an eslint-disable-next-line react-hooks/preserve-manual-memoization directive that currently reports as \"unused\" because the rule is dormant in this project's ESLint config. Preserved intentionally for future-proofing. The // NOSONAR comment on the same line is load-bearing and independent.",
          "No behavior change. All 1218 tests pass; typecheck clean.",
        ],
      },
    ],
  },
  {
    version: "0.38.5",
    date: "2026-04-23",
    sections: [
      {
        title: "Internal",
        items: [
          "Flattened cognitive complexity in the dependency graph and milestone simulation parameter builder (PR 3 of the three-PR lint-debt paydown plan). All five sonarjs/cognitive-complexity errors in src/core/schedule/dependency-graph.ts (CC 16, 36, 17, 21) and src/core/schedule/milestone-sim-params.ts (CC 17) brought under the 15-allowed threshold. Lint count: 79 → 74 errors (0 warnings).",
          "dependency-graph.ts: extracted populateAdjacency + kahnTopoSort from buildDependencyGraph; extracted buildAdjacencyForCycle, reconstructCyclePath, and findCycleFrom (single-DFS-tree visitor) from detectCycle; extracted validateDepStructure from validateDependencies; introduced shared runForwardPass / runBackwardPass primitives now reused by both computeCriticalPathDuration and computeCriticalPathActivities; extracted computeActivityScheduleWithMilestone, applyHardConstraintIfPresent, and computeMilestoneDurations from computeCriticalPathWithMilestones.",
          "milestone-sim-params.ts: extracted snapForwardToWorkingDay (shared by project-start and milestone-target snapping), buildMilestoneActivityMap, and computeActivityEarliestStartOffset from buildMilestoneSimParams.",
          "stryker.config.mjs + vitest.stryker.config.ts: added milestone-sim-params.ts (and its test file) to the Stryker mutate scope so future refactors of that file have a baseline to compare against. Caught a latent gap during the baseline run — the file had no mutation coverage before this PR.",
          "Verified by Stryker mutation re-run against the pre-refactor baseline: dependency-graph.ts mutation score 89.13% → 89.27% (survivors 20 → 19); milestone-sim-params.ts survivor count unchanged (8 → 8). The headline percentage drop on milestone-sim-params (80.00% → 77.78%) comes entirely from the extracted helpers producing more type-checker-rejected mutants, not new test gaps.",
          "No behavior change. All 1218 tests pass; typecheck clean.",
        ],
      },
    ],
  },
  {
    version: "0.38.4",
    date: "2026-04-21",
    sections: [
      {
        title: "Internal",
        items: [
          "Flattened nested-function depth in the Zustand project and notification stores (PR 2 of the three-PR lint-debt paydown plan). All 10 sonarjs/no-nested-functions errors resolved. Lint count: 89 → 79 errors (0 warnings).",
          "Added four module-level helpers to use-project-store.ts: updateProjectInList(projects, projectId, transform), updateScenarioInList(projects, projectId, scenarioId, mutation), patchActivityInList(activities, activityId, patch), and filterOut(arr, value). Each is a plain function that takes its callback as a parameter, so inlining them at call sites no longer counts as a nested function definition.",
          "Rewrote 9 store actions (addActivity, duplicateActivity, updateActivityChecklist, updateActivityDeliverables, updateActivityNotes, updateScenarioNotes, setSimulationResults, removeConvertedWorkDay, toggleScenarioLock) to use these helpers. Each action went from 5 nested arrow levels to 3.",
          "use-notification-store.ts: extracted the filter predicate into a module-level removeFromList(notifications, id) helper shared by both addNotification's auto-dismiss setTimeout and the explicit removeNotification action.",
          "No behavior change. All 1218 tests pass; undo/redo, activity mutations, and notification dismissal are observationally identical.",
        ],
      },
    ],
  },
  {
    version: "0.38.3",
    date: "2026-04-21",
    sections: [
      {
        title: "Internal",
        items: [
          "Eliminated all four ESLint warnings and three errors from the pre-existing lint baseline (PR 1 of a three-PR lint-debt paydown plan). Lint count: 96 → 89 problems (92 errors + 4 warnings → 89 errors + 0 warnings). Two of the warnings were real React correctness signals, not stylistic.",
          "ScenarioSummaryCard.tsx: eliminated double-render on heuristic %-input prop changes. The two useState + useEffect pairs that synced localMinPct/localMaxPct to settings.heuristic{Min,Max}Percent triggered react-hooks/set-state-in-effect warnings and caused a second render after every scenario switch or undo/redo. Replaced with React's documented 'adjust state during render' pattern (useState for previous prop + if (prev !== current) setPrev(current); setLocal(...)), which commits a single render per prop change.",
          "SimulationPanel.tsx: restored React Compiler optimization of the targetLookup useMemo. The manual dep list listed simulationResults?.samples (a narrower shape than the React Compiler's inferred simulationResults), which tripped react-hooks/preserve-manual-memoization and prevented compiler-driven optimization. Broadened the dep to the full simulationResults object; the memoized body already null-guards simulationResults?.samples?.length. Also extracted the inline color ternary into a healthColor() helper and pre-computed the ' by {dateLabel}' suffix to eliminate the adjacent SonarJS no-nested-conditional and no-nested-template-literals errors.",
          "ThemeToggleButton.tsx: restored fast-refresh HMR. The file exported a non-component nextTheme helper alongside the component, which tripped react-refresh/only-export-components and disabled HMR for the file. Dropped the export keyword; nextTheme is used only internally.",
          "eslint.config.js: added coverage/ to the ignores list. The auto-generated Istanbul coverage output (coverage/block-navigation.js) was surfacing an Unused eslint-disable directive warning on every lint run.",
        ],
      },
    ],
  },
  {
    version: "0.38.2",
    date: "2026-04-21",
    sections: [
      {
        title: "Fixed",
        items: [
          "Printed PDF report no longer shows a misleading Confidence label for Triangular and Uniform activities. The Statistical PERT Ratio Scale Modifier (RSM) only drives the proxy standard deviation for Normal and LogNormal distributions; Triangular and Uniform activities ignore the stored confidenceLevel. The interactive grid already greys the cell out, and the XLSX/CSV schedule exports already write an empty cell for these distributions, but the printed report rendered the confidence label unconditionally for every row. The print path now mirrors the same distributionType guard used by the export pipeline, falling back to an em-dash (—) — the standard N/A sentinel elsewhere in the printed report — for non-SPERT distributions.",
        ],
      },
    ],
  },
  {
    version: "0.38.1",
    date: "2026-04-20",
    sections: [
      {
        title: "Fixed",
        items: [
          "Scenario tab row now scrolls horizontally with a standard mouse wheel on Windows. Chromium-family browsers do not translate vertical wheel events to horizontal scroll on containers whose only overflow axis is X, so users with many scenarios had to use Shift+Wheel or click a partially-visible tab. A scoped native wheel listener now redirects deltaY into scrollLeft when the container overflows and the event has no horizontal component. Trackpad two-finger horizontal gestures (which carry deltaX) are passed through unchanged. Firefox's line-mode deltas are converted to pixels.",
        ],
      },
    ],
  },
  {
    version: "0.38.0",
    date: "2026-04-19",
    sections: [
      {
        title: "Security",
        items: [
          "Sign-out now fully wipes per-user session data. Previously, after signing out of Cloud Storage, the prior user's projects, preferences, and last-active scenario map remained in both the in-memory store and localStorage. On a shared browser, the next user could see the prior user's data and — in rare cases — inadvertently upload it to their own Firestore account. Sign-out now cancels pending Firestore writes, zeros the Zustand project store, and clears spert:project:*, spert:project-index, spert:user-preferences, and spert-scheduler:active-scenarios. Storage mode (spert:storage-mode), first-run banner state, and the Nager country cache are intentionally preserved for continuity.",
          "Sign-out during an edit no longer races revoked credentials. The Firestore driver now cancels queued 500 ms-debounced writes before firebaseSignOut, so pending writes cannot fire against revoked credentials. beforeunload still flushes — tab-close semantics are unchanged.",
          "ToS-mismatch forced sign-out now routes through the same cleanup as user-initiated sign-out, so both paths cannot drift.",
          "ToS acceptance write failures no longer strand the user. When the Firestore write to users/{uid} fails, LS_TOS_WRITE_PENDING is now left set and LS_TOS_ACCEPTED_VERSION is unset, so the next sign-in retries and creates the missing record. Previously the local flags were finalized unconditionally, which could leave the user marked accepted locally but missing from Firestore — causing cross-app re-prompts.",
        ],
      },
      {
        title: "Added",
        items: [
          "Auth chip now has a 'signed-in + local' state. When you are signed in but using Local Storage, the chip shows your avatar + lock icon and opens a popover with two actions: 'Switch to Cloud Storage' (navigates to Settings — does not auto-switch) and 'Sign Out'. Previously the chip rendered 'Local only / Sign in' to already-signed-in users, with no way to sign out from the header.",
          "Cloud → Local mode switch now prompts. When toggling off Cloud Storage with projects present, a confirmation modal offers 'Keep local copy' (default) or 'Discard'. Discard clears spert:project:*, spert:project-index, spert-scheduler:active-scenarios, and zeros the in-memory store. Preferences are preserved — you're still the same person.",
          "OAuth popup errors are now differentiated. Closing the popup or double-clicking Sign In is a silent no-op — the page no longer redirects away. Popup-blocker browsers still fall back to a redirect and now show an explanatory toast before navigating. Other errors surface a 'Sign-in failed' toast.",
          "After a successful sign-in from the header chip's modal, the modal closes and the app navigates to /settings so you can immediately toggle Cloud Storage with one click. Previously the modal stayed open with no guidance.",
          "Shared getFirstName() helper for rendering user names with Microsoft 'Last, First' reversal. Used by the auth chip (both signed-in states) and the SharingSection member list — no more duplicated comma-parsing logic.",
        ],
      },
    ],
  },
  {
    version: "0.37.4",
    date: "2026-04-17",
    sections: [
      {
        title: "Added",
        items: [
          "Gantt chart now auto-draws finish-to-start arrows between adjacent activities when Dependency Mode is OFF. This makes the implicit sequential ordering visually explicit. The existing Arrows toolbar checkbox now also appears in non-dependency mode so you can hide the auto-drawn arrows if they aren't useful. Auto-drawn arrows are non-interactive and do not carry critical-path styling — in sequential mode every activity is trivially on the critical path, so the stripe would add no information.",
        ],
      },
    ],
  },
  {
    version: "0.37.3",
    date: "2026-04-16",
    sections: [
      {
        title: "Fixed",
        items: [
          "Header title and navigation tabs (Projects, Calendar, Settings, About) now use an inline-flex layout, working around a Chromium 147 rendering regression that caused the pointer-cursor affordance to disappear (and in Brave, clicks to miss the center of nav tabs). The workaround is harmless on unaffected browsers.",
        ],
      },
    ],
  },
  {
    version: "0.37.2",
    date: "2026-04-16",
    sections: [
      {
        title: "Fixed",
        items: [
          "Header buttons (theme toggle, cloud auth chip) now show the pointing-finger cursor on hover. This restores the click affordance that was lost with the Tailwind v4 upgrade, which removed the default `cursor: pointer` on `<button>` elements.",
          "Header title 'SPERT® Scheduler' is now fully clickable across its entire width at any viewport size — previously the title could wrap on narrow viewports, leaving the second line outside the hit target.",
          "Navigation links (Projects, Calendar, Settings, About) now explicitly declare the pointing-finger cursor and no-wrap behavior, so the click target stays consistent across browsers including Brave.",
        ],
      },
    ],
  },
  {
    version: "0.37.1",
    date: "2026-04-16",
    sections: [
      {
        title: "Fixed",
        items: [
          "Scenario tab row: hid the horizontal scrollbar that was rendering as a thick gray bar over the tab underline. Scrolling still works via drag, wheel, and keyboard; overflow is now signaled by partially-visible tabs at the edge.",
        ],
      },
    ],
  },
  {
    version: "0.37.0",
    date: "2026-04-16",
    sections: [
      {
        title: "Added",
        items: [
          "Scenario tabs now scroll horizontally when there are more scenarios than fit. The Compare button stays pinned on the right edge and is always visible.",
        ],
      },
      {
        title: "Changed",
        items: [
          "Cloning a scenario now inserts the new clone immediately to the left of the source scenario, instead of appending to the end. Cloning from the '+' Add dialog follows the same placement rule. The clone becomes the active scenario and is auto-scrolled into view if off-screen.",
        ],
      },
    ],
  },
  {
    version: "0.36.4",
    date: "2026-04-10",
    sections: [
      {
        title: "Improved",
        items: [
          "Sign-in modal buttons now show Google and Microsoft brand icons.",
        ],
      },
    ],
  },
  {
    version: "0.36.3",
    date: "2026-04-10",
    sections: [
      {
        title: "Added",
        items: [
          "Sign-in modal when clicking the auth chip. Opens a focused dialog with Google and Microsoft sign-in buttons instead of navigating to the Settings page.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "Horizontal layout shift caused by the scrollbar appearing and disappearing when navigating between pages of different heights.",
        ],
      },
    ],
  },
  {
    version: "0.36.2",
    date: "2026-04-09",
    sections: [
      {
        title: "Changed",
        items: [
          "Auth chip in the header is now a single clickable pill. When signed in to cloud storage, clicking anywhere on the chip opens a small account menu showing your name and email, with a Sign Out button. Dismiss with Escape or by clicking outside. When signed out, clicking the chip still opens the sign-in flow.",
        ],
      },
    ],
  },
  {
    version: "0.36.1",
    date: "2026-04-08",
    sections: [
      {
        title: "Fixed",
        items: [
          "Dependency edit modal: negative lag (lead time) values like \u201C-5\u201D can now be entered reliably. The Lag Days field auto-selects its current value on focus and accepts the minus sign as you type. Out-of-range values are clamped to \u00B1365 days on save.",
        ],
      },
    ],
  },
  {
    version: "0.36.0",
    date: "2026-04-08",
    sections: [
      {
        title: "Added",
        items: [
          "Theme toggle button in the header (between About and the cloud storage chip). Click to cycle Light \u2192 Dark \u2192 System; the icon reflects the current state.",
          "Per-project tile color: pick one of 8 muted accent colors (Slate, Sage, Sky, Lavender, Rose, Amber, Teal, Clay) to color-code projects on the Projects page \u2014 useful for grouping projects that belong to the same program. The color shows as a 4px left border strip on the tile.",
          "Import Projects button on the Projects page header (next to Export All Projects). Matches the header layout used by other SPERT Suite apps.",
        ],
      },
    ],
  },
  {
    version: "0.35.0",
    date: "2026-04-05",
    sections: [
      {
        title: "Legal",
        items: [
          "Updated Terms of Service and Privacy Policy to v04-05-2026.",
          "Added SPERT\u00AE AHP to list of covered apps.",
          "Updated effective date to April 5, 2026.",
        ],
      },
    ],
  },
  {
    version: "0.34.9",
    date: "2026-04-05",
    sections: [
      {
        title: "Improved",
        items: [
          "Header auth chip: replaced the text-button sign-in and avatar dropdown with the SPERT Suite split-pill design. Signed-in shows avatar + first name + cloud icon; local/signed-out shows lock + \"Local only\" + \"Sign in\".",
        ],
      },
    ],
  },
  {
    version: "0.34.8",
    date: "2026-04-03",
    sections: [
      {
        title: "Improved",
        items: [
          "Activity grid: the delete (×) button is now gray at rest and turns red only on hover, reducing visual clutter while preserving discoverability.",
        ],
      },
    ],
  },
  {
    version: "0.34.7",
    date: "2026-04-02",
    sections: [
      {
        title: "Added",
        items: [
          "Projects page: new \"Export All Projects\" button exports all active projects in one click (same JSON format as the Settings export, simulation results excluded).",
          "localStorage warning banner: an amber caution banner now appears on every page when your data is stored locally, reminding you to export at the end of each session. Dismiss with \"Got it\" for the session.",
          "Settings → Notifications: new toggle to permanently suppress the localStorage warning banner.",
        ],
      },
      {
        title: "Improved",
        items: [
          "Settings page: \"Schedule Export\" section renamed to \"Export Schedule\" for consistency with action-first labeling.",
        ],
      },
    ],
  },
  {
    version: "0.34.6",
    date: "2026-04-02",
    sections: [
      {
        title: "Improved",
        items: [
          "Gantt: finish date bar labels are now right-aligned inside the bar, anchoring the date visually to the bar's right (finish) edge instead of floating at center.",
        ],
      },
    ],
  },
  {
    version: "0.34.5",
    date: "2026-04-01",
    sections: [
      {
        title: "Security",
        items: [
          "XLSX export now guards against Excel formula injection (cells starting with =, +, -, @, tab, or carriage return are prefixed), matching the existing CSV export protection.",
          "CSV/clipboard import pipeline: individual cell values are now capped at 1,000 characters before processing, and error messages truncate echoed user values to 80 characters.",
          "Import parsing stops early once the 500-activity limit is reached, avoiding unnecessary processing of oversized files.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "Min, Most Likely, and Max summary totals are now rounded to the nearest whole number in the activity grid and schedule exports (XLSX and CSV).",
        ],
      },
    ],
  },
  {
    version: "0.34.4",
    date: "2026-04-01",
    sections: [
      {
        title: "Maintenance",
        items: [
          "Internal refactoring: extracted useScheduleExport hook, ActivityEditModal sub-components, and SonarJS remediation helpers for improved maintainability.",
        ],
      },
    ],
  },
  {
    version: "0.34.3",
    date: "2026-04-01",
    sections: [
      {
        title: "Improved",
        items: [
          "Activity grid: hover over any row to reveal a pencil icon in the name cell that opens the Edit Activity modal directly.",
          "Min/ML/Max estimate columns narrowed (42px → 38px) and Status/Actual columns trimmed for a more compact layout.",
          "Estimate values (Min/ML/Max) are displayed as integers in the grid; decimals are accepted during entry and rounded on save.",
        ],
      },
    ],
  },
  {
    version: "0.34.2",
    date: "2026-04-01",
    sections: [
      {
        title: "Added",
        items: [
          "Activities with notes now show a small violet indicator beneath the activity name in the grid (alongside the existing task and deliverable bars), and a violet dot on the Notes section header in the Edit Activity modal.",
        ],
      },
    ],
  },
  {
    version: "0.34.1",
    date: "2026-04-01",
    sections: [
      {
        title: "Changed",
        items: [
          "Any scenario can now be deleted. The last remaining scenario is protected from deletion instead of the first (Baseline) scenario.",
        ],
      },
    ],
  },
  {
    version: "0.34.0",
    date: "2026-03-31",
    sections: [
      {
        title: "Added",
        items: [
          "CDF date probability lookup: enter a target finish date above the Cumulative Distribution chart to see the probability of finishing by that date, with a RAG-colored reference line (green/amber/red based on Schedule Health thresholds).",
          "Scheduled Start date now displayed in the Edit Activity modal alongside Scheduled Finish and Duration.",
        ],
      },
      {
        title: "Fixed",
        items: [
          "CDF chart x-axis changed from categorical to numeric scale, producing a true CDF curve shape instead of a straight line.",
          "CDF chart resolution increased from 500 to 1,000 downsampled points for better tail accuracy.",
          "Edit Activity modal no longer falsely reports unsaved changes when opened and closed without modifications.",
        ],
      },
      {
        title: "Changed",
        items: [
          "Edit Activity modal: duration labels abbreviated to \"Sched. Dur.\" and \"Actual Dur.\" for better layout at Complete status.",
        ],
      },
    ],
  },
  {
    version: "0.33.8",
    date: "2026-03-31",
    sections: [
      {
        title: "Maintenance",
        items: [
          "Updated Terms of Service and Privacy Policy to v03-31-2026.",
          "Updated canonical legal document URLs to spertsuite.com.",
          "Updated consent UI text to SPERT® Suite branding.",
        ],
      },
    ],
  },
  {
    version: "0.33.7",
    date: "2026-03-29",
    sections: [
      {
        title: "Fixed",
        items: [
          "CDF chart probability capped at 99%. The cumulative distribution tooltip previously displayed \"Probability: 100%\" at the rightmost data point, implying certainty that the project cannot exceed the maximum simulated duration. Monte Carlo samples are finite — the true distribution tail always extends beyond the observed maximum.",
        ],
      },
    ],
  },
  {
    version: "0.33.6",
    date: "2026-03-29",
    sections: [
      {
        title: "Fixed",
        items: [
          "Web Worker trial count validation ceiling raised from 50,000 to 100,000 to match the Zod schema and UI options introduced in v0.33.5. Previously, selecting 100,000 trials caused a worker validation error.",
        ],
      },
    ],
  },
  {
    version: "0.33.5",
    date: "2026-03-29",
    sections: [
      {
        title: "Added",
        items: [
          "Monte Carlo simulation trial count option: 100,000 trials now available in both the scenario settings and default preferences dropdowns. Useful for audit-grade precision where reduced variance is needed.",
        ],
      },
    ],
  },
  {
    version: "0.33.4",
    date: "2026-03-29",
    sections: [
      {
        title: "Added",
        items: [
          "Gantt chart row guide lines: faint horizontal lines every 3 rows to help visually track activities to their bars. On by default; toggle in the Gantt appearance panel under Shading.",
        ],
      },
    ],
  },
  {
    version: "0.33.3",
    date: "2026-03-28",
    sections: [
      {
        title: "Changed",
        items: [
          "Gantt chart color presets expanded from 4 to 10: Classic, Professional, Colorful, Grayscale, Contrast, Forest, Ocean, Sunset, Lavender, Earth.",
          "Retired Monochrome and Warm presets; existing projects using them fall back to Classic.",
          "About page: removed \"IT\" qualifier from project manager audience description.",
          "About page: License section now links to the GitHub LICENSE file and discloses the Section 7(b) non-permissive attribution requirements.",
        ],
      },
    ],
  },
  {
    version: "0.33.2",
    date: "2026-03-28",
    sections: [
      {
        title: "Enhanced",
        items: [
          "Cumulative Distribution Function (CDF) chart tooltip now shows projected finish date alongside duration and probability when hovering over the curve, making it easy to answer \"what's the probability my project finishes by this date?\"",
          "Scenario comparison CDF chart tooltip also includes projected finish dates.",
        ],
      },
    ],
  },
  {
    version: "0.33.1",
    date: "2026-03-28",
    sections: [
      {
        title: "Changed",
        items: [
          "Default distribution type changed from Normal (T-Normal) to Triangular, aligning with the recommended distribution for the updated heuristic defaults.",
          "Default heuristic minimum changed from 50% to 75%, bringing congruence with Triangular distribution recommendations.",
          "Footer now includes a \"License\" link to the project's GNU GPL v3.0 LICENSE file on GitHub (with Section 7(b) non-permissive additional terms).",
        ],
      },
    ],
  },
  {
    version: "0.33.0",
    date: "2026-03-28",
    sections: [
      {
        title: "Chore — Clean Code Audit",
        items: [
          "Added eslint-plugin-sonarjs (recommended ruleset) and @vitest/coverage-v8 as dev dependencies.",
          "Reduced ESLint findings from 144 to 98 (46 eliminated, 12 of 15 rules fully resolved).",
          "Fixed: removeById() delegates to remove(), nested template literals extracted to named consts, useEffect dependency array corrected, dead test code removed.",
          "Suppressed 33 intentional or false-positive findings across 8 rules with eslint-disable + NOSONAR comments.",
          "Deleted macOS copy artifact: src/core/schedule/target-rag 2.ts.",
          "Deferred structural complexity findings (no-nested-conditional, cognitive-complexity, no-nested-functions) for future refactor passes.",
        ],
      },
    ],
  },
  {
    version: "0.32.3",
    date: "2026-03-28",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Gantt chart: reduced Today proximity suppression threshold from 60px to 44px. On compressed fit-to-window timelines (1,500+ day projects), the previous threshold suppressed quarterly ticks that had adequate visual clearance, leaving gaps in the timeline header (e.g. Q2 → Q4 with no Q3 label).",
        ],
      },
    ],
  },
  {
    version: "0.32.2",
    date: "2026-03-27",
    sections: [
      {
        title: "Security",
        items: [
          "Activity Edit Modal: added date format validation guard on Actual Finish Date blur handler to prevent malformed strings from propagating NaN through calendar math.",
          "Activity Edit Modal: actual duration input now clamps to positive integers (Math.max(1, Math.floor)) at both the handler and save layers, preventing negative, zero, or NaN values from reaching the store.",
          "Activity Edit Modal: replaced magic number 10000 with exported MAX_CALENDAR_ITERATIONS constant for non-work-day snapping loop guard.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Exported MAX_CALENDAR_ITERATIONS from @core/calendar/calendar for reuse in UI handlers.",
        ],
      },
    ],
  },
  {
    version: "0.32.1",
    date: "2026-03-27",
    sections: [
      {
        title: "Refactoring",
        items: [
          "ActivityEditModal: extracted ScheduleContextRow local component and buildFieldUpdates() sub-function for cleaner save/dirty-check logic.",
          "GanttChart: extracted GanttToolbar local component (~108 lines) from the main render body.",
          "gantt-utils: consolidated monthTickLabel, quarterlyTickLabel, semiannualTickLabel via shared tickLabelWithYear helper.",
          "gantt-utils: completed toISO deprecation — all internal uses replaced with formatDateISO from @core/calendar/calendar.",
          "gantt-utils: removed buildOrderedActivities no-op function and its 4 tests.",
          "activity-row-helpers: documented computeElapsedDays dual-type calendar parameter.",
        ],
      },
      {
        title: "Tests",
        items: [
          "Added 5 new tests: semiannualTickLabel edge case, countQuarterlyTicks/countSemiannualTicks same-day boundaries, generateTicks forced monthly, computeWeekendShadingRects trailing span closure.",
        ],
      },
    ],
  },
  {
    version: "0.32.0",
    date: "2026-03-27",
    sections: [
      {
        title: "New Features",
        items: [
          "Gantt chart Fit to Window toggle: compresses the full project timeline into the visible container width with no horizontal scrolling. Enables the copy-image button to capture the complete chart for presentations.",
          "Gantt chart Timeline Labels control (Sparse / Normal / Dense): directly selects tick granularity for multi-year projects. Dense = monthly, Normal = quarterly (Q1-Q4), Sparse = semi-annual (H1/H2). Works with or without Fit to Window.",
        ],
      },
      {
        title: "Enhancements",
        items: [
          "Quarterly and semi-annual tick labels show year on first tick and year-change boundaries (e.g. Q2 '26, Q3, Q4, Q1 '27).",
          "Year-carrying tick labels render in bold for easy year-break identification.",
          "Today line proximity suppression prevents tick labels from crowding the Today date label.",
          "Print chart parity for all tick density, bold year labels, and collision suppression changes.",
        ],
      },
      {
        title: "Internal",
        items: [
          "Schema version 18 → 19 (migration adds fitToWindow to Gantt appearance settings).",
        ],
      },
    ],
  },
  {
    version: "0.31.0",
    date: "2026-03-27",
    sections: [
      {
        title: "New Features",
        items: [
          "Activity Edit Modal: bidirectional Actual Finish Date field for completed activities. Enter a finish date to auto-calculate duration, or enter a duration to auto-calculate the finish date. Uses the project work calendar for accurate working-day math.",
        ],
      },
      {
        title: "Enhancements",
        items: [
          "Activity Edit Modal: Actual Duration field now editable for in-progress activities, matching the activity grid behavior. Shows 'Elapsed' placeholder when empty; falls back to computed elapsed working days on save if cleared.",
          "Estimates section in Activity Edit Modal now defaults to collapsed, reducing visual noise on modal open.",
        ],
      },
    ],
  },
  {
    version: "0.30.5",
    date: "2026-03-27",
    sections: [
      {
        title: "Enhancements",
        items: [
          "Dependency type dropdowns and labels now show full names (Finish-to-Start, Start-to-Start, Finish-to-Finish) instead of two-letter abbreviations for improved clarity.",
        ],
      },
      {
        title: "Refactoring",
        items: [
          "Centralized dependency type labels into dependencyLabel() formatter in format-labels.ts, replacing the local constant in DependencyEditModal.",
        ],
      },
    ],
  },
  {
    version: "0.30.4",
    date: "2026-03-27",
    sections: [
      {
        title: "Enhancements",
        items: [
          "Gantt bar label font size now scales with the activity font size selection (Small/Normal/Large/XL). Small is the minimum — larger settings increase readability.",
          "Bar labels (dates or durations) are hidden when they don't fit inside the bar, preventing clipped or overlapping text.",
          "Bar label font is automatically capped to fit within the bar height when compact row density is combined with large/XL font sizes.",
        ],
      },
    ],
  },
  {
    version: "0.30.3",
    date: "2026-03-26",
    sections: [
      {
        title: "New Features",
        items: [
          "Drag-and-drop scenario tab reordering: grab the grip handle on any scenario tab to drag it to a new position.",
        ],
      },
    ],
  },
  {
    version: "0.30.2",
    date: "2026-03-26",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Fixed CDF comparison chart legend overlap: scenario names were clipped by the x-axis label. Consolidated axis label into caption below the chart.",
        ],
      },
      {
        title: "Testing",
        items: [
          "Added 67 mutation-testing gap-closure tests across constraint-utils, dependency-graph, and deterministic scheduler modules.",
          "Boundary equality tests for all 6 constraint types (MSO, MFO, SNET, FNET, SNLT, FNLT) in forward pass, backward pass, and conflict detection.",
          "SS/FF dependency backward pass tests: late dates, total float, and lag accounting.",
          "SS/FF forward pass tests: negative lag clamping to project start, positive lag offsets.",
          "SS/FF dependency violation detection coverage.",
          "Working-day skip loop tests: Saturday, Sunday, and holiday start date advancement.",
          "actualDuration guard tests: complete and inProgress activities with/without actualDuration.",
          "Conflict result shape tests: undefined vs array for constraintConflicts and dependencyConflicts.",
          "Critical path tests: maxPredEF correctness with hard MFO constraints, empty graph, milestone floor, cycle path structure.",
          "Invalid dependency filtering: non-existent IDs, self-loops, validateDependencies error types.",
        ],
      },
    ],
  },
  {
    version: "0.30.1",
    date: "2026-03-26",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Fixed activity name overflow at larger font sizes: character limits now scale inversely with font size.",
          "Fixed small font size mapping (was 10px, now 11px as designed).",
          "Fixed comfortable row density dimensions (rowHeight 42→44px, printRowHeight 24→25px).",
          "Fixed print Gantt dependency lag label using hardcoded font size instead of scaled value.",
        ],
      },
      {
        title: "Refactoring",
        items: [
          "Extracted weekend shading computation to shared computeWeekendShadingRects() pure function in gantt-utils.ts.",
        ],
      },
    ],
  },
  {
    version: "0.30.0",
    date: "2026-03-26",
    sections: [
      {
        title: "New Features",
        items: [
          "Per-project Gantt chart appearance controls: name column width, font size, row density, and bar label format.",
          "Color preset system with 4 built-in themes (Classic, Monochrome, Ocean, Warm) that work in both light and dark mode.",
          "Custom bar colors: override planned and in-progress bar colors with any color via swatch picker or color input.",
          "Weekend/non-work day shading: optional gray bands on the Gantt chart highlighting non-working days.",
          "Appearance settings travel with the project on export/import.",
          "Print Gantt chart mirrors all appearance settings (layout, colors, font scaling, weekend shading).",
          "Palette icon toggle button in the Gantt toolbar to show/hide the appearance panel.",
        ],
      },
      {
        title: "Technical",
        items: [
          "New resolveGanttAppearance() pure function maps settings to concrete pixel values and colors.",
          "Hatch patterns now use strokeOpacity approach with bar colors instead of separate named hatch colors.",
          "dateToX() no longer has a default leftMargin parameter — all call sites pass it explicitly.",
          "useGanttLayout hook parameterized with leftMargin, rowHeight, and barHeight.",
        ],
      },
      {
        title: "Schema",
        items: [
          "Schema v17 → v18: Added optional ganttAppearance field to Project.",
        ],
      },
    ],
  },
  {
    version: "0.29.3",
    date: "2026-03-26",
    sections: [
      {
        title: "New Features",
        items: [
          "\"Show Activity IDs\" toggle now persists per project instead of resetting on page navigation.",
          "Print report now includes Finish Target date in the Project Summary section.",
          "Print report header shows the app version for traceability.",
          "Gantt timeline now shows monthly tick marks for projects spanning 91+ days, with year shown on first tick and at year boundaries.",
          "Gantt \"Today\" line now shows the formatted date beneath the label, matching milestone label style.",
          "Month gridlines are always visible even when labels are suppressed by collision with Today/Finish/Milestone markers.",
          "\"Show Finish Target Date\" checkbox shows a tooltip explaining why it's disabled when no target date is set.",
        ],
      },
      {
        title: "UI Polish",
        items: [
          "Print report tasks/deliverables tables redesigned with activity header rows and indented items for clearer visual hierarchy.",
          "ToS/Privacy notification banner no longer appears on printed PDF reports.",
          "Fixed Chrome print quirk where fixed-position elements ignored display: none.",
        ],
      },
      {
        title: "Schema",
        items: [
          "Schema v16 → v17: Added optional showActivityIds field to Project.",
        ],
      },
    ],
  },
  {
    version: "0.29.2",
    date: "2026-03-25",
    sections: [
      {
        title: "Refactor",
        items: [
          "Extracted shared renderItemTable helper in PrintableReport, eliminating duplicate Activity Tasks / Activity Deliverables table rendering.",
          "Extracted formatItemColumn helper in schedule-export-service, deduplicating tasks/deliverables column logic in buildGridRows.",
          "Extracted ActivityProgressBars named component in UnifiedActivityRow, replacing the inline IIFE with a clearer sub-component.",
        ],
      },
      {
        title: "UI Polish",
        items: [
          "Deliverables progress bar color changed from teal to indigo for better visual distinction from the green completed-tasks bar.",
          "Deliverables checkbox color updated to indigo to match progress bar.",
        ],
      },
      {
        title: "Security",
        items: [
          "Patched 3 high-severity transitive dependency vulnerabilities (undici, picomatch, flatted).",
        ],
      },
    ],
  },
  {
    version: "0.29.1",
    date: "2026-03-25",
    sections: [
      {
        title: "UI Polish",
        items: [
          "Activity edit modal section counts (Tasks, Deliverables) now render in a smaller, lighter font for softer visual hierarchy.",
          "Blue dot indicators added to Scheduling Constraint and Dependencies section headers when content is present, matching the existing Notes indicator.",
          "Unsaved changes guard on activity edit modal: clicking outside with pending changes prompts to save. The explicit Cancel button always discards without prompting.",
        ],
      },
    ],
  },
  {
    version: "0.29.0",
    date: "2026-03-25",
    sections: [
      {
        title: "New Features",
        items: [
          "Activity Deliverables — track deliverables (documents, artifacts, sign-offs) per activity with a checklist-style UI. Appears in activity edit modal, schedule export, and print report.",
          "Activity Notes — free-text notes field per activity (up to 2,000 characters) in the activity edit modal. Blue dot indicator when notes are present.",
          "Scenario Notes — free-text notes per scenario via memo icon in the summary card. Blue dot indicator when non-empty.",
          "Finish Target placeholder styling — lighter font weight when no date is set for clearer visual distinction.",
        ],
      },
      {
        title: "Progress Bars",
        items: [
          "Activity row progress bars now support deliverables: teal bar for in-progress, green when all delivered.",
          "When both tasks and deliverables are present, two half-width bars display side by side.",
        ],
      },
      {
        title: "Export & Print",
        items: [
          "Schedule export (XLSX/CSV) includes two new columns: Deliverables and Deliverable Details.",
          "Print report includes an Activity Deliverables table.",
        ],
      },
      {
        title: "Schema",
        items: [
          "Schema version bumped from 15 to 16 (passthrough migration).",
          "Checklist item limit raised from 20 to 50 per activity.",
        ],
      },
    ],
  },
  {
    version: "0.28.2",
    date: "2026-03-25",
    sections: [
      {
        title: "Security",
        items: [
          "CSV formula injection guard expanded to cover tab and carriage return prefix characters per OWASP guidance.",
          "Added dedicated test coverage for CSV formula injection guard across all export paths.",
          "Suppressed false-positive ESLint react-hooks/refs error in PercentileTable with documented rationale.",
        ],
      },
    ],
  },
  {
    version: "0.28.1",
    date: "2026-03-25",
    sections: [
      {
        title: "Refactor",
        items: [
          "Extracted RAG schedule health computation to a pure, testable utility (computeTargetRAGColor) — memoized at call site for better render performance.",
          "Extracted Gantt chart preferences into a consolidated useGanttPreferences hook, reducing GanttChart.tsx by ~50 lines.",
          "Extracted Schedule Health threshold UI into a standalone ScheduleHealthSection component.",
          "Cleaned up redundant prop spread in GanttSection.",
        ],
      },
      {
        title: "Dependencies",
        items: [
          "Updated firebase, react-router-dom, recharts, typescript-eslint, eslint, @eslint/js, @vitejs/plugin-react to latest stable minor/patch releases.",
        ],
      },
    ],
  },
  {
    version: "0.28.0",
    date: "2026-03-25",
    sections: [
      {
        title: "New Features",
        items: [
          "Finish Target Date — set a project-level target finish date (e.g., the date promised in your project charter) in the summary card. The target date appears between the Start and Finish dates for quick reference.",
          "Gantt chart Target line — optionally display the finish target as a vertical dashed line on the Gantt chart. Toggle visibility via the 'Show Finish Target Date' checkbox in the Gantt toolbar.",
          "RAG schedule health indicator — the Target line and Finish Target date in the summary card reflect schedule health: green (simulation finishes by the green percentile), amber (within the amber threshold), or red (at risk). Gray/blue when no simulation has been run.",
          "Configurable RAG thresholds — set Green and Amber percentile thresholds in Settings under 'Finish Target — Schedule Health'. Defaults: Green at P80, Amber at P50.",
          "Monochrome-safe dash patterns — the Target line uses distinct dash patterns per RAG state (long dashes for green, medium for amber, dots for red) so schedule health is distinguishable on black-and-white prints.",
        ],
      },
    ],
  },
  {
    version: "0.27.0",
    date: "2026-03-24",
    sections: [
      {
        title: "New Features",
        items: [
          "Estimation Heuristics Suggester — new inline panel in Settings that helps you choose informed heuristic min/max percentages by selecting your industry domain and activity subdomain from a curated 73-entry reference table spanning 23 industries. Displays suggested optimistic and pessimistic percentages with rationale, and applies values to your heuristic defaults with one click.",
        ],
      },
    ],
  },
  {
    version: "0.26.2",
    date: "2026-03-24",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Corrected activity end date calculation. Previously, end dates were computed one working day too late (e.g., a 5-day activity starting Monday showed an end date of the following Monday instead of Friday). This also caused a 1-day gap between sequential activities. All scheduled dates are now consistent with standard project management conventions: the end date is the last working day of the activity. Existing project data is unaffected — only displayed schedule dates change.",
        ],
      },
    ],
  },
  {
    version: "0.26.1",
    date: "2026-03-24",
    sections: [
      {
        title: "Enhancements",
        items: [
          "Redesigned bulk action toolbar: added Status dropdown (Planned, In Progress, Complete) alongside Confidence and Distribution. All three dropdowns now stage selections until you click \"Apply.\" When applying a distribution change with heuristics enabled, you're prompted to recalculate min/max using current heuristic percentages.",
          "The browser's \"Save as PDF\" default filename now includes the project name and today's date (e.g., \"SPERT Scheduler for My Project - March 24, 2026.pdf\").",
        ],
      },
    ],
  },
  {
    version: "0.26.0",
    date: "2026-03-23",
    sections: [
      {
        title: "Enhancements",
        items: [
          "New \"Show Activity IDs\" toggle in the Gantt chart toolbar. When enabled, sequential number prefixes (#1, #2, #3...) appear before activity names across the Gantt chart, activity grid, dependency panel, milestone panel, warnings panel, and modal dialogs — making it easy to reference specific activities by number during team conversations. Numbers match the # column in the schedule export. Toggle is session-only and resets on page reload.",
        ],
      },
    ],
  },
  {
    version: "0.25.3",
    date: "2026-03-23",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Activity Edit Modal now applies heuristic min/max auto-fill when the Most Likely value is changed, matching the behavior of the activity grid. Previously, editing ML in the modal with heuristics enabled did not recalculate min and max.",
        ],
      },
    ],
  },
  {
    version: "0.25.2",
    date: "2026-03-23",
    sections: [
      {
        title: "Enhancements",
        items: [
          "Total Float and Free Float are now surfaced in three places in Dependency Mode: the schedule export (XLSX and CSV) includes new float columns; hovering over a Gantt activity bar shows a tooltip with scheduled dates and float values; and the Activity Edit Modal includes a new read-only Schedule Analysis section. Activities on the critical path are identified as such (Total Float = 0). Float values are only shown in Dependency Mode and do not appear in sequential mode schedules.",
          "Schedule export filenames now prefixed with \"spert-scheduler\" for easy identification.",
        ],
      },
    ],
  },
  {
    version: "0.25.1",
    date: "2026-03-23",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Copy image button now shows a disabled state with an explanatory tooltip in browsers that do not support image clipboard writes (Firefox). Chrome, Edge, and Brave are unaffected.",
        ],
      },
      {
        title: "Improvements",
        items: [
          "Added Import Activities quick reference guide (PDF) link to the import section",
          "Updated Quick Reference Guide for v0.25.0",
          "PDF links now open in a new browser tab instead of triggering a download",
        ],
      },
    ],
  },
  {
    version: "0.25.0",
    date: "2026-03-22",
    sections: [
      {
        title: "New Features",
        items: [
          "Import activities from CSV file or clipboard paste — parse spreadsheet data into a new scenario with full validation, dependency resolution, and cycle detection",
          "Download CSV template with 10 example activities demonstrating all four distribution types (T-Normal, LogNormal, Triangular, Uniform) with realistic dependency chains",
          "Live preview with debounced parsing, row-level error/warning display, and summary statistics",
          "Import to a new project or add as a scenario to an existing project, with one-click navigation to the imported project",
          "Confidence Level is optional for Triangular and Uniform distributions (only affects T-Normal and LogNormal)",
        ],
      },
    ],
  },
  {
    version: "0.24.4",
    date: "2026-03-21",
    sections: [
      {
        title: "New Features",
        items: [
          "Dependency panel sort toggle — switch between alphabetical (A→Z) and schedule order (by predecessor start date) to view dependencies in the order they appear in the schedule",
        ],
      },
    ],
  },
  {
    version: "0.24.3",
    date: "2026-03-20",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Scheduling constraints (SNET, MSO, MFO, FNET) now work in sequential (non-dependency) mode — previously constraints were silently ignored when dependency mode was off",
          "Monte Carlo simulation in sequential mode now respects constraint-induced schedule gaps (position-tracking path with per-trial constraint application)",
        ],
      },
    ],
  },
  {
    version: "0.24.2",
    date: "2026-03-20",
    sections: [
      {
        title: "Security",
        items: [
          "Gate project name console.warn behind import.meta.env.DEV in Firestore driver",
          "Add CSV formula injection guard to simulation CSV export csvEscape() for suite consistency",
        ],
      },
    ],
  },
  {
    version: "0.24.1",
    date: "2026-03-20",
    sections: [
      {
        title: "Refactoring",
        items: [
          "Extract ChecklistSection component from ActivityEditModal (~130 LOC reduction) with controlled component pattern",
          "Deduplicate CONSTRAINT_LABELS — shared constant and constraintLabel() helper now in @domain/helpers/constraint-labels.ts",
        ],
      },
      {
        title: "Bug Fixes",
        items: [
          "Fix handleAddTask stale closure — checklist.length in useCallback dependency array caused unnecessary recreations",
        ],
      },
    ],
  },
  {
    version: "0.24.0",
    date: "2026-03-20",
    sections: [
      {
        title: "New Features",
        items: [
          "Activity task checklists — add, toggle, reorder, and remove tasks within each activity via the Activity Edit modal",
          "New \"Tasks\" section in Activity Edit modal with drag-and-drop reordering (max 20 tasks per activity)",
          "Thin progress bar under activity name in grid — color-coded: blue for in-progress, green when all tasks complete; clickable to open Activity Edit modal",
          "Checklist progress visible in print report as \"Activity Tasks\" section with per-activity completion counts",
          "Schedule export (XLSX/CSV) includes Tasks summary and Task Details columns",
        ],
      },
      {
        title: "UI Improvements",
        items: [
          "Task input retains focus after adding a task for rapid entry of multiple tasks",
        ],
      },
      {
        title: "Technical",
        items: [
          "Schema v13 → v14 migration (optional checklist field on Activity)",
          "Dedicated store method for checklist updates preserves simulation results (no unnecessary re-runs)",
          "Activity duplication and scenario cloning generate fresh checklist item IDs",
        ],
      },
    ],
  },
  {
    version: "0.23.1",
    date: "2026-03-19",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Fix CDF chart x-axis \"Duration (days)\" label clipped by insufficient bottom margin",
          "Fix print Gantt dependency arrows rendering on top of bars instead of behind them",
        ],
      },
      {
        title: "Performance",
        items: [
          "Bootstrap CI computation 17× faster — batch all percentiles per sort instead of sorting per percentile",
          "Show 95% CI toggle now defers computation via setTimeout(0) to keep checkbox responsive",
        ],
      },
      {
        title: "UI Improvements",
        items: [
          "Print Gantt buffer row label changed from \"Buffer\" to \"Schedule Buffer\" to match interactive chart",
          "Print Gantt buffer bar uses hatched yellow fill instead of solid yellow to match interactive chart",
          "Gantt buffer bar duration label (+Xd) now has a white halo for readability over hatched pattern",
          "Activity Edit modal: Name and Status fields side-by-side for compact layout",
          "Dependency Edit modal: Relationship Type and Lag Days side-by-side; predecessor/successor always editable via dropdowns",
          "Dependency panel: list sorted alphabetically by predecessor then successor name",
          "Dependency panel: click any row to open edit modal for full dependency editing",
          "Dependency panel: placeholder text in add-dependency dropdowns styled with muted color",
          "Locked scenarios: Gantt chart arrows fully unresponsive (no hover highlight, tooltip, or click)",
          "Constraint column dash and tags show pointer cursor to indicate clickability",
          "Scenario summary card: improved toggle-to-label spacing",
        ],
      },
    ],
  },
  {
    version: "0.23.0",
    date: "2026-03-19",
    sections: [
      {
        title: "New Features",
        items: [
          "Click any Gantt chart bar to open the expanded Activity Edit modal — edit name, status, estimates, constraints, and dependencies all in one place",
          "Click any dependency arrow in the Gantt chart to edit its relationship type, lag days, or delete it via a new Dependency Edit modal",
          "Hover over dependency arrows to highlight them with thicker strokes and brighter colors for easy identification",
          "Add new dependencies directly from the Activity Edit modal's Dependencies section",
          "Terminal activity markers on Gantt chart — right-edge stripe automatically marks activities with no successor in dependency mode",
        ],
      },
    ],
  },
  {
    version: "0.22.3",
    date: "2026-03-19",
    sections: [
      {
        title: "New Features",
        items: [
          "Click activity names in the Gantt chart to rename them inline — saves on blur or Enter, cancel with Escape",
        ],
      },
      {
        title: "UI Improvements",
        items: [
          "Gantt legend reordered: Complete, In Progress, Planned (matches workflow progression)",
          "Gantt legend: Today now appears before Finish to match left-to-right reading order on chart",
        ],
      },
    ],
  },
  {
    version: "0.22.2",
    date: "2026-03-19",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Fix histogram buffer shading not appearing when Parkinson's Law clamps all trials above deterministic duration",
        ],
      },
      {
        title: "Security",
        items: [
          "Add hasOnly() field constraints to Firestore users/{uid} write rule to prevent arbitrary field injection",
          "Add hasOnly() field constraints to Firestore spertscheduler_settings write rule to restrict writable keys",
          "Add defensive ?? true fallback to Parkinson's Law preference read in Settings page",
          "Harden schema migration v12→v13 to normalize non-boolean parkinsonsLawEnabled values via typeof check",
        ],
      },
    ],
  },
  {
    version: "0.22.1",
    date: "2026-03-18",
    sections: [
      {
        title: "Refactoring",
        items: [
          "Extract shared ToggleSwitch component from ScenarioSummaryCard and PreferencesSection (6 duplicated toggle instances → 1 reusable component)",
        ],
      },
      {
        title: "Dependencies",
        items: [
          "Upgrade zustand 5.0.11→5.0.12, tailwindcss 4.2.1→4.2.2, @tailwindcss/vite 4.2.1→4.2.2, typescript-eslint 8.57.0→8.57.1, @types/react 19.2.10→19.2.14",
        ],
      },
    ],
  },
  {
    version: "0.22.0",
    date: "2026-03-18",
    sections: [
      {
        title: "Features",
        items: [
          "Add configurable Parkinson's Law toggle — disable per-scenario to allow simulated activity durations below the deterministic schedule",
        ],
      },
      {
        title: "Enhancements",
        items: [
          "Add Parkinson's Law status to printed project report",
          "Add Parkinson's Law default toggle to user preferences",
          "Compact scenario summary card layout — consolidate target labels, shrink heuristic inputs, add tooltips to all toggles",
        ],
      },
    ],
  },
  {
    version: "0.21.2",
    date: "2026-03-18",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Fix LogNormal distribution sparkline curve peaking at wrong position — peak now aligns with the most-likely (mode) marker",
          "Fix mode marker vertical line offset in all distribution sparklines — now accounts for SVG padding to align with curve peak",
          "Fix histogram Buffer shading starting at Monte Carlo mean instead of deterministic P50 duration — shaded region now matches the summary card buffer",
        ],
      },
      {
        title: "Enhancements",
        items: [
          "Make \"Run simulation\" text clickable in schedule buffer placeholder, giving users a third trigger point for simulation",
        ],
      },
      {
        title: "Security",
        items: [
          "Add CSV formula injection guard for schedule exports",
          "Add 10 MB file size guard at the import service layer",
          "Filter scenario memory localStorage entries to string values only",
          "Gate preferences validation logging behind development mode",
          "Document Firestore enum validation limitations in SECURITY.md",
        ],
      },
    ],
  },
  {
    version: "0.21.1",
    date: "2026-03-18",
    sections: [
      {
        title: "Refactoring",
        items: [
          "Extract type-dispatch helpers in scheduling core to deduplicate SS/FF/FS forward and backward pass logic",
          "Extract shared WarningItem component in WarningsPanel for consistent constraint/dependency conflict rendering",
        ],
      },
    ],
  },
  {
    version: "0.21.0",
    date: "2026-03-18",
    sections: [
      {
        title: "New Features",
        items: [
          "Add Start-to-Start (SS) and Finish-to-Finish (FF) dependency relationship types alongside existing Finish-to-Start (FS)",
          "Type-aware forward/backward pass scheduling in both integer and date domains",
          "Dependency type selector in add form and inline editing on existing dependencies",
          "Type-aware Gantt chart arrow anchors: SS left-to-left, FF right-to-right, FS right-to-left",
          "Dependency constraint violation detection and display in Warnings panel",
          "Schedule export (XLSX/CSV) shows dependency type in predecessor/successor references (e.g., 1FS+2d, 2SS, 3FF)",
          "Gantt chart toggle to show/hide dependency arrows (persisted preference)",
          "FF arrows use U-turn path with left-pointing arrowhead at successor's finish",
        ],
      },
      {
        title: "Technical",
        items: [
          "Schema v11→v12 migration with defensive type write-forward",
          "Unified LS-based backward pass for all dependency types",
          "Post-pass dependency validation with sign-dispatch for negative lag",
        ],
      },
    ],
  },
  {
    version: "0.20.4",
    date: "2026-03-18",
    sections: [
      {
        title: "Enhancements",
        items: [
          "Add optional constraint note field (up to 500 characters) to document constraint rationale",
          "Add Constraints section to print report with Type, Date, Mode, and Note columns",
          "Add Constraint Note column to XLSX/CSV schedule exports",
          "Add SPERT® branding to print report header and footer",
          "Add sign-in buttons to Cloud Storage settings section for discoverability",
        ],
      },
    ],
  },
  {
    version: "0.20.3",
    date: "2026-03-18",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Fix heuristic Min/Max % inputs rejecting intermediate keystrokes (now validates on blur)",
          "Format constraint warning dates to match user's date format preference",
          "Change Clear constraint button color from red to green (no-error semantic)",
          "Use unique blue C icon for constraint legend indicator (was identical to Planned)",
          "Remove misleading hover pencil icon from Gantt chart rows",
        ],
      },
      {
        title: "Enhancements",
        items: [
          "Move schedule export (XLSX/CSV) buttons into summary card buffer row, reclaiming vertical space",
        ],
      },
    ],
  },
  {
    version: "0.20.2",
    date: "2026-03-17",
    sections: [
      {
        title: "Security",
        items: [
          "Escalate write-forward migration failures to error callback",
          "Add iteration guard to constraint date picker non-working-day snap loop",
          "Validate constraint type/mode enum domains in worker payload filter",
          "Reject schema versions below 1 on project import",
          "Fix localStorage key namespace collision for active-scenario persistence",
          "Harden filename sanitization: empty fallback, 200-char truncation",
          "Log Zod validation failures in preferences loader for diagnostics",
        ],
      },
    ],
  },
  {
    version: "0.20.1",
    date: "2026-03-17",
    sections: [
      {
        title: "Refactoring",
        items: [
          "Extract useScenarioComparison hook from ProjectPage (comparison mode state + handlers)",
          "Extract EstimateInputs component from UnifiedActivityRow (Min/ML/Max numeric inputs)",
          "Extract BulkActionToolbar component from UnifiedActivityGrid (bulk selection UI)",
        ],
      },
    ],
  },
  {
    version: "0.20.0",
    date: "2026-03-17",
    sections: [
      {
        title: "New Features",
        items: [
          "Activity scheduling constraints: MSO, MFO, SNET, SNLT, FNET, FNLT with Hard/Soft modes",
          "Activity Edit Modal for managing scheduling constraints (click constraint badge in grid or edit icon on Gantt hover)",
          "Warnings Panel showing constraint conflicts and violations with severity levels",
          "Constraint column in activity grid (dependency mode) with clickable badges",
          "Constraint indicators on Gantt chart bars (interactive and print)",
          "Dual backward pass: constraint-adjusted late dates (display) + network-driven late dates (CPM float)",
          "Monte Carlo simulation respects hard constraints per trial (MSO, MFO, SNET, FNET clamping)",
          "Schema v10 to v11 migration with write-forward for Firestore",
        ],
      },
      {
        title: "Enhancements",
        items: [
          "Schedule export (XLSX/CSV) includes constraint type, date, and mode columns",
          "Gantt legend includes constraint indicator when constraints are present",
          "Sequential-mode banner when constraints exist but dependency mode is off",
          "totalFloat computed from network-driven backward pass (not constraint-adjusted)",
          "Soft constraint badges in activity grid show amber shading when a warning condition exists",
          "Wider activity name column in grid \u2014 reclaimed space from Distribution, Min/ML/Max, Confidence, and Actions columns",
          "Wider activity name area in Gantt chart (interactive and print) \u2014 shows up to 38 characters",
          "Date format option changed from YYYY-MM-DD to YYYY/MM/DD to prevent line-wrapping in grid cells",
          "Removed duplicate activity button from grid rows",
        ],
      },
    ],
  },
  {
    version: "0.19.3",
    date: "2026-03-17",
    sections: [
      {
        title: "Enhancements",
        items: [
          "Add \"Date prepared\" label to bottom-right of Gantt chart (interactive + print), providing context when the chart is copied or shared",
        ],
      },
      {
        title: "Bug Fixes",
        items: [
          "Fix Max % heuristic input not accepting typed values (removed HTML min constraint that blocked intermediate keystrokes)",
          "Fix Gantt chart showing activities in topological sort order instead of grid order when dependency mode is enabled",
        ],
      },
    ],
  },
  {
    version: "0.19.2",
    date: "2026-03-17",
    sections: [
      {
        title: "Security",
        items: [
          "Validate cached country data with Zod before use (loadCachedCountries)",
          "Add regex guard and encodeURIComponent on country code before URL construction (fetchPublicHolidays)",
          "Namespace localStorage cache key to spert-scheduler:nager-countries",
        ],
      },
    ],
  },
  {
    version: "0.19.1",
    date: "2026-03-17",
    sections: [
      {
        title: "Improvements",
        items: [
          "Updated ARCHITECTURE.md and SECURITY.md with v0.19.0 domain model, calendar validation, and security documentation",
          "Simplified Zustand selectors in CalendarPage and useWorkCalendar hook (removed unnecessary useShallow wrappers)",
        ],
      },
    ],
  },
  {
    version: "0.19.0",
    date: "2026-03-17",
    sections: [
      {
        title: "New Features",
        items: [
          "Configurable work week: click interactive day pills to toggle work days on/off, supporting any combination including non-contiguous schedules (e.g., Mon/Wed/Fri)",
          "Converted work days: override non-work days as work days on a per-project basis (e.g., make specific Saturdays count as work days)",
          "Smart validation: warns when adding a date that is already a work day or falls on a holiday",
          "Amber warning when converted work day list exceeds 50 entries, suggesting work week adjustment instead",
        ],
      },
      {
        title: "Improvements",
        items: [
          "Holiday-blocked conversion notification now persists until acknowledged via \"Got it\" button (replaces auto-dismiss toast)",
          "Calendar page dynamically describes the active work week instead of hardcoded \"Monday through Friday\"",
          "All scheduling, Gantt charts, and exports respect the configured work week",
          "CalendarConfigurationError banner when work week settings produce no valid work days",
          "Zustand store selectors refactored to eliminate re-render cascades",
        ],
      },
      {
        title: "Testing",
        items: [
          "Added 85 new tests (643 → 728 total) covering work weeks, holidays, calendar layering, date boundaries, and Monte Carlo edge cases",
          "6 property-based tests (fast-check) for calendar round-trips and Parkinson's Law floor guarantees",
        ],
      },
    ],
  },
  {
    version: "0.18.2",
    date: "2026-03-16",
    sections: [
      {
        title: "Security",
        items: [
          "Added Zod schema validation to Nager.Date API responses (countries and holidays)",
          "Added runtime type guards to worker milestone/dependency payload conversion",
          "Added filename sanitization for schedule exports (strips invalid characters)",
        ],
      },
    ],
  },
  {
    version: "0.18.1",
    date: "2026-03-16",
    sections: [
      {
        title: "Improvements",
        items: [
          "Decomposed CalendarEditor.tsx (619 LOC) into HolidayLoader, HolidayList, and shell (~150 LOC each)",
          "Fixed memory leak in downloadFile(): wrapped URL.createObjectURL() in try-finally to ensure cleanup on error",
        ],
      },
    ],
  },
  {
    version: "0.18.0",
    date: "2026-03-16",
    sections: [
      {
        title: "New Features",
        items: [
          "Schedule grid export: download the current scenario's activity schedule as a formatted XLSX or plain CSV file",
          "XLSX export includes professional formatting: bold headers, light fill, frozen column header row, auto-width columns, thin borders",
          "Summary metadata block at top of export: project/scenario name, dates, buffer, targets, dependency mode status",
          "Predecessor and Successor columns (dependency mode only) using activity numbers with lag notation (e.g., \"1 +2d, 3\")",
          "Export available from both the project page (inline button near grid) and the Settings page (Schedule Export section)",
          "XLSX/CSV toggle: active format button highlights blue to indicate last-exported format",
          "Disabled export hint with clickable \"Run simulation\" link that triggers simulation directly",
          "Confidence column blank in exports for Triangular and Uniform distributions (not applicable)",
        ],
      },
      {
        title: "Improvements",
        items: [
          "Moved format-labels.ts from @ui/helpers to @domain/helpers (pure domain logic, fixes layer violation)",
          "Widened downloadFile() to accept BlobPart (string, ArrayBuffer, Uint8Array) for binary file downloads",
          "XLSX column A auto-sized to fit longest summary key label",
        ],
      },
    ],
  },
  {
    version: "0.17.0",
    date: "2026-03-16",
    sections: [
      {
        title: "New Features",
        items: [
          "Country holiday loader: select from 100+ countries to load public holidays via Nager.Date API",
          "Multi-country support: load holidays from multiple countries additively, with automatic name merging for shared dates",
          "Country labels on API holidays show origin country or \"Multi\" for shared dates",
          "Optional locale field for manual holidays (e.g., state or region name)",
          "Default country auto-detected from browser locale",
        ],
      },
      {
        title: "Improvements",
        items: [
          "Holidays filtered to globally observed days only, visually distinguished from manual entries",
          "Selected country persists across sessions",
          "Built-in US holidays remain available as offline fallback when API is unavailable",
        ],
      },
    ],
  },
  {
    version: "0.16.4",
    date: "2026-03-16",
    sections: [
      {
        title: "Improvements",
        items: [
          "Updated first-run notification to clarify browsewrap agreement for all users",
        ],
      },
    ],
  },
  {
    version: "0.16.3",
    date: "2026-03-11",
    sections: [
      {
        title: "Infrastructure",
        items: [
          "Pinned Node.js version to 22 LTS (engines field, .nvmrc) ahead of Node 20 EOL",
          "Aligned @types/node to ^22 for Node 22 LTS type definitions",
        ],
      },
    ],
  },
  {
    version: "0.16.2",
    date: "2026-03-11",
    sections: [
      {
        title: "Security",
        items: [
          "Sharing operations now use Firestore transactions for atomic read-verify-write, preventing race conditions",
          "ISO date validation rejects invalid calendar dates (e.g., Feb 30, non-leap-year Feb 29)",
          "Sharing error messages unified to prevent email enumeration",
          "Email normalization ensures consistent case-insensitive user lookup",
          "ToS localStorage flags properly cleared on sign-out",
          "SECURITY.md and firestore.rules updated to match production configuration",
        ],
      },
    ],
  },
  {
    version: "0.16.1",
    date: "2026-03-11",
    sections: [
      {
        title: "Improvements",
        items: [
          "Decomposed GanttChart.tsx into useGanttLayout hook, GanttSvgDefs, and GanttLegend components",
          "Extracted PrintGanttChart from PrintableReport.tsx into its own file",
          "DRYed simulation parameter building into buildSimulationParams helper (shared by manual run and auto-run)",
          "Extracted useAutoRunSimulation hook from ProjectPage.tsx",
          "Updated recharts, react-router-dom, Tailwind CSS, and 7 other dependencies to latest stable versions",
          "Fixed recharts 3.8.0 Tooltip formatter type compatibility",
          "Resolved all 56 ESLint errors and 20 warnings across the codebase (zero remaining)",
          "Fixed conditional React hooks in AuthButton, SharingSection, and StorageModeSection (rules-of-hooks compliance)",
          "Added underscore-prefix convention for intentionally unused variables in ESLint config",
        ],
      },
    ],
  },
  {
    version: "0.16.0",
    date: "2026-03-11",
    sections: [
      {
        title: "Features",
        items: [
          "Added Terms of Service and Privacy Policy links in a persistent footer on every page",
          "Added first-run informational banner explaining optional Cloud Storage and legal agreements",
          "Added clickwrap consent modal that intercepts Cloud Storage sign-in — requires agreement to ToS and Privacy Policy before Firebase Auth",
          "Firestore ToS acceptance record written to users/{uid} after successful sign-in with read-before-write pattern",
          "Returning user version check on app load — signs out users with outdated or missing ToS acceptance",
          "Reference copies of Terms of Service and Privacy Policy added to /legal",
        ],
      },
    ],
  },
  {
    version: "0.15.3",
    date: "2026-03-10",
    sections: [
      {
        title: "Improvements",
        items: [
          "Added copyright headers to all source files with GPL v3 license attribution",
          "LICENSE file updated with author attribution block and Section 7 additional terms for attribution and UI notice preservation",
        ],
      },
    ],
  },
  {
    version: "0.15.2",
    date: "2026-03-09",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Fixed project import silently failing in cloud storage mode — imported projects now sync to Firestore correctly",
          "Fixed real-time sync listeners not established for projects created or imported after initial cloud load",
          "Fixed race condition where switching storage modes during initial cloud load could overwrite local data",
          "User preferences now sync bidirectionally with Firestore in cloud storage mode",
          "Cancel pending debounced saves before project create/delete to prevent stale data overwrites",
          "Preferences migration now uses merge to preserve existing cloud preferences from other devices",
        ],
      },
    ],
  },
  {
    version: "0.15.1",
    date: "2026-03-09",
    sections: [
      {
        title: "Improvements",
        items: [
          "Gantt chart toggle states (view mode, today line, critical path, project name) now persist across page refreshes and browser sessions via user preferences",
          "Last-active scenario is remembered per project — reopening a project restores the scenario you were last working on instead of always defaulting to Baseline",
        ],
      },
    ],
  },
  {
    version: "0.15.0",
    date: "2026-03-09",
    sections: [
      {
        title: "Improvements",
        items: [
          "Print Gantt chart now matches interactive chart: dependency arrows with Bezier curves, critical path highlighting (red stripe + red arrows), finish line with date, today line, tick grid with labels, project name header, milestone target dates, and contextual legend",
        ],
      },
    ],
  },
  {
    version: "0.14.5",
    date: "2026-03-09",
    sections: [
      {
        title: "Improvements",
        items: [
          "Added optional project name header toggle to Gantt chart — when enabled, displays the project name left-justified at the top of the chart (included in copy-as-image)",
        ],
      },
    ],
  },
  {
    version: "0.14.4",
    date: "2026-03-09",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Fixed Gantt chart copy-as-image still failing on SVG elements (dependency arrows, bars, text) that inherit oklch() colors; neutralization now covers all computed CSS properties on both HTML and SVG elements, plus Tailwind v4 CSS custom properties on :root",
        ],
      },
    ],
  },
  {
    version: "0.14.3",
    date: "2026-03-09",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Fixed Gantt chart copy-as-image failing due to unhandled oklch() colors in the legend (Tailwind CSS v4); oklch values are now converted to RGB preserving visual fidelity",
        ],
      },
    ],
  },
  {
    version: "0.14.2",
    date: "2026-03-09",
    sections: [
      {
        title: "Improvements",
        items: [
          "Added Quick Reference Guide PDF download to the About page",
          "Updated About page: default trial count corrected to 10,000, data privacy section now describes optional cloud storage",
        ],
      },
    ],
  },
  {
    version: "0.14.1",
    date: "2026-03-08",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Fixed cloud sync replacing local projects with empty data when Firestore returns no projects (data-loss guard)",
          "Fixed storage mode switching to cloud even when migration fails — mode now stays on local if migration errors or has failures",
        ],
      },
    ],
  },
  {
    version: "0.14.0",
    date: "2026-03-08",
    sections: [
      {
        title: "New Features",
        items: [
          "Critical path visualization: toggleable red left stripe on Gantt bars and red dependency arrows for critical-path activities (dependency mode only, on by default)",
          "Today's date line: toggleable violet dashed vertical line showing today's position on the Gantt chart timeline",
          "Gantt chart legend: contextual legend below the chart explains bar colors, critical path indicator, uncertainty hatching, finish line, today line, and milestones",
        ],
      },
    ],
  },
  {
    version: "0.13.0",
    date: "2026-03-08",
    sections: [
      {
        title: "New Features",
        items: [
          "In-progress activities now respect elapsed working days: the Actual column auto-populates with elapsed days when an activity is marked \"In Progress\"",
          "Monte Carlo simulation floors each trial at elapsed + 1 for in-progress activities, producing tighter schedule buffers that reflect work already completed",
          "Clearing and blurring the Actual field for an in-progress activity auto-recalculates elapsed days from the scheduled start date",
          "Gantt chart solid/hatched bars for in-progress activities reflect the elevated duration floor",
        ],
      },
      {
        title: "Bug Fixes",
        items: [
          "Fixed milestone schedule stale data: adding/removing milestones with startsAtMilestone constraints now correctly triggers schedule recomputation",
        ],
      },
      {
        title: "Refactoring",
        items: [
          "Extracted resolveActivityDuration helper in deterministic.ts — DRYs identical 3-way branch (complete/inProgress/planned) from 4 functions",
          "Extracted mutateScenario helper in use-project-store.ts — DRYs lock-guard + undo + persist pattern from 15 store actions",
          "Decomposed SettingsPage.tsx (910 LOC) into 4 focused section components: PreferencesSection, LocalStorageSection, ExportSection, ImportSection",
          "Extracted changelog data array (670+ LOC) from ChangelogPage.tsx to changelog-data.ts",
          "Extracted activity row helpers (focusField, focusNextRow, focusPrevRow, computeElapsedDays) to activity-row-helpers.ts",
        ],
      },
      {
        title: "Quality",
        items: [
          "530 automated tests across 39 test files (up from 520/38 in v0.12.3)",
          "Added 10 sensitivity analysis tests covering empty input, sorting, variance contributions, coefficient of variation, zero-variance edge case, sdOverride, and getTopSensitiveActivities",
        ],
      },
    ],
  },
  {
    version: "0.12.3",
    date: "2026-03-07",
    sections: [
      {
        title: "Fixes",
        items: [
          "Scenario comparison now uses dependency-aware scheduling, fixing incorrect buffer and end-date values for scenarios with dependencies enabled",
        ],
      },
    ],
  },
  {
    version: "0.12.2",
    date: "2026-03-07",
    sections: [
      {
        title: "New Features",
        items: [
          "Gantt chart bars are now color-coded by activity status: blue (Planned), orange (In Progress), gray (Complete)",
          "Status colors apply to both interactive and print Gantt charts, including uncertainty hatching",
        ],
      },
      {
        title: "Fixes",
        items: [
          "Activity grid inputs are now properly disabled when a scenario is locked",
          "Status column widened so \"In Progress\" displays without truncation",
        ],
      },
    ],
  },
  {
    version: "0.12.1",
    date: "2026-03-07",
    sections: [
      {
        title: "Improvements",
        items: [
          "Project start date is now editable via a date picker in the Scenario Summary Card",
          "Milestone panel moved above Predecessor panel so the Gantt chart is visible while editing dependencies",
          "Confidence field is disabled for distributions that don't use it (Triangular, Uniform) with explanatory tooltip",
          "Milestone label clarified: \"Must finish before\" \u2192 \"Must finish before milestone\"",
          "Gantt chart finish date uses abbreviated month names to prevent truncation",
          "Gantt chart font sizes increased for better readability (activity names, date labels, milestones)",
          "Activity name truncation limit increased from 20 to 23 characters on Gantt chart",
        ],
      },
      {
        title: "Fixes",
        items: [
          "Tab navigation no longer gets stuck when Confidence field is disabled (Triangular/Uniform)",
          "Tab from Max field correctly skips disabled Confidence and reaches Distribution",
          "Removed unreachable dead code in distribution recommendation engine",
        ],
      },
    ],
  },
  {
    version: "0.12.0",
    date: "2026-03-07",
    sections: [
      {
        title: "Cloud Storage",
        items: [
          "Optional Firebase/Firestore cloud persistence on the shared spert-suite Firebase project",
          "Local-first architecture: app works identically without Firebase config; cloud is fully opt-in",
          "Storage mode toggle in Settings (Local/Cloud) with one-way migration from localStorage to Firestore",
          "Real-time sync across tabs and devices via Firestore onSnapshot listeners",
          "Simulation results stripped for cloud saves to stay within the Firestore 1 MB document limit",
        ],
      },
      {
        title: "Authentication",
        items: [
          "Google and Microsoft SSO via Firebase Authentication (popup with redirect fallback)",
          "Sign In button in the header (hidden when Firebase is not configured)",
          "User profile synced to Firestore on sign-in for email-based member lookup",
        ],
      },
      {
        title: "Project Sharing",
        items: [
          "Share projects with other users by email (owner/editor/viewer roles)",
          "Sharing panel on the project page for project owners in cloud mode",
          "Firestore security rules enforce role-based access and prevent editor privilege escalation",
        ],
      },
      {
        title: "Technical",
        items: [
          "Event bus pattern decoupling Zustand store from async Firestore writes",
          "Debounced cloud saves (500ms) with beforeunload flush for pending writes",
          "Cross-device preferences sync to Firestore",
          "Firebase SDK chunk splitting in Vite build for optimized loading",
          "511 automated tests across 38 test files",
        ],
      },
    ],
  },
  {
    version: "0.11.2",
    date: "2026-03-07",
    sections: [
      {
        title: "Security",
        items: [
          "Added Content Security Policy (CSP) meta tag to restrict script, style, image, and worker sources",
          "Added .max() length constraints to all Zod schema string fields (IDs: 64, names: 200, seeds: 100)",
          "Added .max() size constraints to all Zod schema array fields (activities: 500, deps: 2000, milestones: 100, samples: 100k, scenarios: 20, holidays: 1000)",
          "Fixed schema optionality mismatch: dependencies and milestones arrays are now required in ScenarioSchema (matching TypeScript interface and V8 migration guarantees)",
        ],
      },
    ],
  },
  {
    version: "0.11.1",
    date: "2026-03-07",
    sections: [
      {
        title: "Refactoring",
        items: [
          "Extracted milestone-service.ts from project-service.ts for focused milestone CRUD operations",
          "Extracted dependency-service.ts from project-service.ts for focused dependency CRUD operations",
          "Extracted buildMilestoneSimParams as a pure utility function in core/schedule for testability",
          "project-service.ts reduced from 418 to 290 LOC; new modules re-exported for backward compatibility",
          "ProjectPage.tsx reduced by 40+ LOC by removing inline milestone simulation parameter logic",
        ],
      },
      {
        title: "Quality",
        items: [
          "494 automated tests across 36 test files (up from 471/33 in v0.11.0)",
          "Added 5 mergeCalendars tests covering all input combinations and calendar integration",
          "Added 5 milestone-service tests covering add, remove, update, assign, and constraint operations",
          "Added 6 dependency-service tests covering add, remove, update lag, and bulk cleanup",
          "Added 7 milestone-sim-params tests including weekend/holiday snapping and calendar-aware offsets",
        ],
      },
    ],
  },
  {
    version: "0.11.0",
    date: "2026-03-07",
    sections: [
      {
        title: "Milestones",
        items: [
          "Added Milestones feature: fixed-date checkpoints with per-milestone schedule buffer and health indicators",
          "Milestone Panel UI for creating, editing, and assigning activities to milestones (requires dependency mode)",
          "Per-milestone Monte Carlo simulation: tracks finish times for each milestone's activity set independently",
          "Milestone buffer calculation with slack days and health status (green/amber/red)",
          "Gantt chart milestone markers: color-coded diamond markers with vertical dashed lines at target dates",
          "Activity 'starts at milestone' constraint: activities can be pinned to start on a milestone's target date",
          "Milestone-aware deterministic scheduling: startsAtMilestoneId constraint in dependency forward pass",
          "Scenario cloning preserves and remaps milestone IDs and activity milestone references",
        ],
      },
      {
        title: "Global Calendar",
        items: [
          "Company-wide holiday calendar that applies to all projects (e.g., US federal holidays)",
          "Per-project calendars remain for project-specific non-work days (e.g., team offsite, vendor shutdown)",
          "Global and per-project calendars are merged at schedule computation time",
          "Calendar page redesigned with two sections: Company Holidays and Project-Specific Non-Work Days",
        ],
      },
      {
        title: "Gantt Chart",
        items: [
          "Dependency arrows use cubic B\u00e9zier curves with shorter horizontal stubs for cleaner routing",
          "Overlap case arrows route with a flatter descent and connect to arrowheads from the left",
          "Milestone markers rendered as color-coded diamonds with vertical dashed lines at target dates",
        ],
      },
      {
        title: "User Interface",
        items: [
          "Collapsible Milestones and Dependencies sections matching the Gantt chart toggle pattern",
        ],
      },
      {
        title: "Schema",
        items: [
          "Schema v8: Added milestones array to scenarios, milestoneId and startsAtMilestoneId to activities",
          "Automatic migration from v7 to v8 adds empty milestones array to existing scenarios",
        ],
      },
      {
        title: "Quality",
        items: [
          "471 automated tests across 33 test files",
        ],
      },
    ],
  },
  {
    version: "0.10.1",
    date: "2026-03-07",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Fixed Gantt chart not resizing when dependencies change \u2014 chart now defensively scans all scheduled activity end dates",
          "Fixed negative lag (lead time) having no effect \u2014 addWorkingDays ignored negative offsets, now uses subtractWorkingDays for lead time",
        ],
      },
      {
        title: "UX Improvements",
        items: [
          "Lag input field clears on focus (placeholder \"0\" instead of hard-to-select value), commits on blur or Enter",
          "Negative lag values fully supported in the UI for lead time scheduling",
        ],
      },
    ],
  },
  {
    version: "0.10.0",
    date: "2026-03-06",
    sections: [
      {
        title: "Gantt Chart",
        items: [
          "Interactive Gantt chart with dependency arrows, activity bars, and schedule buffer visualization",
          "Deterministic and With Uncertainty toggle showing per-activity uncertainty ranges",
          "Green dashed finish line at the buffered project end date with long-form date label",
          "Dependency arrows render behind activity bars for clean visual z-ordering",
          "Copy Gantt chart to clipboard as PNG image",
          "Range-adaptive time axis: daily, weekly, biweekly, or monthly ticks based on project duration",
          "Print-optimized Gantt chart in the printable report",
        ],
      },
      {
        title: "Refactoring",
        items: [
          "Extracted shared Gantt constants and utilities into gantt-constants.ts and gantt-utils.ts",
          "Eliminated code duplication between interactive and print Gantt charts",
          "GanttChart.tsx reduced from 767 to ~625 LOC via shared module extraction",
          "PrintableReport.tsx reduced from 491 to ~455 LOC by using shared utilities",
          "Added GanttChart to barrel export in charts/index.ts",
        ],
      },
      {
        title: "Bug Fixes",
        items: [
          "Fixed html2canvas crash on Tailwind CSS v4 oklch() color functions during chart copy",
          "Fixed undefined variable (fromX) in Gantt lag label positioning",
          "Fixed two prefer-const lint errors in deterministic.ts and UnifiedActivityRow.tsx",
        ],
      },
      {
        title: "Security",
        items: [
          "Resolved 3 npm audit vulnerabilities (rollup path traversal, minimatch ReDoS, ajv ReDoS)",
        ],
      },
      {
        title: "Quality",
        items: [
          "452 automated tests across 33 test files",
          "22 new unit tests for Gantt utility functions (dateToX, generateTicks, buildOrderedActivities, etc.)",
        ],
      },
    ],
  },
  {
    version: "0.9.0",
    date: "2026-03-06",
    sections: [
      {
        title: "Activity Dependencies",
        items: [
          "Opt-in dependency mode per scenario \u2014 toggle in the Scenario Summary Card",
          "Finish-to-Start (FS) dependencies with optional lag days (negative lag for lead time)",
          "Dependency Panel with add form, inline lag editing, and one-click removal",
          "Cycle prevention: the add form validates with real-time cycle detection before allowing new dependencies",
          "Duplicate prevention: cannot add the same predecessor\u2192successor relationship twice",
        ],
      },
      {
        title: "Dependency-Aware Scheduling",
        items: [
          "Topological sort (Kahn's algorithm) determines correct execution order",
          "Critical path method computes project duration accounting for parallelism",
          "Activities with no predecessors start in parallel on the project start date",
          "Deterministic schedule respects dependency constraints and lag days",
          "Monte Carlo simulation uses critical path per trial instead of flat summation",
          "Schedule buffer formula preserved: MC percentile at project target minus critical path duration",
        ],
      },
      {
        title: "Backward Compatibility",
        items: [
          "Dependencies toggle defaults to OFF \u2014 existing projects behave identically",
          "Toggling mode off preserves dependencies (not deleted), reverts to sequential schedule",
          "Schema version 7 with automatic v6\u2192v7 migration (adds dependencies array and mode flag)",
          "Dependencies survive export/import and scenario cloning (IDs remapped correctly)",
          "Deleting an activity automatically cleans up all its dependencies",
        ],
      },
      {
        title: "Settings & Printing",
        items: [
          "\"Enable Dependencies by Default\" preference in Settings page",
          "Printable report includes Dependencies section when dependency mode is on",
        ],
      },
      {
        title: "Quality",
        items: [
          "425 automated tests across 32 test files",
          "38 dependency graph algorithm tests including property-based tests with fast-check",
          "9 integration tests covering full dependency lifecycle and round-trip scenarios",
        ],
      },
    ],
  },
  {
    version: "0.8.0",
    date: "2026-03-06",
    sections: [
      {
        title: "Heuristic Estimation",
        items: [
          "Heuristic toggle auto-calculates min/max from Most Likely using configurable percentages (default 50%/200%)",
          "New activity defaults reflect heuristic when enabled (e.g., min=0.5, ML=1, max=2 for 50%/200%)",
          "Manual overrides persist \u2014 heuristic only recalculates when Most Likely value actually changes",
          "Min/max fields remain clickable for direct override even when heuristic is enabled",
          "Per-scenario heuristic toggle with global default in Settings",
          "Schema version 6 with heuristic settings (min%, max%, enabled) per scenario",
        ],
      },
      {
        title: "Keyboard Navigation",
        items: [
          "Heuristic tab order: Name \u2192 ML \u2192 Confidence \u2192 Distribution \u2192 Status \u2192 Add Activity (skips min/max)",
          "Tab from min/max fields navigates logically to adjacent columns even in heuristic mode",
          "Add Activity button shows blue focus state when tabbed to (no longer appears disabled)",
        ],
      },
      {
        title: "Confidence Dropdown",
        items: [
          "Type-ahead filter: start typing to narrow the confidence level list (e.g., 'L' filters to Low)",
          "Arrow key navigation: use Up/Down to highlight options, Enter to select",
          "Highlighted option auto-scrolls into view in the dropdown list",
        ],
      },
      {
        title: "Quality",
        items: [
          "356 automated tests across 30 test files",
        ],
      },
    ],
  },
  {
    version: "0.7.1",
    date: "2026-02-04",
    sections: [
      {
        title: "User Interface",
        items: [
          "Removed breadcrumbs from project page to reduce whitespace",
          "Replaced lock/unlock emoji with cross-platform SVG padlock icons",
        ],
      },
      {
        title: "Charts & Visualization",
        items: [
          "Histogram excludes extreme outliers beyond P99 for a clearer distribution shape",
          "Chart copy-to-clipboard replaces file download (paste directly into Word, PowerPoint, Slack, etc.)",
          "Copy button shows stateful feedback: spinner while copying, green checkmark on success, red X on error",
          "Histogram reference line labels auto-offset when Mean and Percentile values are close together",
          "Reference line labels color-coded to match their lines (red for Mean, green for Percentile)",
        ],
      },
      {
        title: "Bug Fixes",
        items: [
          "Fixed print/PDF export rendering a blank page",
          "Print report columns now match the web form order and include the duration column",
        ],
      },
    ],
  },
  {
    version: "0.7.0",
    date: "2026-02-03",
    sections: [
      {
        title: "Scenario Management",
        items: [
          "Scenario lock/unlock feature to protect schedules from accidental edits",
          "Lock indicator banner and disabled inputs when scenario is locked",
          "Lock toggle accessible from scenario tabs (hover to reveal lock icon)",
          "Lock state persisted and included in export/import",
          "Schema version 5 with locked scenario support",
        ],
      },
      {
        title: "Code Quality",
        items: [
          "Refactored lock guard pattern into reusable helper function (8 instances consolidated)",
          "Added findScenario and isLocked helper utilities for cleaner store code",
          "Expanded test coverage: 343 automated tests across 29 test files",
          "Migration edge case tests for v4\u2192v5 schema upgrade",
        ],
      },
    ],
  },
  {
    version: "0.6.2",
    date: "2026-02-03",
    sections: [
      {
        title: "Bug Fixes",
        items: [
          "Fix confidence dropdown being clipped on bottom activity rows (now renders via portal)",
        ],
      },
    ],
  },
  {
    version: "0.6.1",
    date: "2026-02-03",
    sections: [
      {
        title: "User Interface",
        items: [
          "Remove distracting up/down spinner arrows from number input fields (min, ml, max, actual)",
        ],
      },
    ],
  },
  {
    version: "0.6.0",
    date: "2026-02-03",
    sections: [
      {
        title: "Storage Optimization",
        items: [
          "User preference to control simulation data storage (saves ~90% space when disabled)",
          "Storage usage display in Settings showing current localStorage consumption",
          "Export option to include/exclude simulation results (checkbox, unchecked by default)",
          "328 automated tests across 29 test files",
        ],
      },
    ],
  },
  {
    version: "0.5.0",
    date: "2026-02-03",
    sections: [
      {
        title: "User Experience",
        items: [
          "Dark mode support with system preference detection and manual toggle",
          "Toast notification system for user feedback (success, error, info)",
          "Keyboard shortcuts help modal (press ? to view)",
          "Print-optimized project report (browser print with dedicated layout)",
          "Copy RNG seed to clipboard button",
          "Reset preferences to defaults button in Settings",
        ],
      },
      {
        title: "Activity Management",
        items: [
          "Activity row duplication with one-click copy",
          "Batch operations: bulk set confidence level, distribution type, or delete selected activities",
          "Inline distribution sparkline charts (hover to preview distribution shape)",
          "Variance tracking: shows actual vs estimated difference when activities complete",
        ],
      },
      {
        title: "Analysis & Visualization",
        items: [
          "Sensitivity analysis panel ranking activities by impact on project uncertainty",
          "Bootstrap confidence intervals on percentiles (toggle 'Show 95% CI' in percentile table)",
          "CDF comparison chart overlay when comparing 2-3 scenarios",
          "Chart export as PNG (histogram and CDF charts)",
        ],
      },
      {
        title: "Data Management",
        items: [
          "Project archival: archive/unarchive projects with filter toggle on projects page",
          "Preferences included in export/import (optional, backward compatible)",
          "Schema version 4 with archived project support",
        ],
      },
      {
        title: "Technical",
        items: [
          "html2canvas integration for chart PNG export",
          "321 automated tests across 29 test files",
        ],
      },
    ],
  },
  {
    version: "0.4.0",
    date: "2026-02-03",
    sections: [
      {
        title: "Security Hardening",
        items: [
          "React Error Boundary for graceful error recovery",
          "Calendar iteration guards prevent infinite loops with pathological data",
          "Web Worker message validation (defense-in-depth)",
          "Simulation payload validation before processing",
          "Chart data NaN/Infinity guards",
          "Explicit source map disabling in production builds",
          "SECURITY.md with deployment recommendations and security headers",
        ],
      },
    ],
  },
  {
    version: "0.3.0",
    date: "2026-02-02",
    sections: [
      {
        title: "Dependency Upgrades",
        items: [
          "React 18.3 \u2192 19.2 (latest stable)",
          "Vite 6 \u2192 7 with @vitejs/plugin-react 5",
          "TypeScript 5.7 \u2192 5.9",
          "Zod 3 \u2192 4 (schema validation)",
          "Recharts 2 \u2192 3 (charting library)",
          "Vitest 2 \u2192 4, fast-check 3 \u2192 4 (testing infrastructure)",
          "ESLint 9.18 \u2192 9.39, eslint-plugin-react-hooks 5 \u2192 7",
          "Tailwind CSS 4.0 \u2192 4.1, React Router 7.1 \u2192 7.13",
          "All remaining dependencies updated to latest stable versions",
        ],
      },
      {
        title: "Security & Quality",
        items: [
          "Zero known vulnerabilities for JFrog scan compliance",
          "All 314 automated tests passing on upgraded toolchain",
        ],
      },
    ],
  },
  {
    version: "0.2.0",
    date: "2026-02-01",
    sections: [
      {
        title: "User Preferences",
        items: [
          "Configurable defaults for trial count, distribution type, confidence level, activity target, and project target",
          "Date format preference (MM/DD/YYYY, DD/MM/YYYY, YYYY-MM-DD) applied globally across all views",
          "Auto-run simulation toggle with 500ms debounce \u2014 simulation re-runs automatically when activities or settings change",
          "Preferences stored separately in localStorage, independent of project data",
        ],
      },
      {
        title: "Data Entry & Editing",
        items: [
          "Tab navigation flows between estimate fields (Min \u2192 ML \u2192 Max) across activity rows",
          "Inline editing for project names and scenario names (double-click to rename)",
          "Activity grid summary row showing totals for Min, ML, Max, and scheduled duration",
          "Bulk select and mark-complete for multiple activities at once",
          "Confidence level dropdown with RSM descriptions for each of the 10 levels",
        ],
      },
      {
        title: "Simulation & Analysis",
        items: [
          "Confidence band visualization on histogram (shaded region between activity and project percentiles)",
          "Export simulation results as CSV with metadata, summary statistics, and percentile table",
          "Scenario comparison table for 2\u20133 scenarios with side-by-side metrics and best-value highlighting",
        ],
      },
      {
        title: "Navigation & Polish",
        items: [
          "Breadcrumb navigation on the project page",
          "Project search/filter on the projects page",
          "Undo/redo support (Ctrl+Z / Ctrl+Shift+Z) with 50-entry stack for all project mutations",
          "Validation error summary panel above the activity grid",
          "US federal holiday presets (12 holidays) with year selector in the calendar editor",
        ],
      },
      {
        title: "Refactoring & Quality",
        items: [
          "Centralized download helper and distribution/status label formatters for DRY code",
          "Memoized schedule lookup map in the activity grid for render performance",
          "Consistent date formatting across all views via the useDateFormat hook",
          "314 automated tests across 29 test files (up from 280 in v0.1.0)",
        ],
      },
    ],
  },
  {
    version: "0.1.0",
    date: "2026-01-31",
    sections: [
      {
        title: "Core Engine",
        items: [
          "SPERT three-point estimation with 10-level Ratio Scale Modifier (RSM) confidence mapping",
          "T-Normal, LogNormal, Triangular, and Uniform distribution strategies with automatic recommendation engine",
          "Deterministic schedule engine with configurable activity-level probability target (default P50)",
          "Monte Carlo simulation engine (50,000 trials default) running in a Web Worker for non-blocking UI",
          "Parkinson's Law modeling: simulated activity durations are clamped to at least the deterministic (scheduled) duration",
          "Schedule buffer calculation: project-level Monte Carlo percentile minus deterministic total",
          "Holiday-aware Monday\u2013Friday calendar with working day arithmetic",
          "Seeded PRNG (ARC4 via seedrandom) for reproducible simulation results",
        ],
      },
      {
        title: "User Interface",
        items: [
          "Unified activity grid merging input fields with computed schedule (dates, durations, source badges)",
          "Scenario summary card with Start, Finish w/o Buffer, Duration, Finish w/Buffer, and Duration w/Buffer",
          "Dual probability targets: Activity Target (deterministic schedule) and Project Target (MC confidence / buffer)",
          "Histogram, CDF chart, and percentile table for simulation results",
          "Scenario tabs with add, clone (with option to drop completed activities), and delete",
          "Activity reorder via drag-and-drop with grip handles",
          "All dates displayed in MM/DD/YYYY format (stored internally as YYYY-MM-DD)",
          "Blue-highlighted date values in the summary card for quick scanning",
        ],
      },
      {
        title: "Data & Persistence",
        items: [
          "All data stored locally in browser localStorage \u2014 no server, no analytics, no telemetry",
          "Schema-versioned persistence with sequential migration system (v1 \u2192 v2 \u2192 v3)",
          "Zod runtime validation on every load for data integrity",
          "Project and scenario CRUD with global calendar overrides",
          "JSON export/import with schema migration and conflict resolution (skip, replace, import as copy)",
        ],
      },
      {
        title: "Architecture",
        items: [
          "Strict layered architecture: Domain \u2192 Core \u2192 Infrastructure \u2192 Application \u2192 UI",
          "Core scheduling math is framework-agnostic (zero React/DOM dependencies)",
          "TypeScript strict mode with zero type errors",
          "Production build under 42 KB gzipped (excluding charts library)",
        ],
      },
    ],
  },
];
