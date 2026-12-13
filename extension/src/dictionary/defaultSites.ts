/**
 * Default Built-in Site Dictionary Mappings.
 *
 * Maps recognized domains to deterministic 3-4 letter place codes per SPEC.md.
 * Brand overrides defined in SPEC.md (e.g. google -> gogl) are preserved.
 * Other domains follow conservative consonant reduction.
 */

export const DEFAULT_SITE_MAPPINGS: Record<string, string> = {
  // Brand Overrides from SPEC.md
  "google.com": "gogl",
  "drive.google.com": "gogl",
  "docs.google.com": "gogl",
  "mail.google.com": "gogl",

  // Developer Platforms
  "github.com": "gthb",
  "gitlab.com": "gtlb",
  "bitbucket.org": "btbk",
  "stackoverflow.com": "stck",
  "npmjs.com": "npmj",

  // Productivity & Cloud Suites
  "microsoft.com": "msft",
  "office.com": "offc",
  "live.com": "msft",
  "dropbox.com": "drpb",
  "slack.com": "slck",
  "notion.so": "ntin",
  "atlassian.net": "atls",
  "jira.atlassian.com": "jira",
  "trello.com": "trl",

  // Financial & Banking Institutions
  "chase.com": "chse",
  "bankofamerica.com": "bofa",
  "wellsfargo.com": "wfrg",
  "fidelity.com": "fdlt",
  "vanguard.com": "vngd",
  "schwab.com": "scwb",
  "paypal.com": "pypl",
  "stripe.com": "strp",

  // Government, Education & Public Resources
  "irs.gov": "irsg",
  "wikipedia.org": "wkpd",
  "nih.gov": "nihg",

  // Commerce & Retail
  "amazon.com": "amzn",
  "apple.com": "appl",

  // AI & Analytics Platforms
  "chatgpt.com": "cgpt",
  "openai.com": "opai",
  "claude.ai": "clde"
};
