# Host on Cloudflare

The site runs on Cloudflare Workers through the OpenNext adapter. Choose Workers, not Pages: every search is worked out on the server.

## Put it online

1. Create a GitHub repository and upload this project. Leave out `node_modules`, `.next`, `.open-next` and `.env.local`.
2. Create a free account at https://dash.cloudflare.com.
3. In **Workers & Pages**, create an application and connect the GitHub repository. Use `kodungallur-bus-connect` as the Worker name, to match `wrangler.jsonc`.
4. Set the commands:
   - Build command: `npm run cf:build`
   - Deploy command: `npx opennextjs-cloudflare deploy`
5. Add the settings below **twice**: as build variables, and as the Worker's own variables. Some pages are made during the build and others on each visit.

   | Name | Value |
   |---|---|
   | `BUS_DATA_SOURCE` | `none`, or `supabase` once your database is ready |
   | `SUPABASE_URL` | Your project URL (only with `supabase`) |
   | `SUPABASE_PUBLISHABLE_KEY` | The publishable key, never the secret key (only with `supabase`) |
   | `SITE_URL` | The site's full address, such as `https://example.com` |
   | `CONTACT_EMAIL` | Your public contact address, if you have one |

6. Deploy, then open the `workers.dev` address that Cloudflare shows.

Each later push to GitHub deploys again.

## Custom domain

Add your domain to Cloudflare, then attach it to the Worker under its domain settings. Change `SITE_URL` in both places and deploy again.

## From your own computer

`npm run cf:preview` runs the site in Cloudflare's runtime locally. `npm run cf:deploy` deploys it after `npx wrangler login`. On Windows, use the GitHub method, because the adapter does not fully support Windows.

## Check after going live

- Search in English and Malayalam, and open a town page.
- In the Worker's metrics, look for "Exceeded CPU Time Limits". The free plan allows 10 ms of processing for each request. If errors appear regularly, move to the paid plan or host on Vercel.

SAMPLE DATA never appears on a live Cloudflare site, whatever the settings say.
