// Release helper: version, notes, commit and tag, build.
import { node } from "../dom.js";
import { call } from "./call.js";
import type { Panel } from "./panel.js";
import { button, createNotice, input, row, select, textarea } from "./ui.js";

async function render(body: UiElement): Promise<void> {
  const notice = createNotice();
  const plan = await call("release.plan", {});
  if (plan.problem) body.appendChild(node("p", "dev-notice failed", plan.problem));
  if (plan.version) {
    const since = plan.lastTag ? `since ${plan.lastTag}` : "in total, with no earlier tag";
    body.appendChild(
      node("p", "", `Version ${plan.version} in ${plan.versionFile}. ${plan.commits} ${plan.commits === 1 ? "commit" : "commits"} ${since}.`)
    );
  }
  const version = input("Version", plan.next.minor);
  const bumps = (["patch", "minor", "major"] as ReleaseBump[]).map((bump) =>
    button(`${bump} ${plan.next[bump]}`, null, () => {
      version.value = plan.next[bump];
    })
  );
  const notes = textarea("What changed", plan.notes, 12, "Release notes");
  const write = button(
    "Write version and changelog",
    notice,
    async () => {
      const files = await call("release.apply", { version: version.value.trim(), notes: notes.value });
      write.classList.add("hidden"); // a second press would add the entry twice
      notice.say(`Changed ${files.join(", ")}. Check them, then commit and tag.`);
    },
    "primary small"
  );
  const tag = button("Commit and tag", notice, async () => {
    const name = await call("release.tag", { version: version.value.trim() });
    notice.say(`Committed and tagged ${name} on this computer. Push it when you are ready.`);
  });
  body.append(
    node("h3", "", "Version"), row(version, ...bumps),
    node("h3", "", "Release notes"),
    node("p", "dev-muted", "Drafted from your commit messages. Edit them before writing."),
    notes, row(write, tag), notice.root
  );
  if (plan.scripts.length) {
    const script = select("Script", plan.scripts.map((s) => [s, s]));
    const output = node("pre", "dev-pre");
    const build = button("Run build", notice, async () => {
      output.textContent = "Running…";
      try {
        output.textContent = await call("release.build", { script: script.value });
      } catch (e) {
        output.textContent = "";
        throw e;
      }
    });
    body.append(node("h3", "", "Build"), row(script, build), output);
  }
}

export const releasePanel: Panel = {
  id: "release",
  title: "Release",
  keep: true,
  help: "Raise the version, write the changelog, commit, tag and build. Nothing is pushed or published.",
  render,
};
