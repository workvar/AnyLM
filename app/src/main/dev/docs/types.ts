import type { InstalledPackage } from "../packages/node";

interface Library extends InstalledPackage {
  ecosystem: "npm" | "pypi";
  /** Same for every project on this version, so its docs are stored once. */
  key: string;
}

interface DocPart {
  section: string;
  text: string;
}

export type { Library, DocPart };
