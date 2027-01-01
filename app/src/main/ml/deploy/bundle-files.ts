// The text files of a deployment bundle: how to run the model anywhere.
import { SERVER_IMAGE } from "../pins";

interface BundleInfo {
  name: string;
  version: MlModelVersion;
  quant: GgufQuant;
  system: string;
  temperature: number;
  contextLength: number;
  run: TrainRun | null;
}

const modelfile = ({ system, temperature, contextLength }: BundleInfo) =>
  [
    "# Build with: ollama create <name> -f Modelfile",
    "FROM ./model.gguf",
    `PARAMETER temperature ${temperature}`,
    `PARAMETER num_ctx ${contextLength}`,
    system.trim() ? `SYSTEM """${system.replace(/"""/g, '"')}"""` : "",
    "",
  ].filter((line, i, all) => line || i === all.length - 1).join("\n");

const dockerfile = ({ contextLength }: BundleInfo) => `# An OpenAI-compatible server for this model, on llama.cpp.
FROM ${SERVER_IMAGE}
COPY model.gguf /models/model.gguf
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD ["curl", "-fsS", "http://localhost:8080/health"]
CMD ["-m", "/models/model.gguf", "--host", "0.0.0.0", "--port", "8080", "-c", "${contextLength}", "--jinja"]
`;

const compose = ({ name }: BundleInfo) => `services:
  ${name}:
    build: .
    image: ${name}:latest
    ports:
      - "8080:8080"
    restart: unless-stopped
`;

const smokeTest = ({ name }: BundleInfo) => `#!/bin/sh
# Sends one question to the running server and prints the reply.
# Usage: ./smoke-test.sh [address], for example http://localhost:8080
set -e
ADDRESS="\${1:-http://localhost:8080}"
curl -fsS "$ADDRESS/health"
echo
curl -fsS "$ADDRESS/v1/chat/completions" \\
  -H "Content-Type: application/json" \\
  -d '{"model": "${name}", "messages": [{"role": "user", "content": "Hello"}], "max_tokens": 64}'
echo
`;

function percent(value: number): string {
  return Number.isFinite(value) ? `${Math.round(value * 100)}%` : "not measured";
}

function card(info: BundleInfo): string {
  const { name, version, quant, run } = info;
  const s = run?.settings;
  const e = version.evaluation;
  return [
    `# ${name}`,
    "",
    `Version ${version.version} of ${version.name}, fine-tuned in AnyLM from **${version.baseName}** (\`${version.base.replace(/^local:/, "")}\`).`,
    "",
    "## Training",
    "",
    `- Method: ${version.method}${s && version.method !== "full" && version.method !== "scratch" ? `, rank ${s.loraRank}, alpha ${s.loraAlpha}` : ""}`,
    `- Dataset: ${version.datasetName}`,
    s ? `- Steps: ${run!.step}, batch size ${s.batchSize}, learning rate ${s.learningRate}, ${s.schedule} schedule` : "",
    run?.bestValLoss != null ? `- Best validation loss: ${run.bestValLoss.toFixed(3)}` : "",
    `- Trained with: ${run?.device || version.backend}`,
    "",
    e ? "## Test results\n" : "",
    e ? `| | Base model | This model |\n|---|---|---|\n| Loss on ${e.split} | ${Number.isFinite(e.base.loss) ? e.base.loss.toFixed(3) : "not measured"} | ${e.tuned.loss.toFixed(3)} |\n| Word overlap with the reference | ${percent(e.base.overlap)} | ${percent(e.tuned.overlap)} |\n` : "",
    "## Files",
    "",
    `- \`model.gguf\`: the model, ${quant}.`,
    "- `Modelfile`: for Ollama.",
    "- `Dockerfile` and `docker-compose.yml`: an OpenAI-compatible server on llama.cpp.",
    "- `smoke-test.sh`: checks that a running server answers.",
    "",
    "## Run it",
    "",
    "With Ollama:",
    "",
    "```sh",
    `ollama create ${name} -f Modelfile`,
    `ollama run ${name}`,
    "```",
    "",
    "With Docker, as an OpenAI-compatible API on port 8080:",
    "",
    "```sh",
    "docker compose up --build -d",
    "./smoke-test.sh http://localhost:8080",
    "```",
    "",
    "Any OpenAI client works with `base_url` set to `http://localhost:8080/v1`.",
    "",
    "## License",
    "",
    `This model is derived from ${version.baseName}, whose license applies: check it before you share or sell this model.`,
    "",
  ].filter((line, i, all) => line !== "" || all[i - 1] !== "").join("\n");
}

export { modelfile, dockerfile, compose, smokeTest, card };
export type { BundleInfo };
