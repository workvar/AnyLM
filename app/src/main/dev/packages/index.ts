// Finds outdated and vulnerable packages. Names and versions are sent to the
// npm and PyPI registries, only when the user starts a scan.
import * as semver from "semver";
import type { DevContext, DevHandlers } from "../types";
import { installedNode, type InstalledPackage } from "./node";
import { latestNpm, npmAdvisories } from "./npm-registry";
import { pool } from "./pool";
import { checkPypi } from "./pypi";
import { installedPython } from "./python";

const AT_ONCE = 8;

function outdatedBy(installed: string, latest: string): PackageReport["outdated"] {
  const from = semver.coerce(installed);
  const to = semver.coerce(latest);
  if (!from || !to || !semver.lt(from, to)) return null;
  const change = semver.diff(from, to);
  return change === "major" || change === "minor" ? change : "patch";
}

function reasonFor(error: unknown): string {
  const message = (error as Error).message;
  return /fetch failed|timeout|aborted/i.test(message) ? "no connection" : message;
}

async function scanNode(root: string, tick: () => void): Promise<PackageScan> {
  const installed = installedNode(root);
  const problems: string[] = [];
  let advisories = new Map<string, PackageReport["advisories"]>();
  if (installed.length) {
    try {
      advisories = await npmAdvisories(installed);
    } catch (e) {
      problems.push(`npm security advisories could not be checked (${reasonFor(e)}).`);
    }
  }
  const unknown: string[] = [];
  const packages = await pool(installed, AT_ONCE, async (p: InstalledPackage): Promise<PackageReport> => {
    let latest = "";
    if (p.direct) {
      latest = await latestNpm(p.name).catch(() => {
        unknown.push(p.name);
        return "";
      });
      tick();
    }
    return {
      ecosystem: "npm",
      name: p.name,
      installed: p.version,
      latest,
      direct: p.direct,
      outdated: outdatedBy(p.version, latest),
      advisories: advisories.get(`${p.name}@${p.version}`) || [],
    };
  });
  if (unknown.length) problems.push(`No newer-version information for: ${unknown.join(", ")}.`);
  return { checked: installed.length, packages, problems };
}

async function scanPython(root: string, tick: () => void): Promise<PackageScan> {
  const installed = installedPython(root);
  const unknown: string[] = [];
  const packages = await pool(installed, AT_ONCE, async (p): Promise<PackageReport> => {
    const found = await checkPypi(p.name, p.version, p.direct).catch(() => {
      unknown.push(p.name);
      return { latest: "", advisories: [] };
    });
    tick();
    return {
      ecosystem: "pypi",
      name: p.name,
      installed: p.version,
      direct: p.direct,
      outdated: outdatedBy(p.version, found.latest),
      ...found,
    };
  });
  const problems = unknown.length ? [`PyPI could not check: ${unknown.join(", ")}.`] : [];
  return { checked: installed.length, packages, problems };
}

async function scan({ root, progress }: DevContext): Promise<PackageScan> {
  let done = 0;
  const tick = () => progress("packages", "Checking packages", ++done);
  const parts = await Promise.all([scanNode(root, tick), scanPython(root, tick)]);
  return {
    checked: parts.reduce((sum, part) => sum + part.checked, 0),
    packages: parts.flatMap((part) => part.packages).filter((p) => p.outdated || p.advisories.length),
    problems: parts.flatMap((part) => part.problems),
  };
}

const handlers: DevHandlers = { "packages.scan": scan };

export { handlers };
