# Architecture

Stages 1 to 5 are built. Items marked with a stage number are planned.

## Overview

```mermaid
flowchart TD
  P[Passenger's phone] --> S[Next.js pages on Vercel or Cloudflare]
  S --> R[BusRepository interface]
  R --> N[None: default]
  R --> D[Sample: testing only]
  R --> B[(Supabase PostgreSQL)]
  I[CSV, Excel, GTFS and manual entry, Stage 7] -.-> Q[Review queue]
  U[Passenger reports, Stage 10] -.-> Q
  Q -. administrator approves, Stage 8 .-> B
  L[Authorised live GPS, only if one exists] -.-> E[Separate live service]
  E -.-> S
```

## Layers

| Layer | Folder | Rule |
|---|---|---|
| Pages | `src/app` | Read data on the server and arrange components |
| Components | `src/components` | Show what they are given. Never fetch schedules |
| Domain | `src/domain` | Time, ordering and validation rules. No framework or database code, so they are easy to test |
| Data | `src/data` | The only layer that knows where schedules come from |
| Language | `src/i18n` | All visible text, in English and Malayalam |

## Decisions

1. **One interface for bus data.** Pages call `getRepository()`. It returns the Supabase, sample or empty version, depending on one setting.
2. **Search runs on the server.** Addresses such as `/find?from=mala&to=thrissur` can be shared. The server validates every parameter again.
   Filters and sorting then run in the browser, so they are instant on a slow connection. The address keeps them, so a filtered list can be shared.
3. **English at `/`, Malayalam at `/ml`.** Each language has its own address, so search engines can index both. The rules are in `next.config.ts`.
4. **Routes, schedules and service days stay separate.** Many buses can share one route. Each stop has a sequence number, so a search from A to B only matches when A comes before B.
5. **Kerala time everywhere.** Timetable times are stored as local clock times with a day offset for services that run past midnight. Event timestamps use `timestamptz`.
6. **Three kinds of time stay apart.** Scheduled times, estimated arrivals and live GPS each get their own type. A GPS estimate is never saved as a schedule.
7. **Imports never overwrite.** They create a snapshot and a proposed change. An administrator approves it, and the old version stays as history (Stages 7 and 8).
8. **Maps show what is known.** Points are town centres until a stop has its own position. The line joins stops in order and never claims to be the road.
9. **Sample data is fenced off.** It lives in one file, shows a banner and a label on every record, blocks search indexing and never shows on a live site.

## Security

- Built: security headers, server-side validation, checked environment settings, no secrets in the browser.
- Built: Row Level Security on every table. The public can read published rows only. See `DATABASE.md`.
- Stage 9: Supabase Authentication, with rights decided by `admin_users`. The service-role key stays on the server.
- Stage 10: rate limits and file checks on passenger submissions.

## Folder structure

```
kodungallur-bus-connect/
  docs/                     Architecture and design system
  src/
    app/
      globals.css           Design tokens
      [locale]/             One folder per page: home, find, routes, destinations, about, contact
    components/
      home/                 Homepage sections
      journey/              Journey board, search form, town picker, filters and results
      route/                Map, stop list and timetable
      schedule/             Timetable rows and status labels
      layout/               Header, footer, language switcher
      ui/                   Buttons, headings, empty states
    data/                   Repository interface, Supabase reader, sample data, town list
    domain/                 Types and rules
    i18n/                   English and Malayalam text
    lib/                    Environment settings and outside links
  supabase/
    migrations/             Tables, rules, access and search, in order
    seed.sql                Towns, KSRTC and known sources
    setup.sql               All of the above in one file to paste
  scripts/                  Builds setup.sql
  tests/                    Unit and database tests

Added later:
  src/importers/            Stage 7   csv, excel, gtfs, one folder each
  src/app/admin/            Stage 9   Administrator panel
  src/app/api/              Stage 10  Submission endpoints
```

## Cost

Next.js, Leaflet and the font are free and open source. Before launch, check the current free-tier limits of Vercel and Supabase, whether Vercel's free plan permits your kind of use, and OpenStreetMap's tile usage policy. A custom domain costs money.
