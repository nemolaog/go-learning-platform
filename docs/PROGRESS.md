# Progress · 2026-12-17

## GS-DEP-001 · Closed
GitHub main and the successful [Vercel deployment](https://vercel.com/mohans-projects-880f6d09/go-learning-platform/b9tqu69wy6u3ZuHQqC6ddnYyUCeV) matched commit `e51588a95bb76cd87cbe32a6a9faf3f4903f6e2f`. Edge verified the [production site](https://go-learning-platform-alpha.vercel.app) after reload on both hash routes. The board rendered and both bundled assets loaded.

Added root Vercel configuration, explicit Prisma generation and a portable HTML/asset check. On Windows, an isolated locked install with lifecycle scripts disabled reproduced TS2305 before client generation. Generation restored type checking. Both the workspace and isolated build passed with two referenced assets. ESLint and all 31 unit tests passed. Edge loaded and refreshed both production preview routes (`/#/play`, `/#/practice`) with a visible board. Backend hosting remains separate.

## Working prototype
- Strict TypeScript npm workspaces, standalone rules, SVG board, study tree, local play, area confirmation and SGF subset.
- Three original exercises, daily selection, local attempt history, visual 9×9 editor and authored reply paths.
- NestJS, Swagger route discovery, scrypt demo login, Prisma migration, seeded class, lesson assignment, student attempts, teacher results and owned record API.
- In-memory Socket.IO classroom, private seats, teaching controls, small SGF loading and revision-based resynchronization.
- Docker development stack, CI definition and architecture notes.

## Verified on Windows
Node 25.2.1, npm 11.6.2, Edge and temporary PostgreSQL 19 on loopback. Fresh migration and synthetic seed succeeded. The temporary database was stopped. ESLint and strict type checking passed. Vite built successfully with ignored dependency use-client directives. Vitest passed 31 tests. Playwright passed three scenarios covering local play, SGF, practice, persistence, room authorization, duplicate revision recovery, reconnect, isolation, browser assignment creation and mobile submission. npm audit reported zero vulnerabilities after overrides. See e2e/platform.spec.ts for exact assertions.

## Remaining release work
- Docker is unavailable on this host. Verify Compose, Linux CI and Node 24 from a clean checkout. Use README for native startup. No public deployment.
- Extend rule and SGF fixtures, move jumps, scoring metadata, variation editing and accessibility. Test keyboard, touch and screen readers. Add component tests, localization resources and reusable shadcn/ui components.
- Expand categories, solution review, collections, streaks, student reports, roster and class administration. Admin currently has login only. Add record management UI. Deadlines are informational. The client receives authored answers and submitted lines can be replayed. Use as guided practice only.
- Persist room history and sessions. Add expiry cleanup for rooms, logout revocation, per-user throttling, individual grants, full shared annotations, private scoring, structured logging and more complete OpenAPI schemas. Recheck room permissions and data retention before any real classroom use. Current room codes grant authenticated observers access. SGF teaching controls have a small payload cap.
- Test private play and classroom SGF tools in two browsers. Current real-time integration uses two Socket.IO clients. No production privacy assessment or AI integration.

## Board focus fix · 2026-12-17
Replaced the native SVG focus outline with a keyboard-only cell stroke. Edge passed the new pointer and keyboard regression test on a 9×9 board. The four-move screenshot showed no oversized overlay. Lint, 31 unit tests and the production build passed. Other browsers and touch devices remain unverified.
