# YourBuilder Frontend

The frontend is served by Vite and mounts the existing website builder from a React entry point. The current builder views still use the existing DOM-based modules; React loads them as a compatibility bridge so the current features remain intact during migration.

## Run the application

1. Install dependencies in this folder with `npm install`.
2. Configure and start the API from `../backends/` (see `../backends/README.md`).
3. Run `npm run dev` here and open the local URL printed by Vite. Vite proxies `/api` to `http://127.0.0.1:3001` by default; set `YOURBUILDER_API_PROXY_TARGET` to use another backend URL.

The same-origin proxy keeps browser session cookies available whether you open Vite using `localhost` or `127.0.0.1`. Production should route `/api` through the same origin as the frontend. To create a production bundle, run `npm run build`.

Create an account before signing in if you have not registered yet. A `401` from `/auth/me` at startup is expected when no session exists; a `401` from `/auth/login` means the email/password were not accepted.

## Backend data services

The Express backend uses Prisma with an independent PostgreSQL database. Local development uses a configured local PostgreSQL database and filesystem media storage. Production uses a separately configured Render PostgreSQL database and a private AWS S3 bucket. See `../backends/README.md` for setup, migrations, secrets, and verification.

The legacy browser-only prototype remains available and continues using its own LocalStorage and IndexedDB data. Its accounts are not imported; use the backup export/import flow to move website content after the backend and media migration destination is configured.

The API provides registration/login/logout, website and page CRUD, ownership checks, legacy-backup import, private media access, subscriptions, Premium subpage persistence, and publishing routes. Do not collect M-Pesa PINs.
