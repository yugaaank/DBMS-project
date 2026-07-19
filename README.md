<div align="center">

# DBMS-project

[![Node](https://img.shields.io/badge/Node-Express%205-339933?logo=node.js&logoColor=white)](https://expressjs.com)
[![Database](https://img.shields.io/badge/db-SQLite-003B57?logo=sqlite&logoColor=white)](#schema)
[![License](https://img.shields.io/badge/license-MIT-8b5cf6)](#license)

</div>

`DBMS-project` is a food-ordering backend built as a DBMS course exercise. It
is a single Express server that owns a SQLite database and exposes a REST API
for users, restaurants, menus, carts, and orders, serving a static HTML/JS
front end from the same process. The schema, seed data, and all routes are
defined in one `server.js`.

## Why

The point of the project is the data model and the transactions around it —
register/login, build a cart, then atomically convert the cart into an order
and clear it. Keeping the server and database in one file makes the whole
relational design easy to read end to end.

## Schema

Six tables, all created on first launch via `CREATE TABLE IF NOT EXISTS`:

| Table | Key columns |
|-------|-------------|
| `Users` | `id`, `name`, `email UNIQUE`, `password`, `address` |
| `Restaurants` | `id`, `name`, `location` |
| `Menu` | `id`, `restaurant_id → Restaurants`, `item_name`, `price`, `image_url` |
| `Cart` | `id`, `user_id → Users`, `item_id → Menu`, `quantity` |
| `Orders` | `id`, `user_id → Users`, `total_amount`, `status DEFAULT 'Pending'`, `created_at` |
| `Order_Items` | `id`, `order_id → Orders`, `item_id → Menu`, `quantity`, `price` |

Foreign keys are declared on every relationship. On startup, if `Restaurants`
is empty, `seedData()` inserts three restaurants (Pizza Palace, Burger King,
Sushi World) and six menu items with image URLs.

## API

All routes are JSON; CORS is open and the body is parsed with
`body-parser.json()`.

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/register` | create user (name/email/password required) |
| `POST` | `/api/login` | match email + password |
| `GET` | `/api/restaurants` | list restaurants |
| `GET` | `/api/menu/:restaurantId` | menu for a restaurant |
| `POST` | `/api/cart/add` | add or increment an item in the cart |
| `GET` | `/api/cart/:userId` | cart joined with `Menu` (name/price/image) |
| `POST` | `/api/cart/update` | set quantity; `≤0` deletes the line |
| `POST` | `/api/cart/remove` | delete a cart line by id |
| `POST` | `/api/orders/place` | total the cart, insert `Orders` + `Order_Items`, clear cart |
| `GET` | `/api/orders/:userId` | orders for a user, newest first |
| `POST` | `/api/restaurants` | add a restaurant (admin/demo) |

`/api/orders/place` is the key transaction: it reads the cart, sums
`price * quantity`, inserts the order, copies each line into `Order_Items`
with the captured price, then deletes the cart in one flow.

## Front end

`public/` is a set of plain pages — `index.html`, `restaurants.html`,
`menu.html`, `cart.html`, `orders.html`, `login.html`, `register.html` —
wired by `script.js` against the API, served as static files by Express.

## Getting started

Requires Node.

```bash
npm install
node server.js          # serves on http://localhost:3000, creates + seeds db
```

Open `public/index.html` (or browse to `http://localhost:3000/`). The
`food.db` SQLite file is created next to `server.js` on first run.

## License

MIT
