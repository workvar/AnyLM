Each of these is under **Dev tools** in the side bar.

## Jump from an error to the line

Open **Stack trace**, paste the whole error and press **Read it**. Lines from your project become links.

```text
TypeError: Cannot read properties of undefined (reading 'price')
    at orderTotal (/work/shop/src/orders/total.ts:18:27)
    at createOrder (/work/shop/src/orders/create.ts:41:19)
```

**Ask AI to fix it** starts a chat with the error in it. This reads JavaScript, Python, Java, C#, Go, Rust and Ruby.

## See which lines your tests miss

Run your tests so that they write a coverage report, then open **Test coverage**. It lists your files with the least covered first, and marks each line in the editor.

For Vitest, which first needs `npm install -D @vitest/coverage-v8`:

```bash
npx vitest run --coverage
```

For Jest:

```bash
npx jest --coverage
```

For Python, which first needs `pip install pytest-cov`:

```bash
pytest --cov=app --cov-report=xml
```

AnyLM reads the newest of `coverage/lcov.info`, `lcov.info`, `coverage/coverage-final.json`, `coverage.xml` and `coverage/coverage.xml`.

Then ask for the tests you are missing:

```prompt
src/orders/refund.ts has no test for a partial refund. Add one in the style of the tests beside it, and run it.
```

## See how the code fits together

**Architecture** draws your folders and what they import, for JavaScript, TypeScript and Python. Raise **Detail** to go deeper, and click a box to see its files.

![An architecture diagram of a project's folders](/screenshots/architecture.webp)

**Copy as Mermaid** gives you text that GitHub draws as a diagram. Put it in a Markdown file between a line with three backticks and `mermaid`, and a line with three backticks.

## Fix a project that will not start

**Setup check** compares your computer with what the project needs. It finds:

- programs that are not installed, such as Docker or Go
- a Node.js or Python version that does not fit
- packages that were never installed
- keys that are in `.env.example` but not in `.env`

It shows the names of missing keys, never their values.

## Use docs for your exact versions

Models often remember an older version of a library. Open **Library docs** and press **Store** beside a package. AnyLM saves the docs that came with the version you installed, and chats in the project can search them, even offline.

```prompt
Check the stored docs for zod, then rewrite src/orders/schema.ts for the version we have installed.
```

Some packages come with little or no documentation, so there may be nothing to store.
