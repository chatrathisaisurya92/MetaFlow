# MetaFlow — Day 17 milestone

A TypeScript and Playwright learning project for metadata-driven automation. Includes local demo applications, programming exercises, action handlers, authentication, parallel execution, and the core metadata engine.

## Setup

```sh
npm ci
npx playwright install chromium
npm run test:all
```

Run only the core engine using `npm run test:engine`. Open the report using `npx playwright show-report engine-report`.

## Days 1–17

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
| 16 | JSON Schema contracts for screens, fields, steps and test data |
| 17 | JSON/XML parsing, runtime schema validation and cross-document checks |

Days 1–5 are in `lessons/dayXX/src` and can be executed with Node.js. Days 6–7 are in `lessons/typed`; typecheck with `npm run typecheck`. Use the Playwright tests for Days 8–17.

## Metadata architecture

Screen metadata (`metadata/screens/customer.json`) defines fields and CSS locators. Scenario metadata (`scenarios/create-customer.json`) defines action order and data keys. Test data (`test-data/customer-data.json`) supplies values.

The MetadataLoader uses MetadataParser to read JSON or XML and MetadataValidator to check the normalized data using Ajv and the JSON Schemas in `metadata/schemas/`. The ExecutionEngine validates screen IDs, field references and data keys before navigating. It delegates each step to LocatorResolver and ActionExecutor. Playwright provides step-level results and assertions.

### Run the Day 16–17 engine scenarios

```sh
npm run test:engine
npx playwright test -c playwright.engine.config.ts --headed -g "XML metadata"
```

The XML samples mirror the JSON customer scenario. In XML, use `<field name="..." type="..." locator="..."/>` inside `<fields>`, `<step field="..." action="..." dataKey="..."/>` inside `<steps>`, and `<entry key="..." value="..."/>` inside `<testData>`. Both formats use the same runtime validation and execution engine.

Changing a locator, action sequence or test data requires an edit to the relevant metadata file. Schema validation rejects invalid field types, unknown actions and missing values before the first UI interaction. Empty strings are valid test data for testing mandatory application fields.

The demo application uses synthetic data and runs locally. Authentication credentials in the demo are fictional. Generated reports, screenshots, downloads and storage state are gitignored.
