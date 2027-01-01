// Test coverage per file.
import { node } from "../dom.js";
import { call } from "./call.js";
import type { Panel } from "./panel.js";
import { button, empty, link, row, shortDate, table } from "./ui.js";

function bar(share: number): UiElement {
  const track = node("div", "dev-bar");
  const fill = node("div", share >= 0.8 ? "ok" : share >= 0.5 ? "warn" : "fail");
  fill.style.width = `${Math.round(share * 100)}%`;
  track.appendChild(fill);
  return track;
}

export const coveragePanel: Panel = {
  id: "coverage",
  title: "Test coverage",
  help: "Shows which lines your tests run, from the last coverage report in the project. A file loses its marks once it changes.",
  async render(body, workspace) {
    const report = await call("coverage.report", {});
    body.appendChild(row(button("Reload", null, () => workspace.show("coverage"))));
    if (!report.source) {
      body.appendChild(
        empty(
          "No report found. Run your tests with coverage first, for example: npx vitest run --coverage " +
            "--coverage.reporter=lcov, bun test --coverage --coverage-reporter=lcov, or pytest --cov --cov-report=xml"
        )
      );
      return;
    }
    const covered = report.files.reduce((sum, f) => sum + f.covered, 0);
    const total = report.files.reduce((sum, f) => sum + f.total, 0);
    const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "No code");
    body.append(
      node("p", "", `${percent(covered, total)} of lines run, from ${report.source}, written ${shortDate(report.at!)}.`),
      table(
        ["File", "", "Lines run"],
        report.files.map((f) => [
          link(f.path, () => workspace.show("files", { path: f.path })),
          bar(f.total ? f.covered / f.total : 1),
          `${percent(f.covered, f.total)} (${f.covered} of ${f.total})`,
        ])
      )
    );
  },
};
