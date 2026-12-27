// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// v0.94.2 — falsification spec: the words the December 2026 legal edition changed in the app, the Connect AI window's
// Terms sentence and the last sentence of the banner shown when signing out could not end a Connect AI session. Each
// straw is run ALONE against the component tests; the named test must fail.
//
//   node scripts/falsify.mjs scripts/falsify-spec-legal-words.mjs
const p = (rel) => new URL(`../${rel}`, import.meta.url).pathname;
const MODAL = p("src/ui/components/ConnectAI/ConnectAiConsentModal.tsx");
const WORDS = p("src/ui/components/ConnectAI/consent-words.ts");
const CONSTANTS = p("src/app/ai-connectivity-constants.ts");
const BANNER = p("src/ui/components/AiTeardownBanner.tsx");
const TERMS = /says, just above the bottom row, that pressing Connect agrees to the Terms of Service/;
const SENTENCE = `      <p className="mt-4 text-sm text-gray-700 dark:text-gray-300">
        {CONSENT_WORDS.terms.beforeLink}{" "}
        <NewTab href={TOS_URL} className="whitespace-nowrap text-blue-600 underline dark:text-blue-400">
          {CONSENT_WORDS.terms.link}
        </NewTab>
        {CONSENT_WORDS.terms.afterLink}
      </p>

`;
const LAST = "\n          </button>\n        </div>\n      </div>\n    </>";

export const testFile = "src/ui/components/";
export const mutations = [
  { id: "LW1 no Terms sentence", file: MODAL, find: SENTENCE, replace: "", expectFailing: TERMS },
  {
    id: "LW2 the Terms sentence is below the bottom row",
    file: MODAL,
    find: SENTENCE,
    replace: "",
    also: { find: LAST, replace: LAST.replace("    </>", `${SENTENCE}    </>`) },
    expectFailing: TERMS,
  },
  { id: "LW3 the link opens the Privacy Policy", file: MODAL, find: "href={TOS_URL}", replace: 'href="https://spertsuite.com/PRIVACY.pdf"', expectFailing: TERMS },
  { id: "LW4 other words", file: WORDS, find: "By pressing Connect, you agree to the", replace: "By connecting, you agree to the", expectFailing: TERMS },
  {
    id: "LW5 the consent version stays 2",
    file: CONSTANTS,
    find: "export const AI_CONSENT_VERSION = 3;",
    replace: "export const AI_CONSENT_VERSION = 2;",
    expectFailing: /is version 3: a consent stored under an earlier version's words is asked again/,
  },
  {
    id: "LW6 the banner says 7 days again",
    file: BANNER,
    find: "ends on its own:\n          seven days after it was last used, and 30 days after you connected at\n          the latest.",
    replace: "ends on its own\n          within 7 days.",
    expectFailing: /warns the user, in plain words, and uses accurate guidance only/,
  },
];
