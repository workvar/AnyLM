// Copies the renderer's non-TypeScript assets into dist/renderer, next to the
// JS that tsc emits there. tsc only knows about .ts files, so index.html and
// styles.css have to be moved across separately.
const fs = require("fs");
const path = require("path");

const appDir = path.join(__dirname, "..");
const from = path.join(appDir, "src", "renderer");
const to = path.join(appDir, "dist", "renderer");

/** Recursively copy everything except TypeScript sources and editor cruft. */
function copyTree(srcDir, destDir) {
  let copied = 0;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const src = path.join(srcDir, entry.name);
    const dest = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copied += copyTree(src, dest);
    } else if (!entry.name.endsWith(".ts")) {
      fs.copyFileSync(src, dest);
      copied++;
    }
  }
  return copied;
}

/** The icon font comes from npm, so its files are copied at build time. */
function copyIconFont() {
  const pkg = path.join(appDir, "node_modules", "@vscode", "codicons");
  const dest = path.join(to, "assets", "codicons");
  fs.mkdirSync(dest, { recursive: true });
  for (const file of ["dist/codicon.css", "dist/codicon.ttf", "LICENSE", "LICENSE-CODE"]) {
    fs.copyFileSync(path.join(pkg, file), path.join(dest, path.basename(file)));
  }
}

/** The training scripts run in Python, so they are copied as they are. */
function copyPython() {
  const src = path.join(appDir, "src", "main", "ml", "python");
  const dest = path.join(appDir, "dist", "ml-python");
  fs.rmSync(dest, { recursive: true, force: true });
  const copy = (a, b) => {
    fs.mkdirSync(b, { recursive: true });
    for (const entry of fs.readdirSync(a, { withFileTypes: true })) {
      if (entry.name === "__pycache__") continue;
      if (entry.isDirectory()) copy(path.join(a, entry.name), path.join(b, entry.name));
      else fs.copyFileSync(path.join(a, entry.name), path.join(b, entry.name));
    }
  };
  copy(src, dest);
}

const n = copyTree(from, to);
copyPython();
copyIconFont();
console.log(`  copy-assets: copied ${n} renderer asset(s) to dist/renderer`);
