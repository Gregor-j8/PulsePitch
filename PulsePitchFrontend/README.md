# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## End-to-end tests (Playwright)

The tests in `e2e/` drive the real app in Chromium, so the API and the Vite dev server must both be running.
Run them only against a test database: they create plans, drills and calendar events whose titles start
with `E2E ` and delete everything with that prefix afterwards.

One-time setup: `npx playwright install chromium`

Set these environment variables, then run `npm run e2e`:

| Variable | Meaning |
| --- | --- |
| `E2E_BASE_URL` | Frontend URL. Defaults to `http://localhost:5173`. |
| `E2E_TEAM_ID` | Team the tests work in. The coach must be its manager or coach. |
| `E2E_COACH_EMAIL`, `E2E_COACH_PASSWORD` | A coach or manager account on that team. |
| `E2E_PLAYER_EMAIL`, `E2E_PLAYER_PASSWORD` | Optional. A player on that team; without them the player checks are skipped. |

Reports, screenshots and traces go to `test-results/` (git-ignored). Open the last report with
`npx playwright show-report test-results/report`.
