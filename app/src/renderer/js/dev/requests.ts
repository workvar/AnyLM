// API request tester with saved requests.
import { node } from "../dom.js";
import { call, listItems, removeItem, saveItem } from "./call.js";
import type { Panel } from "./panel.js";
import { badge, button, createNotice, empty, input, link, row, select, textarea } from "./ui.js";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

function pretty(body: string): string {
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}

function paintResponse(host: UiElement, res: ApiResponse): void {
  const tone = res.status < 300 ? "ok" : res.status < 400 ? "plain" : "fail";
  const headers = node("details", "dev-details");
  headers.append(
    node("summary", "", `${res.headers.length} headers`),
    node("pre", "dev-pre", res.headers.map(([name, value]) => `${name}: ${value}`).join("\n"))
  );
  host.replaceChildren(
    row(badge(`${res.status} ${res.statusText}`.trim(), tone), node("span", "dev-muted", `${res.ms} ms, ${res.size} bytes`)),
    headers,
    node("pre", "dev-pre", pretty(res.body) || "(empty)")
  );
  if (res.truncated) host.appendChild(empty("Only the first 1 MB is shown."));
}

async function render(body: UiElement): Promise<void> {
  const notice = createNotice();
  const list = node("div", "dev-list");
  const name = input("Name");
  const method = select("Method", METHODS.map((m) => [m, m]));
  const url = input("http://localhost:3000/api", "", "Address");
  const headers = textarea("Authorization: Bearer {{API_KEY}}", "", 3, "Headers");
  const content = textarea('{ "name": "Ada" }', "", 5, "Body");
  const response = node("div");
  let id: string | undefined;

  const fill = (request?: DevItem<ApiRequest>) => {
    id = request?.id;
    name.value = request?.name || "";
    method.value = request?.method || "GET";
    url.value = request?.url || "";
    headers.value = request?.headers || "";
    content.value = request?.body || "";
    response.innerHTML = "";
    notice.clear();
  };
  const current = (): ApiRequest => ({
    name: name.value.trim() || `${method.value} ${url.value.trim()}`,
    method: method.value,
    url: url.value.trim(),
    headers: headers.value,
    body: content.value,
  });
  const load = async () => {
    const saved = await listItems("request");
    list.replaceChildren(
      ...saved.map((request) => {
        const item = link(request.name, () => {
          fill(request);
          void load();
        });
        item.classList.toggle("active", request.id === id);
        return item;
      })
    );
    if (!saved.length) list.appendChild(empty("Nothing saved yet."));
  };
  const send = button(
    "Send",
    notice,
    async () => paintResponse(response, await call("api.send", { request: current() })),
    "primary small"
  );
  const save = button("Save", notice, async () => {
    id = (await saveItem("request", current(), id)).id;
    notice.say("Saved.");
    await load();
  });
  const remove = button("Delete", notice, async () => {
    if (id) await removeItem("request", id);
    fill();
    await load();
  });
  const fresh = button("New", notice, async () => {
    fill();
    await load();
  });
  url.onkeydown = (e) => {
    if (e.key === "Enter") send.click();
  };

  const address = row(method, url, send);
  address.classList.add("dev-address");
  const side = node("div", "dev-side");
  side.append(row(node("h3", "", "Saved"), fresh), list);
  const main = node("div", "dev-main");
  main.append(
    name, address,
    node("h3", "", "Headers"), headers,
    node("h3", "", "Body"), content,
    row(save, remove), notice.root, response
  );
  const split = node("div", "dev-split");
  split.append(side, main);
  body.appendChild(split);
  await load();
}

export const requestsPanel: Panel = {
  id: "requests",
  title: "API requests",
  keep: true,
  help: "Send requests and save them. Write {{NAME}} to use a value from this project's .env file instead of saving a key here.",
  render,
};
