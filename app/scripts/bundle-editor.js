// Bundles the code editor (CodeMirror) over the file tsc emitted for it,
// because the file:// renderer cannot load packages by name.
const { spawnSync } = require("child_process");
const path = require("path");

const appDir = path.join(__dirname, "..");
const entry = path.join(appDir, "src", "renderer", "js", "editor", "codemirror.ts");
const outdir = path.join(appDir, "dist", "renderer", "js", "editor");

const { status } = spawnSync(
  "bun",
  ["build", entry, "--outdir", outdir, "--target", "browser", "--format", "esm", "--minify"],
  { cwd: appDir, stdio: "inherit" }
);
if (status !== 0) {
  console.error("bundle-editor: bun build failed");
  process.exit(status || 1);
}
