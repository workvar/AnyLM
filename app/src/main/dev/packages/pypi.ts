// Latest versions and known vulnerabilities from PyPI.
const TIMEOUT_MS = 20_000;

async function getJson(url: string): Promise<any> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`PyPI replied ${res.status}`);
  return res.json();
}

async function checkPypi(name: string, version: string, wantLatest: boolean) {
  const base = `https://pypi.org/pypi/${encodeURIComponent(name)}`;
  const [release, project] = await Promise.all([
    getJson(`${base}/${encodeURIComponent(version)}/json`),
    wantLatest ? getJson(`${base}/json`) : null,
  ]);
  const advisories: PackageReport["advisories"] = (release.vulnerabilities || [])
    .filter((v: any) => !v.withdrawn)
    .map((v: any) => ({
      title: v.summary || String(v.details || "").split("\n")[0].slice(0, 160) || v.id,
      severity: "",
      url: v.link || "",
      fixed: (v.fixed_in || []).join(" or "),
    }));
  return { latest: String(project?.info?.version || ""), advisories };
}

export { checkPypi };
