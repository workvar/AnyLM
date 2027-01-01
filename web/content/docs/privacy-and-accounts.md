## What stays on your computer

Your code, chats, project files and search index are stored on your computer. Models run there too, through Ollama. You can chat, edit and use the Dev tools without an account.

## What uses the network

| When | What is sent |
| --- | --- |
| You download a model | A request to the Ollama library |
| A model searches the web or opens a page | The search words or the address |
| You press **Scan** in Packages | Package names and versions, to npm and PyPI |
| AnyLM looks for an update | A request to GitHub |
| You send an API request or connect to a database elsewhere | What you entered, to that server |
| You connect Google Calendar or Outlook | The requests those skills make |
| You use the app and have not declined usage analytics | Which features you use, and what you allow under **Settings > Privacy** |
| You sign in | Your account, usage counts and organization data |

AnyLM asks about usage analytics, and sends the default set until you answer. That set includes chat and project titles and model names, but not your messages, code or files. Press **Decline**, or turn it off under **Settings > Privacy**, to send nothing.

To stop web access, turn off the web tools under **Settings > Tools**, or leave tools off in a chat. Commands a model runs can also use the network, which is one reason AnyLM asks before running them.

## What an account adds

- keys for the [local API](/docs/local-api)
- organizations, with shared rules and usage limits
- the Google Calendar and Outlook skills

Sign in with an email address, Google or GitHub.

## Organizations

An organization's managers can limit which models people use and how much, and block or hide certain text in prompts. An organization can also turn on logging. While it is on, prompts and replies, up to 8,000 characters of each, are stored in the organization's log online, from chats and from the local API.

> These limits rely on people using AnyLM. Someone who controls their own computer can still run Ollama directly.
