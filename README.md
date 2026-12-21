# MetaFlow — Day 15 milestone

A TypeScript and Playwright learning project for metadata-driven automation. Includes local demo applications, programming exercises, action handlers, authentication, parallel execution, and the core metadata engine.

## Setup

```sh
npm ci
npx playwright install chromium
npm run test:all
```

Run only the core engine using `npm run test:engine`. Open the report using `npx playwright show-report engine-report`.

## Days 1–15

| Day | Implementation |
| --- | --- |
| 1 | Node.js setup, variables, execution and reporting |
| 2 | Conditions, loops, dynamic engine |
| 3 | Functions, closures, reusable handlers |
| 4 | Arrays, metadata processing, execution summaries |
| 5 | Promises, event loop, async scenario engine |
| 6 | TypeScript contracts, action interface and classes |
| 7 | Errors, logging, modular typed engine |
| 8 | BrowserManager and first browser test |
| 9 | Locator metadata and resolver |
| 10 | Action registry, reusable actions and retained data |
| 11 | Auto-waiting, assertions and failure diagnostics |
| 12 | Frames, popups, upload and download |
| 13 | Page objects, fixtures and authentication storage state |
| 14 | Metadata-driven parallel tests and retry configuration |
| 15 | Independent screen metadata, scenario definitions, test data and execution engine |

Days 1–5 are in `lessons/dayXX/src` and can be executed with Node.js. Days 6–7 are in `lessons/typed`; typecheck with `npm run typecheck`. Use the Playwright tests for Days 8–15.

## Day 15 architecture

Screen metadata (`metadata/screens/customer.json`) defines fields and CSS locators. Scenario metadata (`scenarios/create-customer.json`) defines action order and data keys. Test data (`test-data/customer-data.json`) supplies values.

The MetadataLoader parses JSON. ExecutionEngine navigates to the screen and delegates each step to LocatorResolver and ActionExecutor. Playwright provides step-level results and assertions. Runtime schema validation is the next lesson.

The demo application uses synthetic data and runs locally. Authentication credentials in the demo are fictional. Generated reports, screenshots, downloads and storage state are gitignored.
