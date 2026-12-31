Each of these is under **Dev tools** in the side bar.

## Let the AI test your app

Open **Browser**, enter your app's address, such as `http://localhost:3000`, and press **Open**. You see the page, its console messages and its failed requests.

Press **Ask AI to test the app** for a general check, or ask in the chat for something exact:

```prompt
Open http://localhost:3000 in the test browser. Add two items to the cart, change one to 3, and check that the total is right. Tell me what you clicked and any errors. Do not change any code.
```

Only pages on your own computer open here. Screenshots are saved in `.anylm/screenshots` in your project, which git ignores.

## Send API requests

Open **API requests**, choose a method, enter an address and press **Send**. Headers go one per line. Write `{{NAME}}` to use a value from the project's `.env` or `.env.local` file, so the key itself is never saved with the request:

```text
Authorization: Bearer {{API_KEY}}
Accept: application/json
```

This works in the address, the headers and the body:

```json
{ "email": "{{TEST_EMAIL}}", "quantity": 2 }
```

Redirects are shown, not followed. A request stops after 30 seconds, and the first 1 MB of a reply is shown.

## Look inside a database

Open **Database**. SQLite files in your project appear by themselves. For PostgreSQL, open **Add a connection** and enter its address:

```text
postgres://user:password@localhost:5432/shop
```

![The database page, with tables on the left and a query result](/screenshots/database.webp)

Click a table to see its rows, or write a query and press `Mod Enter`:

```sql
SELECT status, count(*) AS orders, sum(total_cents) / 100.0 AS total
FROM orders
GROUP BY status
ORDER BY orders DESC;
```

The first 500 rows are shown. Queries can only read. To run an `UPDATE` or anything else that writes, turn on **Allow changes** first. There is no undo, so try it on a copy of your data.
