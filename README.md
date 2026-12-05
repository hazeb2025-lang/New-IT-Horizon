<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/0d105764-8a49-41c1-805f-f4d7d7c9cf34

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Database schema (Prisma)

The relational PostgreSQL schema is in [`prisma/schema.prisma`](./prisma/schema.prisma).
Set `DATABASE_URL` to your PostgreSQL connection string, then run:

1. `npm run db:generate` to generate the Prisma Client.
2. `npm run db:migrate` to create/apply a development migration.
3. `npm run db:studio` to inspect the database.

For production, apply committed migrations with `npm run db:deploy`.
Student accounts are stored in Supabase's `students` table. Apply
[`supabase/migrations/20261205214500_create_students.sql`](./supabase/migrations/20261205214500_create_students.sql)
and [`supabase/migrations/20261205215200_create_portal_store.sql`](./supabase/migrations/20261205215200_create_portal_store.sql)
in the Supabase SQL Editor before using student account or course-management
features. Student accounts, courses, and schedules are stored in Supabase.
Student progress/notes, uploaded files, and existing JSON-store contents are
not migrated automatically and still use local storage.

## Deploy to Vercel

The Vercel API function forwards `/api/*` requests to the existing Express
routes using the rewrite in `vercel.json`. In the Vercel project settings, add `SUPERVISOR_EMAIL`,
`SUPERVISOR_PASSWORD`, and a stable, random `AUTH_SESSION_SECRET` for each
environment you deploy, then redeploy. Values in a local `.env` file are not
automatically available to Vercel functions.

Also configure `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in Vercel; keep the
secret key server-side and never expose it with a `VITE_` prefix. Student accounts, course content, and schedules are saved in Supabase and
survive function restarts. Student progress/notes and uploaded files use
Vercel's temporary directory and are not durable.
