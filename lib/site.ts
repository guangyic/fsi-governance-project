export const SITE_NAME = "FSI AI Governance Crosswalk";
export const SITE_TAGLINE = "AI governance frameworks for Singapore financial services, mapped to one control library.";

export const GUIDE_PATH = "/guide/";
export const ABOUT_PATH = "/about/";

/** The explorer tools, in the order they appear in the navigation. The matrix comes first. */
export const TOOL_NAV_ITEMS = [
  { href: "/matrix/", label: "Matrix" },
  { href: "/frameworks/", label: "Frameworks" },
  { href: "/gap/", label: "Gap analysis" },
  { href: "/controls/", label: "Controls" },
  { href: "/risks/", label: "Risks" },
] as const;

/** Help and reference pages, kept apart from the tools in the navigation. */
export const REFERENCE_NAV_ITEMS = [
  { href: GUIDE_PATH, label: "How to use" },
  { href: "/methodology/", label: "Methodology" },
  { href: "/downloads/", label: "Downloads" },
  { href: ABOUT_PATH, label: "About" },
] as const;

export const NAV_ITEMS = [...TOOL_NAV_ITEMS, ...REFERENCE_NAV_ITEMS] as const;

export const LENS_PARAM = "lens";
export const LENS_VALUE = "fsi";

/** Link to the source repository. Can be overridden at build time with NEXT_PUBLIC_REPO_URL. */
export const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL || "https://github.com/guangyic/fsi-governance-project";

/** Where to report an error in the data or the site. */
export const ISSUES_URL = `${REPO_URL}/issues`;

/** The author and maintainer of the project, shown in the footer, page metadata, and attribution text. */
export const AUTHOR_NAME = "Guang Yi Chua";
export const AUTHOR_URL = "https://github.com/guangyic";
export const AUTHOR_LINKEDIN_URL = "https://www.linkedin.com/in/guangyic";
