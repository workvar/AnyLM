This example starts with an empty folder and ends with a small API that has a new endpoint, a test and a tagged release. You need [the two models](/docs/getting-started#pull-two-models) and Node.js 22.12 or later.

## 1. Create the project

Press `Mod Shift N`, name the project `hello-api`, choose **Node API** under **Start from**, and press **Create**. AnyLM writes a small Express server in TypeScript, with a test.

Then install and start it in your own terminal, in the project's folder:

```bash
npm install
npm run dev
```

It answers at `http://localhost:3000`.

## 2. Send it a request

Open **API requests** under Dev tools. Enter this address and press **Send**:

```text
http://localhost:3000/hello/Ada
```

The reply is:

```json
{ "message": "Hello, Ada!" }
```

Give the request a name and press **Save**, so you can send it again later.

## 3. Ask for a change

Open the chat with `Mod L`, turn on tools with the wrench button below the message box, and ask for one clear thing:

```prompt
Add POST /greetings to src/app.ts. It takes JSON with a "name", and replies with status 201 and { "message": ... } from greet(). If the name is missing or empty, reply with status 400 and { "error": "name is required" }. Add tests for both cases.
```

AnyLM asks before it writes a file. **Allow** says yes once. **This session** stops asking for that tool until you quit.

## 4. Check what changed

Open **AI edits** under Dev tools. Each file the AI wrote is listed with your request. Press **Show changes** to read the difference, then **Keep** or **Undo**.

![The AI edits page, with a file's old and new lines](/screenshots/edits.webp)

Now run the tests:

```bash
npm test
```

If one fails, paste its output into **Stack trace**, press **Read it**, and jump to the line, or press **Ask AI to fix it**.

## 5. Try the new endpoint

Back in **API requests**, set the method to `POST`, the address to `http://localhost:3000/greetings`, and the body to:

```json
{ "name": "Grace" }
```

The status is `201`. Send an empty body, `{}`, and it is `400`.

## 6. Release it

The release page works from your git history, so commit your work first:

```bash
git init
git add .
git commit -m "feat: greet people by name"
```

Open **Release** under Dev tools. It suggests the next version and drafts notes from your commits. Press **Write version and changelog**, then **Commit and tag**. Nothing is pushed until you do it yourself:

```bash
git push --follow-tags
```

For that last step the project needs a remote, such as a GitHub repository.
