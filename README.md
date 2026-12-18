# Waymark

A Spring Boot store for outdoor gear. Browse eight products, choose a size, change quantities and place a guest order. The store saves a printable receipt and order history in the same browser. Checkout is a demo and collects no payment.

**Java 21 · Spring Boot 3.5 · Spring JDBC · Flyway · H2 / PostgreSQL · HTML, CSS and JavaScript**

[Run locally](#run-locally) · [Try checkout](#try-checkout) · [AI and design notes](docs/AI.md) · [Tests](#tests) · [Deployment](#deployment)

![Waymark catalog with the trail collection, category filters and eight products](docs/storefront.png)

## Run locally

Install a JDK that supports Java 21. The Maven wrapper downloads the build tools on the first run. The storefront, REST API, product photos and local recommendation model all run in one application. No separate frontend build, database installation or API key is needed.

From the project root in Windows PowerShell run

```powershell
.\mvnw.cmd spring-boot:run
```

On macOS or Linux run

```bash
sh mvnw spring-boot:run
```

Open [localhost:8080](http://localhost:8080). The first start creates the H2 database in `data/` and runs both Flyway migrations. Restarting the application preserves orders and inventory. To run on a different port, set `PORT` before startup, for example `$env:PORT = "8081"` in PowerShell.

To build and run the standalone JAR instead, stop the development server and run

```powershell
.\mvnw.cmd clean verify
java -jar target/waymark.jar
```

## Try checkout

Use fictional delivery details. The demo stores the address entered at checkout.

1. Open **AI Gear Guide** and enter **Rainy mountain trek** with a ₹5,500 gear budget. Open the suggested **Drift Shell Jacket**.
2. Choose **M** and add one jacket to the cart. The subtotal is ₹4,999. Delivery adds ₹149 for a total of **₹5,148**.
3. Raise the quantity to two. The total changes to **₹9,998** with free delivery. Change it back to one.
4. Continue shopping. Add the **Ember Insulated Bottle** for ₹1,299. Remove it once, then add it again. The cart should total **₹6,298** with free delivery.
5. Select **Checkout**. Try submitting the empty form to see validation, then enter the sample address below and select **Place order**.
6. Confirm the order number, item sizes, address and total. Refresh the page, open **My orders** and reopen the same receipt. The cart should be empty.

| Field | Sample |
| --- | --- |
| Full name | Asha Demo |
| Email address | asha@example.com |
| Mobile number | 9000000000 |
| Street address | 12 Test Street |
| City | Pune |
| State | Maharashtra |
| PIN code | 411001 |

The original catalog and pricing are in the [seed migration](src/main/resources/db/migration/V2__trail_collection.sql). Product names, prices and customers in this demo are fictional.

## How checkout stays consistent

```mermaid
sequenceDiagram
    participant UI as Browser
    participant API as Spring Boot
    participant DB as SQL database
    UI->>API: Submit address, request ID, cart revision and expected total
    API->>DB: Lock the guest cart and check request ID
    alt Already placed
        DB-->>API: Saved receipt
    else New order
        API->>DB: Read current items and prices
        API->>API: Check revision, shipping and total
        API->>DB: Save order and deduct stock if available
        API->>DB: Save line snapshots and clear cart
        DB-->>API: Commit or roll back the entire order
    end
    API-->>UI: Receipt or a conflict to review
```

- **Guest identity.** A server-generated UUID in a 30-day HttpOnly, SameSite cookie identifies the cart. Receipts are scoped to that cookie. Another browser cannot look up an order by its URL alone. Clearing the cookie removes browser access to past orders. Saved favourites stay in local storage.
- **Money.** The sample catalog uses whole Indian rupees. The server computes every total. Delivery costs ₹149 below ₹5,000 and is free at or above ₹5,000. An empty cart costs ₹0. [Store.Totals](src/main/java/in/waymark/shop/Store.java) owns this policy.
- **Inventory.** A cart holds up to ten units per size. Stock is reserved only when the order commits. A conditional update prevents two orders from claiming the last unit. Insufficient stock rolls back the order and leaves the cart intact.
- **Retries and tabs.** A stale cart revision or changed total returns HTTP 409. A unique request ID per guest makes checkout retries safe. A receipt keeps a snapshot of product names, variants, prices and delivery charges.
- **Request handling.** Bean Validation checks inputs. Unknown request fields and fractional quantities are rejected. API responses use `no-store`. A custom write header, same-origin policy and restrictive content security policy limit cross-site requests.

## API

Start with `GET /api/session` and reuse its cookie. Send JSON with `Content-Type: application/json` and `X-Waymark: 1` on writes.

| Method and path | Behaviour |
| --- | --- |
| `GET /api/session` | Load the catalog, variants, cart, revision and delivery policy. |
| `PUT /api/cart/items` | Set an absolute quantity for a product and size. Zero removes it. |
| `POST /api/guide` | Rank in-stock gear from a short English trip description and optional budget. |
| `POST /api/orders` | Validate and place the current cart in one transaction. |
| `GET /api/orders` | List the guest’s orders, newest first. |
| `GET /api/orders/{id}` | Retrieve a private receipt. |
| `GET /actuator/health` | Report application and database health. |

A first cart edit for a new guest looks like this.

```json
{"productId":"drift","size":"M","quantity":1,"revision":0}
```

Use the returned revision and total in the next checkout request. Reuse the same request ID only when retrying that order.

```json
{
  "requestId": "20faa14c-311b-4975-aa86-10698a71561a",
  "revision": 1,
  "expectedTotal": 5148,
  "address": {
    "name": "Asha Demo",
    "email": "asha@example.com",
    "phone": "9000000000",
    "street": "12 Test Street",
    "city": "Pune",
    "state": "Maharashtra",
    "pin": "411001"
  }
}
```

## Tests

Run the Java suite with `./mvnw.cmd clean verify` on Windows or `sh mvnw clean verify` on macOS/Linux. Tests use isolated in-memory H2. Coverage includes guest isolation, malformed requests, pricing, duplicate checkout, concurrent last-unit purchases, rollback and the Gear Guide’s ranking and budget constraints.

For browser checks, build the JAR first, install Google Chrome and Node.js 22, then run the following from the root.

```bash
npm ci --prefix e2e
npm test --prefix e2e
```

The runner starts a temporary server on a random loopback port with an empty in-memory database. It exercises search, sorting, wishlists, guidance, cart edits, form validation, receipt reload and history at 320, 390, 768 and 1440 pixels. It shuts down the server after the tests. [GitHub Actions](.github/workflows/verify.yml) runs these checks on pushes and pull requests.

## Deployment

### Docker Compose with PostgreSQL

Start Docker, copy `.env.example` to `.env` and set a unique `DB_PASSWORD`. Keep `.env` private. Stop any previous server on the same port or change `PORT` in `.env`.

```bash
docker compose up --build -d
docker compose ps
docker compose logs -f app
```

Open [the shop](http://localhost:8080) and [the health endpoint](http://localhost:8080/actuator/health) using the configured port. The application waits for PostgreSQL before starting. `docker compose down` stops the services and preserves the database in a named volume.

### Render

After pushing the repository, create a Blueprint in Render, select the repository and review [render.yaml](render.yaml) before applying. It defines a Docker web service and a private PostgreSQL 17 database in Singapore. Check plan availability and database retention before deploying. The [Render Blueprint reference](https://render.com/docs/blueprint-spec) describes the service and database settings.

The [container entrypoint](deploy/start.sh) derives a JDBC URL from the internal database URI and passes credentials separately. Render provides the listening port. Check `/actuator/health` for `{"status":"UP"}` and repeat the checkout walkthrough on the assigned HTTPS URL.

### Configuration

| Variable | Default or purpose |
| --- | --- |
| `PORT` | HTTP port, default 8080 |
| `DB_URL` | Defaults to file-backed H2. For PostgreSQL use `jdbc:postgresql://HOST:5432/DATABASE`. |
| `DB_USER`, `DB_PASSWORD` | Database credentials. Supply as secrets in hosted environments. |
| `SECURE_COOKIE` | False for local HTTP. Set to true when serving over HTTPS. |

The demo uses Indian addresses and guest checkout. It has no payment processing, email delivery or fulfilment integration. Anyone with access to the same browser profile can view that guest’s receipts. Before accepting real customer data, add account-based access, request throttling, a retention policy for personal data and backups.

## AI and assets

The [implementation notes and generation prompts](docs/AI.md) explain the local text model, budget search, AI-assisted debugging and original product imagery. DM Sans is bundled under the [SIL Open Font License](src/main/resources/static/fonts/OFL.txt).
