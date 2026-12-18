// Build-time data access for server components. Reads the generated bundle from /dist.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Crosswalk } from "./types";

let cached: Crosswalk | undefined;

export function getCrosswalk(): Crosswalk {
  if (!cached) {
    const file = join(process.cwd(), "dist", "crosswalk.json");
    try {
      cached = JSON.parse(readFileSync(file, "utf8")) as Crosswalk;
    } catch {
      throw new Error(`Could not read ${file}. Run "npm run build:data" first.`);
    }
  }
  return cached;
}
