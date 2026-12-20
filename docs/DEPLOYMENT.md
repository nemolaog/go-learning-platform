# API and deployment

## GS-DEP-001 · Vercel static frontend

Connect the Vercel project to `nemolaog/go-learning-platform`, production branch `main`. In Project Settings → Build and Deployment, set Root Directory to the repository root (leave the override empty, displayed as `./`). This project setting determines where Vercel looks for the root `vercel.json`. Do not select `apps/web`. Set Framework Preset to Other and disable conflicting dashboard command/output overrides. The checked-in configuration should supply these effective settings.

| Setting | Value |
| --- | --- |
| Framework | Other (`null`) |
| Install Command | `npm ci --ignore-scripts` |
| Build Command | `npm run build` |
| Output Directory | `apps/web/dist` |

Vite reports `dist` relative to its web root. Vercel collects artifacts relative to the project root. Keep both npm workspaces and the root lockfile intact. See [Vercel configuration](https://vercel.com/docs/project-configuration/vercel-json) and [Root Directory settings](https://vercel.com/docs/builds/configure-a-build#root-directory).

### Verify the exact deployment

1. After an authorized commit, record `git rev-parse HEAD` on the intended revision. In Vercel → Deployments, open the specific deployment and follow its Source commit link. Compare the full SHA and repository. Baseline `6187babfc3cd0af9c914fc9c9aca76533dbf2eda` predates this fix. Redeploying that SHA will still omit the file.
2. Inspect `git show <SHA>:vercel.json` and `git show <SHA>:package.json`. Compare the project's Root Directory and deployment build settings with the table. Check the build log for the cloned branch/commit, install and build commands, Prisma generation and `Verified apps/web/dist/index.html`. This message verifies files on disk only. If collection still searches for plain `dist`, check the selected project, source revision, root and framework overrides before retrying. Use a fresh build without cache when diagnosing stale results.
3. Check the deployment output for a site-root `index.html` and `assets/`. Open the deployment-specific URL at `/#/play` and `/#/practice`, refresh each and confirm the board renders. Verify JS and CSS return HTTP 200 with the correct content types in Network. HashRouter keeps fragments in the browser, so these routes need no server rewrite.

### Clean installation and local verification

Use a disposable checkout for `npm ci --ignore-scripts` because it replaces node_modules. Run `npm run build` at the repository root. Root TypeScript checks include the API. With lifecycle scripts disabled, the locked Prisma client needs explicit generation before type checking. The build runs the local Prisma CLI against prisma/schema.prisma without applying migrations or connecting to PostgreSQL. Engine downloads may require network access on a fresh host. No blanket script approval or package upgrade is needed.

Run `node scripts/check-web-build.mjs` to repeat artifact checks and `npx vite preview apps/web` to test the hash URLs on the printed local origin.

### Separate backend requirements

The static deployment serves the browser app only. Lessons, authentication, persistence and classrooms require a separately hosted NestJS/Socket.IO service with persistent WebSockets and PostgreSQL. Route same-origin `/api` and `/socket.io` traffic through an appropriate gateway to that service. The Vite development proxy does not ship in the static assets. Keep database secrets and migrations on the backend.

## API
Run the API and open http://127.0.0.1:3187/docs for Swagger routes. GET /api/health checks process availability. POST /api/login accepts alias and password. Pass the returned key directly in the Authorization header. GET /api/classes returns scoped lessons and attempts. POST /api/lesson takes classId, text, ISO due date and puzzle. POST /api/attempt accepts lesson id and line. GET and POST /api/records list and save owned SGF records. See e2e/platform.spec.ts for payload examples.

For a future hosted installation use a persistent Node service behind TLS, a private PostgreSQL instance with backups and a static host for apps/web/dist. Proxy /api and /socket.io to port 3187 with WebSocket upgrades. Set HOST for the container network, supply DATABASE_URL through a secret store and disable SEED. Run migrations once before starting the API. Use one replica until session and room state are shared. Keep Swagger private. Verify reconnection and restore a backup in staging. Complete the security and privacy work in PROGRESS before use with children.
