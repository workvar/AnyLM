import type { Template } from "./types";

const react: Template = {
  id: "react",
  name: "React app",
  description: "React with TypeScript and Vite",
  files: {
    "package.json": `{
  "name": "{{name}}",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run"
  },
  "dependencies": {
    "react": "^19.3.1",
    "react-dom": "^19.3.1"
  },
  "devDependencies": {
    "@types/react": "^19.3.4",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^6.4.0",
    "typescript": "^7.1.2",
    "vite": "^8.4.6",
    "vitest": "^5.1.2"
  }
}
`,
    "index.html": `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>{{name}}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`,
    "vite.config.ts": `import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [react()] });
`,
    "tsconfig.json": `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "types": ["vite/client"],
    "jsx": "react-jsx",
    "strict": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src"]
}
`,
    "src/main.tsx": `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
`,
    "src/App.tsx": `import { useState } from "react";
import { label } from "./label";

export function App() {
  const [count, setCount] = useState(0);
  return (
    <main>
      <h1>{{name}}</h1>
      <button onClick={() => setCount(count + 1)}>{label(count)}</button>
    </main>
  );
}
`,
    "src/label.ts": `export function label(count: number): string {
  return count === 1 ? "1 click" : \`\${count} clicks\`;
}
`,
    "src/label.test.ts": `import { expect, test } from "vitest";
import { label } from "./label";

test("uses the singular for one click", () => {
  expect(label(1)).toBe("1 click");
  expect(label(2)).toBe("2 clicks");
});
`,
    "src/styles.css": `body {
  margin: 0;
  font-family: system-ui, sans-serif;
}

main {
  max-width: 40rem;
  margin: 4rem auto;
  padding: 0 1rem;
}
`,
    ".gitignore": "node_modules/\ndist/\ncoverage/\n.env\n.env.local\n",
  },
};

export { react };
