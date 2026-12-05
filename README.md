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
The existing API currently continues to use its JSON stores; switching those
routes to Prisma is a separate data-migration step.

## Deploy to Vercel

The Vercel API function forwards `/api/*` requests to the existing Express
routes using the rewrite in `vercel.json`. In the Vercel project settings, add `SUPERVISOR_EMAIL`,
`SUPERVISOR_PASSWORD`, and a stable, random `AUTH_SESSION_SECRET` for each
environment you deploy, then redeploy. Values in a local `.env` file are not
automatically available to Vercel functions.

The current JSON stores and uploaded files use local disk and are not durable
on Vercel. Use persistent storage before relying on student accounts, content
edits, or uploaded files in production.
