While AnyLM is open, other programs on your computer can use your models at this address:

```text
http://127.0.0.1:3227/v1
```

It follows the OpenAI format for listing models and for chat, so many existing tools can use it.

## Get a key

1. Sign in to AnyLM. Keys belong to an account.
2. Open **Settings > Organization** and press **New key**.
3. Copy the key, which starts with `anylm_`. It is shown only once.

The key works while you are signed in with that account. Keep it out of your code:

```bash
export ANYLM_API_KEY="anylm_your_key"
```

In PowerShell on Windows, write `$env:ANYLM_API_KEY = "anylm_your_key"` instead.

## curl

List your models:

```bash
curl http://127.0.0.1:3227/v1/models \
  -H "Authorization: Bearer $ANYLM_API_KEY"
```

Ask one of them something:

```bash
curl http://127.0.0.1:3227/v1/chat/completions \
  -H "Authorization: Bearer $ANYLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "qwen2.5-coder:7b",
    "messages": [{ "role": "user", "content": "Write a regex for a UK postcode." }]
  }'
```

## Python

Run `pip install openai`, then:

```python
import os
from openai import OpenAI

client = OpenAI(
    base_url="http://127.0.0.1:3227/v1",
    api_key=os.environ["ANYLM_API_KEY"],
)

reply = client.chat.completions.create(
    model="qwen2.5-coder:7b",
    messages=[{"role": "user", "content": "Explain git rebase in two sentences."}],
)
print(reply.choices[0].message.content)
```

## JavaScript, word by word

Run `npm install openai`, then save this as `ask.mjs` and run `node ask.mjs`:

```js
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "http://127.0.0.1:3227/v1",
  apiKey: process.env.ANYLM_API_KEY,
});

const stream = await client.chat.completions.create({
  model: "qwen2.5-coder:7b",
  messages: [{ role: "user", content: "Write a haiku about tests." }],
  stream: true,
});

for await (const part of stream) {
  process.stdout.write(part.choices[0]?.delta?.content ?? "");
}
```

## Example: a commit message from your changes

This sends your staged changes to a model and prints a suggested message. Save it as `commit-message.py`:

```python
import os
import subprocess
from openai import OpenAI

diff = subprocess.run(
    ["git", "diff", "--staged"], capture_output=True, text=True, check=True
).stdout
if not diff:
    raise SystemExit("Nothing is staged.")

client = OpenAI(base_url="http://127.0.0.1:3227/v1", api_key=os.environ["ANYLM_API_KEY"])
reply = client.chat.completions.create(
    model="qwen2.5-coder:7b",
    messages=[
        {"role": "system", "content": "Write one commit message under 72 characters, such as 'fix: round totals'. Reply with the message only."},
        {"role": "user", "content": diff[:12000]},
    ],
)
print(reply.choices[0].message.content.strip())
```

## What it does not support

- Only `GET /v1/models` and `POST /v1/chat/completions` exist. There is no embeddings address.
- Only `model`, `messages` and `stream` are used. Settings such as `temperature`, and tool calls, are ignored.
- Requests larger than 4 MB are refused.

| Status | What it means |
| --- | --- |
| `400` | `model` or `messages` is missing |
| `401` | The key is wrong, or belongs to another account |
| `403` | A limit or rule of your organization blocked the request |

If you need none of this, programs can also call [Ollama's own API](https://docs.ollama.com/api) directly, without a key.
