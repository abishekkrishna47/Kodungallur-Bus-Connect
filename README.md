# Kodungallur Bus Connect

Your Town. Your Destination. Every Bus Connection.

Bus information for journeys from, through and to Kodungallur, Kerala. **Status: Stage 5 of 12.** No real timetables are loaded yet, and the site says so.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer. Open a terminal in this folder and run:

```
npm install
npm run dev
```

Open http://localhost:3000. Malayalam is at http://localhost:3000/ml. Press Ctrl+C to stop.

## Connect the database

Follow [docs/DATABASE.md](docs/DATABASE.md). It takes one paste into Supabase and two settings. The site also runs without a database.

## See it with sample timings

1. Copy `.env.example` to a new file named `.env.local`.
2. Change `BUS_DATA_SOURCE=none` to `BUS_DATA_SOURCE=sample`.
3. Stop the site and run `npm run dev` again.

A red banner and a SAMPLE DATA label appear on every invented record. Change it back to `none` when you finish.

## Settings

| Name | Meaning |
|---|---|
| `BUS_DATA_SOURCE` | `none`, `supabase` or `sample` |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Its publishable (anon) key, never the secret key |
| `SITE_URL` | Public address of the site |
| `CONTACT_EMAIL` | Address on the Contact page and in the footer |

After changing a setting, restart the site. For a production build, build it again.

## Check your changes

`npm run check` runs the type check, lint, unit and database tests and production build.

## More

- [Architecture and folder structure](docs/ARCHITECTURE.md)
- [Database](docs/DATABASE.md)
- [Host on Cloudflare](docs/CLOUDFLARE.md)
- [Design system](docs/DESIGN-SYSTEM.md)
