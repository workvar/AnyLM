import type { Template } from "./types";

const nodeApi: Template = {
  id: "node-api",
  name: "Node API",
  description: "Express with TypeScript",
  files: {
    "package.json": `{
  "name": "{{name}}",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=22.12" },
  "scripts": {
    "dev": "tsx watch --env-file=.env src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "test": "vitest run"
  },
  "dependencies": {
    "express": "^5.3.0"
  },
  "devDependencies": {
    "@types/express": "^5.0.6",
    "@types/node": "^26.6.12",
    "tsx": "^4.23.18",
    "typescript": "^7.1.2",
    "vitest": "^5.1.2"
  }
}
`,
    "tsconfig.json": `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "types": ["node"],
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "skipLibCheck": true
  },
  "include": ["src"],
  "exclude": ["src/**/*.test.ts"]
}
`,
    "src/server.ts": `import { createApp } from "./app.js";

const port = Number(process.env.PORT) || 3000;

createApp().listen(port, () => {
  console.log(\`Listening on http://localhost:\${port}\`);
});
`,
    "src/app.ts": `import express from "express";
import { greet } from "./greet.js";

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/hello/:name", (req, res) => {
    res.json({ message: greet(req.params.name) });
  });

  return app;
}
`,
    "src/greet.ts": `export function greet(name: string): string {
  return \`Hello, \${name}!\`;
}
`,
    "src/greet.test.ts": `import { expect, test } from "vitest";
import { greet } from "./greet.js";

test("greets by name", () => {
  expect(greet("Ada")).toBe("Hello, Ada!");
});
`,
    ".env.example": "PORT=3000\n",
    ".env": "PORT=3000\n",
    ".gitignore": "node_modules/\ndist/\ncoverage/\n.env\n",
  },
};

export { nodeApi };
