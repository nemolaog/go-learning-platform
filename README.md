# GoSensei

A teaching studio for Go instructors. Prepare a position, explore variations with learners and assign a tactical exercise. This educational prototype uses synthetic accounts.

![Study board with an Atari exercise](docs/studio.png)

## Run locally

With Docker Compose v2, run `docker compose up --build` and open http://localhost:5173. The development stack creates a PostgreSQL volume and seeds demo users. Keep this stack local.

For native development use Node 24, npm and PostgreSQL. Run `npm ci` and `npx prisma generate`. Start the standalone studio with `npm run dev`. To enable Lessons and Classroom, set DATABASE_URL to a disposable PostgreSQL database in the API shell, run `npx prisma migrate deploy`, then set SEED=true and run `npm run api`. On PowerShell use the following in that shell after creating a database named gosensei.

```powershell
$env:DATABASE_URL = 'postgresql://postgres:YOUR_PASSWORD@localhost:5432/gosensei'
npx prisma migrate deploy
$env:SEED = 'true'
npm run api
```

| Alias | Demo password |
|---|---|
| teacher | GoDemo-teacher |
| student | GoDemo-student |
| admin | GoDemo-admin |

Use separate browser windows for teacher and student. In Lessons, enter notes and a due date. Keep the sample or edit the setup, select solution and play alternating moves. Add each winning line before assigning. Open Lessons as student, solve the task and reload the teacher dashboard to view results. For live instruction, create a classroom and share its code with the student. Allow moves to invite participation.

## Verification

Run `npm run lint`, `npm test`, `npm run build` and `npm audit`. Build includes strict type checking. Stop any native API before running `npx playwright test` against a migrated disposable database with SEED=true. Tests write lessons and attempts. Windows uses Edge. Elsewhere install Chromium via `npx playwright install chromium`.

See [progress and limitations](docs/PROGRESS.md), [architecture](docs/ARCHITECTURE.md), [rules](docs/GO_ENGINE.md), [SGF](docs/SGF.md), [classroom protocol](docs/REALTIME.md), [deployment and API](docs/DEPLOYMENT.md) and [roadmap](docs/ROADMAP.md).
