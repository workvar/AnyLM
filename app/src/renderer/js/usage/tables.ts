// Tables under the charts: each model, each feature, and the latest calls.
import { node } from "../dom.js";
import { badge, table } from "../dev/ui.js";
import { compact, duration, speed } from "./format.js";
import { fullTime } from "./svg.js";

function card(title: string, body: UiElement): UiElement {
  const c = node("section", "us-card");
  const head = node("header", "us-card-head");
  head.append(node("h3", "", title));
  c.append(head, body);
  return c;
}

export function modelTable(r: UsageReport): UiElement {
  return card("By model", table(
    ["Model", "Calls", "Prompt tokens", "Generated", "Speed", "First token (median / 95%)", "Load time", "Errors", "Last used"],
    r.models.map((m) => [
      m.model, compact(m.calls), compact(m.promptTokens), compact(m.completionTokens), speed(m.tokensPerSecond),
      m.firstTokenP50 != null ? `${duration(m.firstTokenP50)} / ${duration(m.firstTokenP95)}` : "",
      duration(m.loadMs), String(m.errors), fullTime(m.lastAt),
    ])
  ));
}

export function sourceTable(r: UsageReport): UiElement {
  const total = r.sources.reduce((n, s) => n + s.tokens, 0) || 1;
  return card("By feature", table(["Feature", "Calls", "Tokens", "Share"], r.sources.map((s) => {
    const share = node("span", "us-share");
    const bar = node("i");
    bar.style.width = `${Math.max(2, (s.tokens / total) * 100)}%`;
    share.append(bar, node("span", "", `${Math.round((s.tokens / total) * 100)}%`));
    return [s.source, compact(s.calls), compact(s.tokens), share];
  })));
}

export function recentTable(r: UsageReport): UiElement {
  return card("Latest calls", table(["When", "Model", "Feature", "Type", "Tokens in / out", "Took", "First token", "Speed", "Result"], r.recent.map((c) => [
    fullTime(c.at), c.model, c.source, c.kind, `${compact(c.promptTokens)} / ${compact(c.completionTokens)}`,
    duration(c.durationMs), duration(c.firstTokenMs), speed(c.tokensPerSecond),
    c.ok ? (c.stopped ? badge("Stopped", "plain") : badge("OK", "ok")) : (() => { const b = badge("Failed", "fail"); b.title = c.error || ""; return b; })(),
  ])));
}
