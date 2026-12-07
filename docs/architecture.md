# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- **Presentation tier:** Keep React pages/components focused on rendering and user interaction. Fetch API data through the shared `getJson` client, use relative `/api` paths through the Vite proxy, and expose accessible loading, empty, and error states. Do not put persistence or scoring rules in the browser.
- **Logic tier:** Keep Express route handlers thin; put validation, business rules, and queries in the backend service layer. Return deliberate 4xx responses for invalid or unknown input, including malformed/nonexistent IDs, and do not add authentication in this exercise.
- **Data tier:** Use Mongoose models with required fields and appropriate defaults, including an empty default for team members. Store user/team relationships as ObjectId references. Keep seed data representative and make seeding idempotent without deleting or overwriting unrelated records.
- **Activity tracking:** Accept `userId`, `teamId`, `type`, and positive `minutes`; validate ID shape and referenced records before writing. Store the references as `user` and `team`, compute `points` as one point per minute, and set `occurredAt` on the server when creating the record.
- **Team management:** Require a non-empty `name` and a `mascot`; default `members` to an empty array and retain supplied member references. Return the created/listed team with its submitted name and mascot.
- **Leaderboard:** Sum activity points by team, include teams with no activity at zero points, sort by total points descending with team name ascending as a deterministic tie-breaker, and assign 1-based ranks.
- **Workout suggestions:** Look up the user by email and return 404 if none exists. Prefer a focus inferred from the user's latest activity, falling back to their fitness goal; return matching suggestions with a human-readable reason for the selected focus.

## Test plan

Run tier tests in dependency order: data, API, then frontend. The observed baseline is:

- `npm run test:data --prefix octofit-tracker/backend` — **4 failed, 1 passed**. Failures mean model constraints/defaults do not satisfy the data contract; the seed/idempotency test passes.
- `npm run test:api --prefix octofit-tracker/backend` — **4 failed**. Invalid activity/team requests currently return 501 instead of 4xx, the leaderboard returns no entries, and workout suggestions omit the explanatory reason.
- `npm test --prefix octofit-tracker/frontend` — **15 failed**. The presentation contract is not implemented: API data is not rendered, the workout request is not made as expected, and loading, empty, and error states are missing.
- `npm run build --prefix octofit-tracker/backend` — **not run for this baseline**. Run after changes; failures indicate TypeScript compilation errors.
- `npm run build --prefix octofit-tracker/frontend` — **not run for this baseline**. Run after changes; failures indicate TypeScript or Vite production-build errors.

The separate repository exercise validator, `node --test tests/exercise-validation.test.mjs`, is **38 passed, 4 failed** at baseline. The failures include the README Copy Exercise badge contract; the early metadata rejection also causes toolkit-ref and block-scalar validation cases to fail. Treat these as exercise-metadata/test-harness follow-up, not as OctoFit tier failures.
