// Latest versions and security advisories from the npm registry.
import * as semver from "semver";
import type { InstalledPackage } from "./node";

const REGISTRY = "https://registry.npmjs.org";
const TIMEOUT_MS = 20_000;

interface Advisory {
  title: string;
  severity: string;
  url: string;
  vulnerable_versions: string;
}

async function latestNpm(name: string): Promise<string> {
  const url = `${REGISTRY}/${name.replace("/", "%2F")}/latest`;
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`npm replied ${res.status}`);
  return ((await res.json()) as any).version || "";
}

/** The first version after the vulnerable range, where the range says so. */
function fixedIn(range: string): string {
  const ends = [...range.matchAll(/<\s*(\d[\w.-]*)/g)].map((m) => m[1]).filter((v) => semver.valid(v));
  return ends.sort(semver.rcompare)[0] || "";
}

/** Advisories for every installed version, keyed "name@version". */
async function npmAdvisories(packages: InstalledPackage[]) {
  const versions: Record<string, string[]> = {};
  for (const { name, version } of packages) (versions[name] ||= []).push(version);
  const res = await fetch(`${REGISTRY}/-/npm/v1/security/advisories/bulk`, {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(versions),
  });
  if (!res.ok) throw new Error(`npm replied ${res.status}`);
  const data = (await res.json()) as Record<string, Advisory[]>;
  const found = new Map<string, PackageReport["advisories"]>();
  for (const { name, version } of packages) {
    const hits = (data[name] || []).filter((a) =>
      semver.satisfies(version, a.vulnerable_versions, { includePrerelease: true })
    );
    if (!hits.length) continue;
    found.set(
      `${name}@${version}`,
      hits.map((a) => ({
        title: a.title,
        severity: a.severity,
        url: a.url,
        fixed: /<=[^<]*$/.test(a.vulnerable_versions) ? "" : fixedIn(a.vulnerable_versions),
      }))
    );
  }
  return found;
}

export { latestNpm, npmAdvisories };
