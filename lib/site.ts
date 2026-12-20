export const SITE_NAME = "AI Governance Crosswalk for Financial Institutions";
/** The name beside the logo in the header, short enough to fit on one row at 320px. */
export const SITE_SHORT_NAME = "AI Governance Crosswalk";
export const SITE_TAGLINE = "AI governance frameworks for financial institutions in Singapore, mapped to one control library.";

export const GUIDE_PATH = "/guide/";
export const ABOUT_PATH = "/about/";

export interface NavItem {
  href: string;
  label: string;
  /** Path prefixes on which this item is the current section. */
  activeOn: readonly string[];
}

/** The five items of the primary navigation, in order. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/matrix/", label: "Compare", activeOn: ["/matrix/", "/gap/"] },
  { href: "/frameworks/", label: "Frameworks", activeOn: ["/frameworks/"] },
  { href: "/controls/", label: "Controls", activeOn: ["/controls/", "/risks/"] },
  { href: GUIDE_PATH, label: "Guide", activeOn: [GUIDE_PATH] },
  { href: ABOUT_PATH, label: "About", activeOn: [ABOUT_PATH] },
];

/**
 * The navigation item that is current for a path, or undefined (the home page, Methodology, and Data
 * belong to no item). Accepts paths with or without the trailing slash.
 */
export function activeNavItem(pathname: string): NavItem | undefined {
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  return NAV_ITEMS.find((item) => item.activeOn.some((prefix) => path.startsWith(prefix)));
}

/** A tab of a section tab strip (see SectionTabs in components/ui.tsx). */
export interface SectionTab {
  href: string;
  label: string;
}

/** The two pages under Compare. */
export const COMPARE_TABS: readonly SectionTab[] = [
  { href: "/matrix/", label: "All frameworks" },
  { href: "/gap/", label: "One against another" },
];

/** The two pages under Controls. */
export const CONTROLS_TABS: readonly SectionTab[] = [
  { href: "/controls/", label: "By domain" },
  { href: "/risks/", label: "By AI risk" },
];

/** Footer link groups. The Data group adds the repository and issue links. */
export const FOOTER_EXPLORE = [
  { href: "/matrix/", label: "Compare" },
  { href: "/frameworks/", label: "Frameworks" },
  { href: "/controls/", label: "Controls" },
] as const;

export const FOOTER_LEARN = [
  { href: GUIDE_PATH, label: "Guide" },
  { href: "/methodology/", label: "Methodology" },
  { href: "/methodology/#limitations", label: "Known limitations" },
  { href: ABOUT_PATH, label: "About" },
] as const;

export const LENS_PARAM = "lens";
export const LENS_VALUE = "fsi";
/** The visible name of the lens control. The parameter value stays "fsi". */
export const LENS_LABEL = "Singapore core 5";

/** The footer disclaimer. Owner decision 3: the accurate AI wording. */
export const DISCLAIMER =
  "AI agents drafted, reviewed, and adjudicated these mappings, and no human has yet checked each one. No regulator or standards body endorses them. Check the source documents before you rely on anything here.";

/** Link to the source repository. Can be overridden at build time with NEXT_PUBLIC_REPO_URL. */
export const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL || "https://github.com/guangyic/sg-fi-ai-governance-crosswalk";

/** Where to report an error in the data or the site. */
export const ISSUES_URL = `${REPO_URL}/issues`;

/** The author and maintainer of the project, shown in the footer, page metadata, and attribution text. */
export const AUTHOR_NAME = "Guang Yi Chua";
export const AUTHOR_URL = "https://github.com/guangyic";
export const AUTHOR_LINKEDIN_URL = "https://www.linkedin.com/in/guangyic";
