export const SITE_NAME = "FSI AI Governance Crosswalk";
export const SITE_TAGLINE = "AI governance frameworks for Singapore financial services, mapped to one control library.";

export const NAV_ITEMS = [
  { href: "/matrix/", label: "Matrix" },
  { href: "/frameworks/", label: "Frameworks" },
  { href: "/gap/", label: "Gap analysis" },
  { href: "/controls/", label: "Controls" },
  { href: "/risks/", label: "Risks" },
  { href: "/downloads/", label: "Downloads" },
  { href: "/methodology/", label: "Methodology" },
] as const;

export const LENS_PARAM = "lens";
export const LENS_VALUE = "fsi";

/** Link to the source repository. Can be overridden at build time with NEXT_PUBLIC_REPO_URL. */
export const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL || "https://github.com/guangyic/fsi-governance-project";

/** The author and maintainer of the project, shown in the footer, page metadata, and attribution text. */
export const AUTHOR_NAME = "Guang Yi Chua";
export const AUTHOR_URL = "https://github.com/guangyic";
export const AUTHOR_LINKEDIN_URL = "https://www.linkedin.com/in/guangyic";
