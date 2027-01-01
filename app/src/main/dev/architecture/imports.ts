// Finds what a source file imports. Reads text only; nothing is run.
const JS = /\.(?:[cm]?[jt]sx?|vue|svelte)$/;
const PY = /\.pyi?$/;

function stripComments(code: string): string {
  // Strings are matched first so "http://..." is not taken for a comment.
  return code.replace(
    /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
    (_whole, text: string | undefined) => text ?? " "
  );
}

function jsImports(code: string): string[] {
  const found: string[] = [];
  const patterns = [
    /\b(?:import|export)\s[^"'`;]*?\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\b(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  const clean = stripComments(code);
  for (const pattern of patterns) for (const m of clean.matchAll(pattern)) found.push(m[1]);
  return found;
}

/** Python imports; relative ones keep their leading dots. */
function pyImports(code: string): string[] {
  const found: string[] = [];
  for (const m of code.matchAll(/^\s*from\s+(\.*[\w.]*)\s+import\s+(\([^)]*\)|[^\n#]+)/gm)) {
    const base = m[1];
    const names = m[2].replace(/[()]/g, "").split(",").map((n) => n.trim().split(/\s+/)[0]);
    // "from package import module" may name a module, so offer both readings.
    for (const name of names) {
      if (/^\w+$/.test(name)) found.push(base.endsWith(".") ? `${base}${name}` : `${base}.${name}`);
    }
  }
  for (const m of code.matchAll(/^\s*import\s+([^\n#]+)/gm)) {
    for (const name of m[1].split(",")) found.push(name.trim().split(/\s+/)[0]);
  }
  return found;
}

function isSource(file: string): boolean {
  return (JS.test(file) || PY.test(file)) && !/\.d\.[cm]?ts$/.test(file);
}

export { isSource, jsImports, pyImports, PY };
