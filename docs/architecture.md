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

- Presentation tier decision: Keep React pages/components focused on rendering and user interaction. Fetch API data through the shared `getJson` client, use relative `/api` paths through the Vite proxy, and expose accessible loading, empty, and error states. The workout page displays suggestions for the seeded demo user `mona@example.com`.
- Logic tier decision: Keep Express route handlers thin; put validation, business rules, and queries in the backend service layer. Return deliberate 4xx responses for invalid or unknown input, including malformed/nonexistent IDs. Do not add authentication.
- Data tier decision: Use Mongoose models with required fields and appropriate defaults, including an empty default for team members. Store user/team relationships as ObjectId references. Keep seed data representative and idempotent without deleting unrelated records.
- Activity tracking approach: Accept `userId`, `teamId`, `type`, and positive `minutes`; validate ID shape and referenced records before writing. Store references as `user` and `team`, compute one point per minute, and set `occurredAt` on the server.
- Team management approach: Require a non-empty `name` and a `mascot`; default `members` to an empty array and retain supplied member references. Preserve the submitted name and mascot in responses.
- Leaderboard approach: Sum activity points by team, include teams with no activity at zero points, sort by total points descending, and assign 1-based ranks.
- Workout suggestions approach: Look up the user by email and return 404 if none exists. Use the latest activity: run, cycle, and walk suggest endurance; strength suggests strength. If the activity is unrecognized or has no matching workouts, use the fitness goal. Return matching suggestions with an explanatory reason, or an empty list if no workouts match.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend` — Baseline: 4 failed, 1 passed. Failures indicate missing model constraints; seed/idempotency passes.
- API command: `npm run test:api --prefix octofit-tracker/backend` — Baseline: 4 failed. Invalid requests return 501 instead of 4xx, leaderboard results are empty, and workout suggestions lack a reason.
- Frontend command: `npm test --prefix octofit-tracker/frontend` — Baseline: 15 failed. API data rendering and the loading, empty, and error states do not meet the presentation contract.
- Backend build command: `npm run build --prefix octofit-tracker/backend` — Not run at baseline; run after changes. Failures indicate TypeScript compilation errors.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend` — Not run at baseline; run after changes. Failures indicate TypeScript or Vite build errors.
