import type { Template } from "./types";

const website: Template = {
  id: "website",
  name: "Simple website",
  description: "HTML, CSS and JavaScript with nothing to install",
  files: {
    "index.html": `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>{{name}}</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <main>
      <h1>{{name}}</h1>
      <p id="time"></p>
    </main>
    <script type="module" src="main.js"></script>
  </body>
</html>
`,
    "main.js": `const time = document.querySelector("#time");
time.textContent = \`Opened at \${new Date().toLocaleTimeString()}\`;
`,
    "styles.css": `body {
  margin: 0;
  font-family: system-ui, sans-serif;
}

main {
  max-width: 40rem;
  margin: 4rem auto;
  padding: 0 1rem;
}
`,
  },
};

export { website };
