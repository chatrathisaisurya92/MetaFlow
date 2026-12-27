# MetaFlow — Day 25 milestone

A TypeScript and Playwright learning project for metadata-driven automation. Includes local demo applications, programming exercises, action handlers, authentication, parallel execution, and the core metadata engine.

## Setup

```sh
npm ci
npx playwright install chromium
npm run test:all
```

Run only the core engine using `npm run test:engine`. Open the report using `npx playwright show-report engine-report`.

## Days 1–25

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
| 18 | Dynamic locator strategies and reusable browser action handlers |
| 19 | Registry-based execution, injected handlers and scenario-specific execution context |
| 20 | Dynamic retained variables, conditional steps and multi-screen workflows |
| 21 | Structured execution reports, failure details and screenshots |
| 22 | SQLite database schema, CRUD, keys and constraints |
| 23 | Joins, aggregation, CTEs and window functions |
| 24 | Transactions, indexes and optional SQL Server stored-procedure example |
| 25 | SQL-backed metadata catalog and database-driven Playwright execution |

Days 1–5 are in `lessons/dayXX/src` and can be executed with Node.js. Days 6–7 are in `lessons/typed`; typecheck with `npm run typecheck`. Use the Playwright tests for Days 8–25.

## Metadata architecture

Screen metadata (`metadata/screens/customer.json`) defines fields and CSS locators. Scenario metadata (`scenarios/create-customer.json`) defines action order and data keys. Test data (`test-data/customer-data.json`) supplies values.

The MetadataLoader uses MetadataParser to read JSON or XML and MetadataValidator to check the normalized data using Ajv and the JSON Schemas in `metadata/schemas/`. The ExecutionEngine validates screen IDs, field references and data keys before navigating. It delegates each step to LocatorResolver and ActionExecutor. The executor obtains its handler from the ActionRegistry and forwards the resolved locator, parameters and execution context. Playwright provides step-level results and assertions.

### Run the Day 16–17 engine scenarios

```sh
npm run test:engine
npx playwright test -c playwright.engine.config.ts --headed -g "XML metadata"
```

The XML samples mirror the JSON customer scenario. In XML, use `<field name="..." type="..." locator="..."/>` inside `<fields>`, `<step field="..." action="..." dataKey="..."/>` inside `<steps>`, and `<entry key="..." value="..."/>` inside `<testData>`. Both formats use the same runtime validation and execution engine.

Changing a locator, action sequence or test data requires an edit to the relevant metadata file. Schema validation rejects invalid field types, unknown actions and missing values before the first UI interaction. Empty strings are valid test data for testing mandatory application fields.

### Day 18–19: dynamic locators and action registry

The two `customer-actions` screen and scenario samples use CSS, XPath, accessible role, label, visible text, placeholder and test ID locator strategies. Existing string locators remain valid. New structured examples:

```json
{ "type": "button", "locator": { "type": "role", "value": "button", "name": "Save", "exact": true } }
```

```xml
<field name="saveButton" type="button">
  <locator type="role" value="button" name="Save" exact="true"/>
</field>
```

The registry dispatches `fill`, `select`, `click`, `check`, `uncheck`, `press`, `verifyText`, `verifyValue`, `retainValue`, `waitForState`, `verifyVisible` and `verifyEnabled`. Value-based actions require a `dataKey`, `retainValue` requires `retainAs`, and `waitForState` requires `state`. Steps may specify a timeout in milliseconds. Each execution gets its own retained-data context unless an explicit context is supplied.

The locator strategies are selected using metadata. The action registry encapsulates handler selection, and dependency injection allows callers to register replacement handlers for supported actions without modifying the engine. The tests demonstrate a custom verification handler and independent scenario contexts.

Watch the dynamic flow in Chromium:

```sh
npx playwright test -c playwright.engine.config.ts --headed -g "Day 18 dynamic locators"
```

### Days 20–25: workflows and database

`workflows/customer-order.json` runs the customer registration and order screens sequentially with a shared execution context. `variableKey` reads a previously retained value. An optional `when` condition compares a data or retained value using `equals` or `notEquals`. Conditional skips and failures are recorded in the execution report, including duration and a best-effort screenshot on failure.

```sh
npx playwright test -c playwright.engine.config.ts --headed -g "Day 20 business workflow"
npm run db:seed
npx playwright test -c playwright.engine.config.ts -g "Day 25 database metadata"
```

The database requires Node.js 22.13 or later (Node 24 recommended). `npm run db:seed` creates `var/metaflow.sqlite` and populates the scenario catalog from the existing metadata. `METAFLOW_DB_PATH` can point to a separate database file. The regression suite uses isolated in-memory databases. The SQL-backed catalog loads the screen, scenario and test-data documents using a parameterized JOIN and validates them before the engine executes a browser test.

`sql/schema.sql` defines normalized customers, orders and metadata tables. `sql/learning-queries.sql` demonstrates SQL queries, grouping, CTEs, window functions, transactions and indexes. `sql/sqlserver/metadata-procedures.sql` is an optional SQL Server learning example of a stored procedure and `FOR JSON PATH`; the runnable local database uses SQLite and does not require a SQL Server installation.

The current database tests validate the business repository and exercise metadata-driven UI execution from database records. API-backed persistence and integrated UI/API/database checks are the next milestone.

The demo application uses synthetic data and runs locally. Authentication credentials in the demo are fictional. Generated reports, screenshots, downloads and storage state are gitignored.
