// Images become searchable text through a local vision model.
import * as governance from "../governance";
import { info } from "../model-info";
import * as ollama from "../ollama";

const PROMPT =
  "Describe this image so that someone who cannot see it can answer questions about it. " +
  "First copy out all readable text exactly. Then describe what it shows: for a screenshot, the " +
  "layout and controls; for a chart or table, the values; for a diagram, the parts and how they " +
  "connect. Reply with the text and description only.";

/** The project's own model if it can see, else any installed model that can. */
async function findVisionModel(preferred?: string): Promise<string | null> {
  const installed: string[] = await governance.filterModels(await ollama.listModels());
  const candidates = preferred ? [preferred, ...installed] : installed;
  for (const model of new Set(candidates)) {
    if ((await info(model)).capabilities.includes("vision")) return model;
  }
  return null;
}

async function describeImage(bytes: Buffer, preferred?: string): Promise<string> {
  const model = await findVisionModel(preferred);
  if (!model) {
    throw new Error(
      "reading images needs a local model that can see; install one from Settings, Models (for example gemma3)"
    );
  }
  const text = await ollama.generate(model, PROMPT, { images: [bytes.toString("base64")] });
  if (!text.trim()) throw new Error(`${model} returned no description for this image`);
  return text.trim();
}

export { describeImage };
