# Local database with Docker

This runs PostgreSQL on your own computer with all the portfolio content loaded,
so the admin dashboard can be built and tested offline. It is for development
only: the live site on Vercel cannot reach your computer.

## First time

1. Install **Docker Desktop** (Windows or Mac) and open it once so it is running.
2. Get the code:
   ```
   git clone https://github.com/Mehtab20/MyPortfolio.git
   cd MyPortfolio
   ```
3. Start the database:
   ```
   docker compose up -d
   ```
   The first start downloads two images and loads `docker/db/01-schema.sql` and
   `02-seed.sql`. It takes a minute.
4. Open **http://localhost:8080** and log in:

   | Field    | Value             |
   |----------|-------------------|
   | System   | PostgreSQL        |
   | Server   | db                |
   | Username | portfolio         |
   | Password | portfolio_local   |
   | Database | portfolio         |

   You'll see the tables `content`, `content_history`, `messages` and `media`.

## Everyday

| Want to…                         | Run                         |
|----------------------------------|-----------------------------|
| Start                            | `docker compose up -d`      |
| Stop (keeps data)                | `docker compose down`       |
| Reset to the site's content      | `docker compose down -v` then `docker compose up -d` |
| Regenerate the seed after editing `frontend/src/content` | `cd frontend && npm run db:seed` |

Connection string for code running on your computer:
`postgres://portfolio:portfolio_local@localhost:5432/portfolio`

## Tables

- **content**: one row per item (`collection` + `slug`), the item itself in `data` (JSON), `status` draft/published, `position` for ordering.
- **content_history**: every previous version of a row, written automatically on update.
- **messages**: contact-form inbox.
- **media**: uploaded images.

Ports are bound to 127.0.0.1, so the database is reachable only from your own computer.
