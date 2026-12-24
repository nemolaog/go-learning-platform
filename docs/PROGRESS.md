# Progress · 2026-12-17

## Phase 3.1 · Awaiting independent review

Baseline `da4c00bfba5dae2c65837658b2dbd99f5b3d1e74` plus the existing local Board Settings changes. No database migration, dependency, engine, SGF or deployment configuration changes.

- GS-TSU-001. Explicit practice and submission states separate hints, review, attempt creation and network recovery. Read-only review preserves the working line. Failed submissions can retry the same scoped request without adding a second database row.
- GS-TSU-002. An ordered trie preserves authored alternatives. Shared validation covers setup, paths, terminal conflicts and legality. The new Capture two corners exercise has six lines with two captures per line. See [Tsumego](TSUMEGO.md).
- PASS on Windows: ESLint, 129 unit tests (95 existing plus 34 new), strict TypeScript, production build and artifact checks. The isolated Edge production preview suite passed all 25 tests (21 existing plus four new). An initial run exposed two incorrect new test assumptions about the H7 capture and the review cursor reset. Both were corrected before the complete rerun.
- PASS with a disposable PostgreSQL database: teacher editing and assignment, invalid publication rejection, alternative student line, concurrent duplicate requests, lost-response recovery, classroom permissions and synchronization. The temporary database was stopped. Edge also verified mobile review at 390 pixels, SGF safeguards and Board Settings. A separate preview with API requests blocked verified both 19×19 boards, daily practice and variation six.
- Limits: 9×9 exercises, client-visible solutions, browser-local daily history, no proof of tactical completeness. Legacy requests without UUIDs cannot be deduplicated. Incompatible snapshots require instructor review and remain unchanged. Review the new corner exercise for pedagogical quality and omitted defenses. Other browsers and remote deployment were not tested.

## Board setup

Fresh study and local play sessions start on an empty 19×19 board. Saved studies retain their recorded size. A centered dialog collects size, komi and handicap before replacing the board. ESLint, 95 unit tests, production build and asset checks passed. Edge passed all 18 board and integrity tests, including cancellation, mobile-width setup and saved-size recovery. The desktop preview was visually checked. Backend scenarios and other browsers were not rerun for this UI change.

## Phase 2.2 · GS-SGF-005 · Independent review passed

Studio compares the completed save snapshot with the current tree and disables duplicate saves while a write is pending. Two Edge regressions held a real Web Lock. The first write persisted `first`, retained `second` in Notes and reported unsaved changes. Saving again and reloading restored `second`. Repeated clicks left exactly one queued request.

ESLint, 95 unit tests, production build and the HTML/asset check passed. All 20 isolated Playwright cases passed against the production preview, including GS-SGF-004 with and without Web Locks, export after conflict, cancellation, quota failure and corrupt-record recovery. The temporary PostgreSQL server was stopped. The fallback without Web Locks remains non-atomic. No dependencies or deployment configuration changed.

## Phase 2.1 · GS-SGF-004 · Independent review completed

Two Edge pages in one browser context reproduced the overwrite before the fix. Page B saved newer while Page A's replacement prompt remained open. After the fix, Page A's confirmation left `(;SZ[9]C[newer])` in storage, displayed a conflict and allowed export of `(;SZ[9]C[older])`. Both the normal and Web Locks-disabled cases passed. The final check and write share an exclusive lock where available. No lock spans confirmation. The fallback remains non-atomic for simultaneous writers.

ESLint, all 95 unit tests, the production build and the HTML/asset check passed. The first integrated run exposed a read before asynchronous save completion in the 1,000-node test. It now waits for the success message before checking the same node count. The final isolated production preview run passed all 18 Playwright cases, including simultaneous first saves, replacement, cancellation, quota failure, corrupt record recovery and stale-save detection. The disposable PostgreSQL server was stopped. No dependencies or deployment settings changed.

## Phase 2 · Independent review completed

Baseline `81808f11bea583fc9742d49b63c758e86ac745b0`.

- GS-ENG-001 and GS-TEST-001. All 24 fixed handicap sets matched independent labels, with White to play, correct repetition keys and identical positions after SGF round-trip. The legal triple-ko fixture rejected both immediate and delayed repetitions. Snapback captured two stones. The neutral fixture scored 1–1 at zero komi. Rejected moves preserved the complete game state.
- GS-SGF-001. Reader and writer accepted 999 and 1,000 nodes and rejected 1,001. Length 500,000 and depth 100 passed, while 500,001 and 101 failed. The editor preserved branches after failed import, reopened a 1,000-node edit, recovered unreadable text and retained stored data after cancellation, a stale save and simulated quota failure.
- GS-SGF-002 and GS-SGF-003. All four newline encodings passed hard and soft break tests. Escapes, Unicode, unknown property lists and both variation states survived round-trip. Ambiguous setup, moves, properties and invalid coordinates were rejected.
- GS-UI-001. Edge verified all four arrows at corners and edge midpoints on all three board sizes. Pointer, focus and read-only checks passed.

Local lint, 95 Vitest tests and the production build passed. The artifact check verified index.html and two linked assets. Two isolated Edge runs against the built frontend passed 11 tests each, with 14 distinct cases across both runs. The first included an ephemeral PostgreSQL database and all existing platform tests. The second added quota failure and direct reloads of /#/play and /#/practice. The temporary server was stopped. No production database, dependencies, Vercel settings or build scripts changed. No Phase 2 deployment was attempted.

Remaining limits include partial FF4 semantics, per-edit serialization cost near capacity, non-atomic cross-tab browser saves and browser coverage limited to Edge. See GO_ENGINE.md and SGF.md for conventions.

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
