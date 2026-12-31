# MetaFlow 2.0 – AI-Powered Quality Engineering Platform

**AI-assisted, metadata-driven UI, API, SQL and quality engineering automation.**

MetaFlow is a TypeScript and Playwright automation framework with a web dashboard for executing browser, REST API and SQL Server tests. It combines reusable metadata-driven scenarios, a local Ollama LLM, Model Context Protocol (MCP) tools, and developer-focused execution analytics.

[![Regression](https://github.com/chatrathisaisurya92/MetaFlow/actions/workflows/test.yml/badge.svg)](https://github.com/chatrathisaisurya92/MetaFlow/actions/workflows/test.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6)
![Playwright](https://img.shields.io/badge/Playwright-testing-237A42)
![Ollama](https://img.shields.io/badge/Ollama-local%20LLM-333333)
![MCP](https://img.shields.io/badge/MCP-stdio-6B46C1)

[Quick start](#quick-start) · [AI and MCP](#ai-and-mcp) · [Architecture](#architecture) · [Screenshots](docs/screenshots/README.md) · [User guide (PDF)](docs/MetaFlow-User-Guide.pdf) · [Interview guide (PDF)](docs/MetaFlow-Project-Explanation-Interview.pdf)

![MetaFlow 2.0 dashboard with run analytics, quality checks and the updated workspace navigation](docs/screenshots/v2-dashboard.png)

*MetaFlow 2.0 dashboard captured after real local quality checks and cross-browser test executions.*

## New in MetaFlow 2.0

The new workspace extends browser, API and SQL testing with executable AI-generated test drafts, reviewed locator recovery suggestions, Chromium/Firefox/WebKit suites, bounded native and k6 performance checks, API contract validation, pixel-level visual regression, axe-core accessibility audits, retrieval-augmented failure analysis, Jira defect drafts, recurring schedules and Docker deployment.

[MetaFlow 2.0 setup and workflow guide](docs/MetaFlow-2.0-Guide.md) · [Complete user guide (PDF)](docs/MetaFlow-User-Guide.pdf) · [Interview guide (PDF)](docs/MetaFlow-Project-Explanation-Interview.pdf) · [2.0 screenshot gallery](docs/screenshots/MetaFlow-2.0.md)

![MetaFlow 2.0 performance module with real k6 and native load results](docs/screenshots/v2-performance.png)

## What MetaFlow covers

| Capability | Implementation |
| --- | --- |
| Browser automation | Playwright Chromium, headed/headless mode, reusable locators and actions, workflow execution, isolation and parallel tests |
| API testing | HTTP requests, status codes, response checks and negative cases |
| Database testing | SQL Server Express signup, login, role and session verification; SQLite metadata and run history |
| AI assistance | Local Ollama natural-language planning, prefilled prompts and failure analysis using recorded evidence |
| MCP integration | Real stdio client/server integration with scenario discovery, execution and report retrieval |
| Developer analytics | Run pass rate, daily trends, P95 timing, HTTP/navigation measurements, failure categories, slow steps and historical timing baselines |
| Access control | Signup/login, administrator-only role management, salted password hashes and hashed session tokens |
| CI and evidence | GitHub Actions regression, Playwright reports, screenshots, traces, CSV and JSON exports |

The seeded dashboard exposes **18 individual scenarios and 22 testing skills**, including four target-specific regression skills. Approved generated cases expand the catalog.

## Established product walkthrough (1.x captures)

### AI Assistant

Search skills by target and test type, prefill a prompt, run an approved scenario directly, or ask the local model to interpret a custom request. Browser skills support visible and background execution. API and SQL skills automatically disable the browser selector.

![AI Assistant with testing skill cards, editable Toolshop prompt and headed mode](docs/screenshots/ai-assistant.png)

### BI-style reporting and developer investigation

Reports combine execution history with step-level timing and evidence. Filter by period, target, scenario and run status. Inspect failure messages, expected versus actual HTTP status, SQL verification, slow steps and comparable historical measurements. Use **Diagnose** for run details and **Analyze with AI** for suggested investigation steps.

![BI reports showing real scenario execution metrics and timing](docs/screenshots/bi-reports.png)

![Example failure diagnostics and slow-step analysis using synthetic demonstration data](docs/screenshots/failure-diagnostics-sample.png)

*The failure diagnostics screenshot uses a controlled synthetic dataset to demonstrate the report categories. Measured run latency supports investigation of potential performance issues; root-cause confirmation requires further evidence.*

See the [complete screenshot gallery](docs/screenshots/README.md) for sign-in, administration, Quick Test, Test Cases, API results, SQL results and developer diagnostics.

## Test coverage

| Target | Covered workflows |
| --- | --- |
| Local MetaFlow demo | Customer registration, metadata-driven workflows, orders and local regression |
| [Toolshop](https://practicesoftwaretesting.com/) | Product search, cart validation, registration/login, invalid login, checkout review and product APIs (TS001–TS006) |
| [Automation Exercise](https://www.automationexercise.com/) | Search, cart totals, registration/login, invalid login, checkout review and product/search APIs (AE001–AE006) |
| SQL Server | Signup/duplicate and invalid signup, login/session/logout, admin access and role verification (DB001–DB003) |

Public practice-site tests use synthetic accounts and stop at checkout review or payment options. SQL Server automation uses isolated test databases so results can be inspected in SSMS.

## Architecture

```mermaid
flowchart TD
    UI["Dashboard / AI Assistant"] --> API["Express API"]
    API --> ASSISTANT["Automation assistant"]
    ASSISTANT -->|"Natural language"| LLM["Ollama local LLM"]
    LLM --> PLAN["Validated scenario plan"]
    PLAN --> MCP["MCP stdio client / server"]
    ASSISTANT -->|"Direct skill"| MCP
    MCP --> API
    API --> RUN["Run service and scenario dispatcher"]
    META["JSON / XML metadata and SQLite catalog"] --> RUN
    RUN --> BROWSER["Playwright browser runner"]
    RUN --> HTTP["HTTP API runner"]
    RUN --> SQL["SQL Server scenario runner"]
    API --> ACCOUNTS["Account repository"]
    ACCOUNTS --> DB["SQL Server Express / SQLite"]
    BROWSER --> EVIDENCE["Execution report and artifacts"]
    HTTP --> EVIDENCE
    SQL --> EVIDENCE
    EVIDENCE --> STORE["SQLite run history"]
    STORE --> API
```

| Layer | Source |
| --- | --- |
| Dashboard, reporting and skills UI | [dashboard/](dashboard/) |
| REST API, authentication and queued runs | [src/api/](src/api/) |
| Ollama planning and MCP client | [src/ai/assistant.ts](src/ai/assistant.ts) |
| MCP server and tool contracts | [src/mcp/server.ts](src/mcp/server.ts) |
| Metadata schemas and test definitions | [metadata/](metadata/), [scenarios/](scenarios/), [test-data/](test-data/) |
| Metadata validation and execution | [src/engine/](src/engine/), [src/actions/](src/actions/) |
| Database stores and SQL scripts | [src/db/](src/db/), [sql/](sql/) |
| Automated suites and CI | [tests/](tests/), [.github/workflows/test.yml](.github/workflows/test.yml) |

## Quick start

Requirements include Node.js 24, npm and Chromium. SQL Server Express is required for the SQL Server integration. Ollama is optional for direct skill execution and required for natural-language planning and AI analysis.

```bash
git clone https://github.com/chatrathisaisurya92/MetaFlow.git
cd MetaFlow
npm ci
npx playwright install chromium firefox webkit
npm run start
```

Open [http://127.0.0.1:4180](http://127.0.0.1:4180), create an account and sign in. The first registered account becomes the administrator.

Windows defaults to SQL Server Express (localhost\SQLEXPRESS) with Windows Authentication and creates MetaFlowDB on startup. To launch using portable SQLite account storage in PowerShell:

```powershell
$env:METAFLOW_ACCOUNT_DB = 'sqlite'
npm.cmd run start
```

The SQL Server testing target still requires a running SQL Server instance and permission to create isolated databases. See the [user guide](docs/MetaFlow-User-Guide.pdf) for complete configuration.

## AI and MCP

Install and start Ollama locally and make the configured model available.

```bash
ollama pull qwen2.5:3b
ollama list
```

Open **AI Assistant** and try the following prompts.

| Prompt | Scenario |
| --- | --- |
| Run Toolshop checkout | TS005 |
| Run Automation Exercise API testing | AE006 |
| Run SQL Server signup and verify database | DB001 |
| Run SQL Server login and verify session and login history | DB002 |
| Run SQL Server admin access and verify roles | DB003 |

**Run selected skill** invokes MCP directly with a known scenario ID. **Ask assistant** uses Ollama structured output to select a permitted action from the catalog, then calls MCP. **Analyze with AI** retrieves the recorded report and asks the model for evidence-based explanations.

For external MCP clients, start MetaFlow then use npm run --silent mcp as the stdio command in the project directory. Configure METAFLOW_BASE_URL and, when enabled, the matching METAFLOW_API_TOKEN. Tools include list_scenarios, start_run, list_runs, get_run and rerun. Detailed configuration and security boundaries are documented in the [implementation reference](docs/Implementation-Reference.md).

## Running tests

| Command | Suite |
| --- | --- |
| npm run test:all | Typecheck and portable local regression suites |
| npm run test:engine | Metadata-driven engine and workflow tests |
| npm run test:auth | Browser authentication |
| npm run test:parallel | Parallel execution |
| npm run test:api | REST API, MCP and AI integration |
| npm run test:external | Live public website and API scenarios |

To watch the external browser suite:

```bash
npm run test:external -- --headed
```

To open the engine HTML report:

```bash
npx playwright show-report engine-report
```

The CI regression includes local quality-engineering checks and cross-browser executions and is independent of live public websites, SQL Server and the local Ollama model. The API suite uses an injected test model with real MCP calls. Run live external, SQL and Ollama scenarios from the dashboard for integration demonstrations.

## Documentation and interview preparation

| Document | Purpose |
| --- | --- |
| [MetaFlow 2.0 guide (PDF)](docs/MetaFlow-2.0-Guide.pdf) | Seven-page practical and technical supplement with current screenshots |
| [MetaFlow 2.0 guide](docs/MetaFlow-2.0-Guide.md) | New quality tooling, suites, scheduling, RAG, Jira, Docker and configuration |
| [MetaFlow User Guide (PDF)](docs/MetaFlow-User-Guide.pdf) | 55-page complete 2.0 user manual covering all 17 modules, execution, API/SQL tests, AI, quality engineering and troubleshooting |
| [Project Explanation & Interview Preparation (PDF)](docs/MetaFlow-Project-Explanation-Interview.pdf) | 50-page complete 2.0 technical explanation with architecture, module internals, Ollama/MCP/RAG and 60+ interview questions |
| [Screenshot gallery](docs/screenshots/README.md) | Current UI and execution evidence |
| [Implementation reference](docs/Implementation-Reference.md) | Full development milestones, technical examples and detailed commands |
| [Interview preparation notes](docs/Interview-Preparation.md) | Interview questions and demonstration checklist |
| [Postman collection](docs/MetaFlow.postman_collection.json) | Manual API testing requests |

For a short interview demonstration, start with the dashboard, run a browser skill in headed mode, execute a SQL login skill and verify its isolated database in SSMS, then show the Reports module and explain MCP and Ollama's roles. Use the interview PDF for a detailed walkthrough.
