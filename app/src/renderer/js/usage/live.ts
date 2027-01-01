// What is loaded in Ollama right now, refreshed every 10 seconds.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import { pct } from "./format.js";
import { bytes } from "../ml/format.js";

export function liveStrip() {
  const root = node("div", "us-live");
  const paint = async () => {
    const live = await call("usage.live", {}).catch(() => null);
    if (!live) return;
    const dot = node("i", `us-dot-live ${live.ollama ? "on" : ""}`);
    const models = live.models.length
      ? live.models.map((m) => `${m.name} (${bytes(m.size)}${m.vram ? `, ${Math.round((m.vram / m.size) * 100)}% on GPU` : ""})`).join(", ")
      : "No model loaded";
    root.replaceChildren(
      dot,
      node("strong", "", live.ollama ? "Ollama is running" : "Ollama is not answering"),
      node("span", "", models),
      node("span", "us-live-load", `Processor ${pct(live.cpu)}, memory ${pct(live.memUsed)}`)
    );
  };
  void paint();
  const timer = setInterval(() => void paint(), 10_000);
  return { root, stop: () => clearInterval(timer) };
}
