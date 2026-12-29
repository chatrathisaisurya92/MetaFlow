# MetaFlow — Version 1.0.0 (Day 42 project milestone)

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

## Days 26–34: API, dashboard and regression management

Run `npm run start`, then open `http://127.0.0.1:4180`. The server seeds the metadata catalog, serves the local dashboard and binds to loopback. Sign in to the Dashboard and open Quick Test to select a scenario or start a full regression. The order scenario automatically includes the customer prerequisite. Status and step reports are persisted in SQLite. Open Test Results and select View to inspect steps and download traces or failure screenshots. Rerun executes failed scenarios, or the original selection when nothing failed, and links the previous run for comparison.

Use the Browser mode selector to choose **Headless (background)** or **Headed (visible browser)** before starting a quick run or full regression. Headed runs slow down browser actions slightly for easier viewing, then close the browser at completion. Reruns preserve the original browser mode. API callers may send `browserMode: "headed"`; omitted mode defaults to headless.

Run `npm run test:api` for REST authentication, API CRUD, browser-to-API-to-database verification and dashboard execution history. The suite uses a separate SQLite database and a test token. `npm run test:all` also runs all existing UI suites. The `demo/persist-customer.html` form exercises a real API-backed customer submission.

Import `docs/MetaFlow.postman_collection.json` into Postman for manual API practice. Set its `baseUrl` and optional `token` variables, then run Health, List scenarios, Quick run and Run details.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| GET | `/api/scenarios` | Scenario catalog |
| POST | `/api/runs` | Queue `{ "mode": "quick", "scenarioId": "TC001" }` or `{ "mode": "full" }` |
| GET | `/api/runs` | Execution history |
| GET | `/api/runs/:id` | Run report and artifact references |
| POST | `/api/runs/:id/rerun` | Rerun previous failures or selection |
| GET/POST | `/api/customers`, `/api/orders` | POST creates records; GET with an ID retrieves them |

Set `METAFLOW_PORT`, `METAFLOW_DB_PATH`, and optionally `METAFLOW_API_TOKEN` in the process environment. For example, in PowerShell use `$env:METAFLOW_API_TOKEN = 'your-local-token'` before starting. Use that token as a bearer credential for trusted API or MCP clients. The dashboard uses account sign-in. The server starts on localhost and is intended for a personal demonstration environment. Keep secrets and generated database/artifact files outside Git. Open a downloaded trace using `npx playwright show-trace path/to/trace.zip`. GitHub Actions runs the regression suite on pushes and pull requests.

The demo application uses synthetic data and runs locally. Authentication credentials in the demo are fictional. Generated reports, screenshots, downloads and storage state are gitignored.

## Days 35–42: MCP, architecture and interview practice

Start the API with `npm run start` and then configure a compatible MCP client to launch `npm run --silent mcp` via stdio in the project directory. Direct Node clients can run `node node_modules/tsx/dist/cli.mjs src/mcp/server.ts`. The server uses `METAFLOW_BASE_URL` (defaults to `http://127.0.0.1:4180`) and `METAFLOW_API_TOKEN` (configure the same value on the API server and standalone MCP client). Dashboard AI uses an internal scoped credential automatically.

Tools are `list_scenarios`, `start_run`, `get_run`, and `rerun`. The catalog resource is `metaflow://scenarios`; the `analyze-run` prompt provides a structured investigation template. The API test suite verifies an actual stdio MCP client connection and automated run. The local MCP server requires no paid LLM or API key; using it with a compatible AI client is a separate client choice.

- [Practical user guide (PDF)](docs/MetaFlow-User-Guide.pdf) — current dashboard, AI skills, execution, BI reports, API/SQL and troubleshooting.
- [Technical project explanation and interview preparation (PDF)](docs/MetaFlow-Project-Explanation-Interview.pdf) — architecture, metadata engine, Ollama/MCP, SQL verification, reporting and interview questions.
- [Interview preparation and demonstration](docs/Interview-Preparation.md) — architecture, coding practice, testing theory, SQL/API and final mock interview checklist.

