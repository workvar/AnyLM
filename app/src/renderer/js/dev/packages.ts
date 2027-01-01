// Outdated and vulnerable packages.
import { node } from "../dom.js";
import { draftChat } from "./ask-ai.js";
import { call, onProgress } from "./call.js";
import type { Panel } from "./panel.js";
import { badge, button, createNotice, empty, row, table } from "./ui.js";

const SEVERE = new Set(["high", "critical"]);

function advisoryCell(advisory: PackageReport["advisories"][number]): UiElement {
  const cell = node("div");
  if (advisory.severity) cell.append(badge(advisory.severity, SEVERE.has(advisory.severity) ? "fail" : "warn"), " ");
  if (/^https:\/\//.test(advisory.url)) {
    const a = node("a", "", advisory.title);
    a.href = advisory.url;
    a.setAttribute("target", "_blank");
    cell.appendChild(a);
  } else cell.append(advisory.title);
  return cell;
}

function updatePrompt(scan: PackageScan): string {
  const lines = scan.packages
    .filter((p) => p.advisories.length || p.direct)
    .map((p) => {
      const why = p.advisories.length ? `${p.advisories.length} known vulnerabilities` : `${p.outdated} update`;
      const fixed = [...new Set(p.advisories.map((a) => a.fixed).filter(Boolean))].join(", ");
      return `- ${p.name} ${p.installed}${p.latest ? `, latest ${p.latest}` : ""} (${why}${fixed ? `, fixed in ${fixed}` : ""})`;
    });
  return (
    "Update these packages. Do the vulnerable ones first, then patch and minor updates. " +
    `List major updates with what could break, and ask me before doing those. Run the tests after.\n\n${lines.join("\n")}`
  );
}

function paint(host: UiElement, scan: PackageScan): void {
  host.innerHTML = "";
  for (const problem of scan.problems) host.appendChild(node("p", "dev-notice failed", problem));
  if (!scan.checked) {
    host.appendChild(empty("No installed packages were found. Install them first, then scan."));
    return;
  }
  const vulnerable = scan.packages.filter((p) => p.advisories.length);
  const outdated = scan.packages.filter((p) => p.outdated);
  host.appendChild(
    node("p", "", `${scan.checked} packages checked: ${vulnerable.length} vulnerable, ${outdated.length} outdated.`)
  );
  if (!scan.packages.length) return;
  host.appendChild(row(button("Ask AI to update them", null, () => draftChat({ title: "Update packages", prompt: updatePrompt(scan) }))));
  if (vulnerable.length) {
    host.append(
      node("h3", "", "Vulnerable"),
      table(
        ["Package", "Installed", "Problem", "Fixed in"],
        vulnerable.flatMap((p) =>
          p.advisories.map((a) => [`${p.name}${p.direct ? "" : " (indirect)"}`, p.installed, advisoryCell(a), a.fixed || "Not known"])
        )
      )
    );
  }
  if (outdated.length) {
    const tone = { major: "warn", minor: "plain", patch: "plain" } as const;
    host.append(
      node("h3", "", "Outdated"),
      table(
        ["Package", "Installed", "Latest", "Change"],
        outdated.map((p) => [p.name, p.installed, p.latest, badge(p.outdated!, tone[p.outdated!])])
      )
    );
  }
}

export const packagesPanel: Panel = {
  id: "packages",
  title: "Packages",
  keep: true,
  help: "Scans installed npm and Python packages. Their names and versions are sent to npm and PyPI when you press Scan.",
  render(body) {
    const notice = createNotice();
    const result = node("div");
    const scan = button(
      "Scan",
      notice,
      async () => {
        const stop = onProgress("packages", (p) => notice.say(`${p.text}: ${p.done}`));
        notice.say("Checking packages…");
        try {
          paint(result, await call("packages.scan", {}));
          notice.clear();
        } finally {
          stop();
        }
      },
      "primary small"
    );
    body.append(row(scan), notice.root, result);
  },
};
