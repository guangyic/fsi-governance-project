import type { Metadata } from "next";
import SiteSearch from "@/components/SiteSearch";
import { getCrosswalk } from "@/lib/data";
import { sitePoolSource } from "@/lib/site-search";

export const metadata: Metadata = {
  title: "Search",
  description: "Search the controls, the requirements of every framework, the frameworks, and the AI risks in one place.",
};

export default function SearchPage() {
  return <SiteSearch source={sitePoolSource(getCrosswalk())} />;
}