## AI assistant with local Ollama

Start Ollama and ensure `ollama list` includes `qwen2.5:3b` (or set `METAFLOW_OLLAMA_MODEL` to another installed model). Start MetaFlow normally and open **AI Assistant** and enter a natural-language request in the prompt editor. Examples: `Run customer registration`, `Run the full regression`, `Analyze the latest failed run`. The assistant uses an Ollama structured-output plan to select a permitted action and a real MCP stdio client to call `list_scenarios`, `start_run`, `list_runs` and `get_run`. The AI Assistant has its own **AI browser mode** selector. Choose Headed for visible browser execution or Headless for background execution. API and SQL Server skills automatically disable browser mode. After a run finishes, open Test Results, select View and choose **Analyze with AI** to send its recorded step evidence to the local model. Analysis distinguishes reported failures from suggested causes and does not execute a new run.

Configuration: `METAFLOW_OLLAMA_URL` defaults to `http://127.0.0.1:11434`; `METAFLOW_OLLAMA_MODEL` defaults to `qwen2.5:3b`. No external API key is required. Model loading and generation can take time on CPU. The automated test suite uses an injected test model with real MCP calls; the dashboard uses the configured Ollama model.

## Public practice websites

Select **Website** in Quick Test to choose the local demo, [Toolshop](https://practicesoftwaretesting.com/) or [Automation Exercise](https://www.automationexercise.com/). Quick run uses the chosen scenario; full regression executes only the selected website's catalog. In AI Assistant, choose its separate testing target. A website explicitly named in the prompt takes precedence. Examples:

- `Run Toolshop hammer add to cart and verify total` (TS002).
- `Run Automation Exercise Blue Top search` (AE001).
- `Run the full regression` after selecting a website.

| Scenario | Website | Workflow |
| --- | --- | --- |
| TS001 | Toolshop | Search hammer and verify the product |
| TS002 | Toolshop | Search hammer, add one item, verify item, quantity and cart total |
| TS003 | Toolshop | Register a synthetic account and verify successful login |
| TS004 | Toolshop | Reject invalid login credentials |
| TS005 | Toolshop | Register, sign in, add product, complete billing and reach payment options |
| TS006 | Toolshop | Public API product catalog and hammer search checks |
| AE001 | Automation Exercise | Search Blue Top and verify results |
| AE002 | Automation Exercise | Search Blue Top, add one item and verify cart total |
| AE003 | Automation Exercise | Register, log out, log in and delete the synthetic account |
| AE004 | Automation Exercise | Reject invalid login credentials |
| AE005 | Automation Exercise | Register, sign in, verify delivery address and checkout total, delete the test account |
| AE006 | Automation Exercise | Product catalog, search API and missing-parameter negative check |

The public-site suite uses session-local carts, unique synthetic test emails and checkout review/payment screens without submitting an order or payment. Automation Exercise deletes generated accounts on successful flows and attempts documented API cleanup after a failure. Toolshop test accounts are synthetic and remain in the shared demo if no supported customer deletion is available. Prices are expected values recorded in metadata and may change when the practice websites update. Each public UI scenario uses a fresh browser context. API-only scenarios use Playwright HTTP requests and report the HTTP status, expected API response code, and record checks in the same run history. Run `npm run test:external` for live verification or append `-- --headed` to watch UI steps. The standard local regression suite and CI remain independent of public site availability. API clients can pass `website: "toolshop"` or `website: "automation-exercise"` to `/api/runs`; the default remains `local`. The internal API token is not attached to external browser contexts.

Natural-language examples: `Run Toolshop registration and login`, `Run Automation Exercise invalid login`, `Run Toolshop checkout`, `Run Automation Exercise API testing`. Catalog references: [Automation Exercise test cases](https://www.automationexercise.com/test_cases), [Automation Exercise API list](https://www.automationexercise.com/api_list), [Toolshop Swagger API](https://api.practicesoftwaretesting.com/api/documentation).


## MetaFlow accounts and administration

Start the server (`npm run start`) and open `http://127.0.0.1:4180`. Click **Create account** and enter your name, email and a password of at least eight characters. The first registered account becomes the administrator. Every subsequent signup creates a regular user. Sign in with the email and password you registered; sign out from the header when finished.

An administrator can view registered users and promote or demote other accounts in **Administration → User management**. Regular users can execute the shared website scenarios, use the AI assistant and view shared run history. Admin routes reject regular accounts even when called directly. The last administrator cannot be demoted. On Windows, the server defaults to SQL Server Express (`localhost\SQLEXPRESS`) using Windows Authentication. It creates `MetaFlowDB` and the `dbo.users`, `dbo.user_sessions`, and `dbo.login_history` tables on startup. The original SQLite account records are imported once, preserving account IDs, roles and password hashes. Sign in again after migration; sessions are issued by SQL Server. Passwords are salted and hashed with scrypt, sessions are stored as token hashes and expire after eight hours. The dashboard uses an HTTP-only, same-site cookie. No account secrets belong in Git.

### Test login and permissions through the API (PowerShell)

Run the API and use a fresh local database if you want the signup example to create the first administrator. Use your own test email and password.

```powershell
$base = 'http://127.0.0.1:4180/api'
$body = @{name='QA Admin'; email='qa-admin@example.test'; password='ChangeMe123!'} | ConvertTo-Json
Invoke-RestMethod "$base/auth/signup" -Method Post -ContentType 'application/json' -Body $body -SessionVariable signup
$credentials = @{email='qa-admin@example.test'; password='ChangeMe123!'} | ConvertTo-Json
Invoke-RestMethod "$base/auth/login" -Method Post -ContentType 'application/json' -Body $credentials -SessionVariable session
Invoke-RestMethod "$base/auth/me" -WebSession $session
Invoke-RestMethod "$base/scenarios" -WebSession $session
Invoke-RestMethod "$base/admin/users" -WebSession $session
Invoke-RestMethod "$base/auth/logout" -Method Post -WebSession $session
```

`POST /api/auth/signup` returns 201, `POST /api/auth/login` returns 200 on success or 401 for invalid credentials, and `GET /api/auth/me` returns the authenticated account without its password hash. `GET /api/admin/users` and `PATCH /api/admin/users/:id/role` (body `{"role":"admin"}` or `{"role":"user"}`) require administrator access. Without an account session or configured service token, protected APIs return 401; an authenticated regular user receives 403 on admin endpoints. Import the Postman collection for equivalent requests; keep its local cookie jar enabled. A configured bearer API token is a trusted administrator-level credential for external clients. Do not share it. The local demo binds to loopback.

Run `npm run test:api` to verify signup, login, duplicate accounts, session revocation, permission enforcement, SQLite test database persistence, dashboard automation and MCP integration.


### SQL Server Express account persistence and SSMS testing

On Windows, run `npm.cmd run start` using the same Windows account you use to connect to SQLEXPRESS in SSMS. No database password is required. The API creates `MetaFlowDB` and the account tables when it starts. Metadata, customer/order demo data and automation run results continue to use SQLite. A successful signup or login creates a session and a row in `dbo.login_history`; `dbo.users.last_login_at` records the latest successful authentication. Logout removes the active session. Password and session values are hashed. Login history captures successful authentication, not failed password attempts.

Optional configuration before startup:

```powershell
$env:METAFLOW_ACCOUNT_DB = 'sqlserver'
$env:METAFLOW_SQLSERVER_INSTANCE = 'localhost\SQLEXPRESS'
$env:METAFLOW_SQLSERVER_DATABASE = 'MetaFlowDB'
npm.cmd run start
```

`METAFLOW_ACCOUNT_DB=sqlite` selects the portable account backend for environments without SQL Server, including the automated local regression suite. SQL Server is the Windows default; connection or migration failures stop startup rather than silently using a different database. The SQL bridge uses Windows PowerShell and parameterized ADO.NET commands. `sql/sqlserver/accounts-schema.sql` is the idempotent schema and one-time migration used by the API startup. The bridge is local to the server and is not exposed as a SQL execution endpoint.

In SSMS, connect to `localhost\SQLEXPRESS` with Windows Authentication. Refresh **Databases**, expand `MetaFlowDB`, and run:

```sql
USE MetaFlowDB;
SELECT id, name, email, role, created_at, last_login_at FROM dbo.users;
SELECT id, name, email, role FROM dbo.users WHERE role = 'admin';
SELECT h.id, u.email, h.event_type, h.role, h.login_at
FROM dbo.login_history AS h JOIN dbo.users AS u ON u.id = h.user_id
ORDER BY h.login_at DESC;
SELECT u.email, s.created_at,
       DATEADD(SECOND, CONVERT(int, s.expires_at / 1000), CONVERT(datetime2, '1970-01-01')) AS expires_at_utc
FROM dbo.user_sessions AS s JOIN dbo.users AS u ON u.id = s.user_id;
```

The migration leaves legacy SQLite data available as a backup; the active SQL Server authentication database is authoritative. A previously registered administrator retains the role, so newly created accounts are regular users. Use the login and signup API requests in the Postman collection to create and verify records from SSMS.

For an isolated real SQL Server regression, start a fresh test instance in a separate PowerShell terminal (use a new test database name each run):

```powershell
$env:METAFLOW_SQLSERVER_DATABASE = 'MetaFlowDB_TestSmoke'
$env:METAFLOW_ACCOUNT_DB = 'sqlserver'
$env:METAFLOW_DB_PATH = ':memory:'
$env:METAFLOW_PORT = '4182'
npm.cmd run start
```

From another terminal, run `powershell.exe -NoProfile -File tests/sqlserver/accounts.ps1 -Database MetaFlowDB_TestSmoke`. This checks API signup, duplicate registration, login, logout, role enforcement and SQL Server data. The script requires an empty isolated test database; it does not change the real MetaFlowDB.

## SQL Server DB testing from the dashboard with AI and MCP

Open **AI Assistant**, filter SQL Server skills and use DB001, DB002, DB003 or the SQL Server full regression. For manual execution, open **Quick Test** and select **MetaFlow SQL Server DB Testing** from Website. Choose one scenario or click Full regression. These HTTP and database tests run without opening a browser; their step results include API status codes, SQL row and role checks and the isolated database name.

| Scenario | Live API and SQL checks |
|---|---|
| DB001 | First and regular account signup, duplicate and invalid registration, hashed password and stored account/signup history |
| DB002 | Successful and incorrect login, current account, login history, hashed active session, logout and revocation |
| DB003 | Anonymous and regular-user rejection, admin access, role promotion/demotion, direct SQL role verification |

Use natural language with Ask assistant, for example:

- `Run SQL Server signup and verify the user details in database`
- `Run SQL Server login and verify the session and login history`
- `Run SQL Server admin access and verify roles in database`
- `Run SQL Server signup login and admin access scenarios and verify the details in database`
- `Run all SQL Server tests`

The assistant uses Ollama to choose an approved scenario and MCP `start_run` to queue it. `list_scenarios` and `start_run` accept `website: "sqlserver"`. The run engine opens an isolated HTTP instance using the actual MetaFlow account API and a separate SQL Server database for each scenario. Synthetic signup data and fixed parameterized SQL assertions are generated by the runner; the AI receives only scenario definitions and test evidence. No arbitrary SQL execution is exposed to AI or MCP. The database connection uses the configured `METAFLOW_SQLSERVER_INSTANCE` Windows Authentication settings.

After the run completes, open **Test Results** and click **View** on the execution history row. Read the SQL verification steps and database name (for example `MetaFlowDB_TestRun_<run UUID without hyphens>_DB001`). Click **Analyze with AI** to ask Ollama for evidence-based analysis. Refresh Databases in SSMS, select the exact database name from the report, and execute:

```sql
SELECT id, name, email, role, created_at, last_login_at FROM dbo.users;
SELECT user_id, event_type, role, login_at FROM dbo.login_history ORDER BY id;
SELECT user_id, created_at, expires_at FROM dbo.user_sessions;
SELECT COUNT(*) AS hashed_accounts FROM dbo.users WHERE LEN(password_hash) = 161;
```

Passing scenarios close all test sessions and retain synthetic users and successful login history for SSMS inspection. Separate test databases are intentionally preserved for inspection and reruns create new databases. They are named with the `MetaFlowDB_TestRun_` prefix. The application account database `MetaFlowDB` continues to store actual user accounts and is excluded from automated authentication scenarios. These SQL Server scenarios need Windows, a running SQL Server instance and permission to create databases. The existing portable automated API regression remains SQLite-backed.


## Dashboard workspace modules

After sign-in, MetaFlow opens the Dashboard. Its metrics and charts are calculated from the persisted run history. Pass rate is passed runs divided by completed runs (passed plus failed). The daily trend groups completed runs by local completion date; queued and running runs are shown separately. Filter the dashboard by period and automation target.

- **Dashboard** — daily pass-rate chart, status distribution, total/passed/failed runs, quality by target and recent executions.
- **Quick Test** — manual scenario selection, quick/full regression and browser-mode selection. API/SQL scenarios use HTTP and database checks.
- **AI Assistant** — separate testing-skill library, editable prefilled prompts, direct MCP execution and Ollama-based natural-language planning and failure analysis.
- **Test Cases** — searchable scenario catalog, target filter, last recorded scenario result and Configure to open the selected scenario in Quick Test.
- **Test Results** — search and filter execution history, inspect detailed HTTP/SQL evidence and artifacts, rerun and analyze completed runs.
- **Reports** — period/target summaries, daily execution counts, CSV export, JSON run evidence, and print or save as PDF using the browser.
- **Administration** — available to administrators for user and role management.


### AI Assistant testing skills

The skill library is generated from the actual scenario catalog, including all 18 individual browser, API and SQL Server test cases plus four target-specific full regressions. Filter by test type, target or keywords such as login, negative, checkout or API. **Use prompt** fills the editable natural-language request. **Run** or **Run selected skill** sends the exact approved scenario to MCP `start_run` directly, without an LLM planning call. **Ask assistant** uses Ollama to interpret the editable prompt. **Analyze selected run** uses MCP `get_run` with recorded evidence.

The AI testing target and browser mode are independent of manual Quick Test. API-only and SQL Server skills disable browser mode, and browser-based skills restore the selected headed/headless preference. The server also enforces headless execution for API-only and SQL Server tests. Completed results are available in Test Results, including SQL database names, HTTP/SQL verification evidence and rerun actions.

### Developer diagnostic reports

Open **Reports** and filter by time period, target, run status or scenario. The report displays run pass rate, failure counts, daily average and P95 scenario execution times, target-level quality and timing, failure categories, slow steps, and HTTP/navigation measurements. Select **Diagnose** to inspect a run's queue wait, execution elapsed time, recorded failure messages, SQL database names, individual HTTP statuses and expected statuses, step durations and navigation timing. Use **Analyze with AI** for evidence-based explanations and suggested investigation steps.

For slow-step observations, set the threshold (default three seconds). The report also flags steps at least twice the previous median and at least 500 ms slower, with at least three prior successful measurements for the same action, field, scenario, target and browser mode. Up to the most recent 20 comparable successful observations form the baseline. P95 uses the 95th percentile of measured samples. A timing observation indicates measured automation latency; compare traces, HTTP timings, SQL evidence and server logs before attributing a root cause. Headed-mode action delays, waits and SQL bridge overhead can contribute to measured times.

New executions record initial browser navigation duration/HTTP status, browser navigation response-start and DOM ready timing when available, queue start time, and individual public API and SQL authentication HTTP request durations/statuses. Earlier run records remain readable with their existing step/scenario durations; unavailable measurements appear as a dash. Download the execution CSV, detailed step-evidence CSV (including failure evidence, timing and baseline), individual JSON report, or print/save the filtered report as PDF from the browser.
