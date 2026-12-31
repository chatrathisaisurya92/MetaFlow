# MetaFlow 2.0 – Quality Engineering Platform

[Project overview](../README.md) · [Complete 55-page user guide (PDF)](MetaFlow-User-Guide.pdf) · [Complete 50-page interview guide (PDF)](MetaFlow-Project-Explanation-Interview.pdf) · [Seven-page quick-reference PDF](MetaFlow-2.0-Guide.pdf)

MetaFlow 2.0 extends the existing metadata-driven browser, API and SQL Server framework with quality engineering tools and a dedicated operations workspace. The existing login, role management, AI skill library, execution history and BI reports remain available.

## Install and launch

Use Node.js 24, install the package dependencies, and install all supported Playwright browsers.

```powershell
npm.cmd ci
npx.cmd playwright install chromium firefox webkit
npm.cmd run start
```

Open http://127.0.0.1:4180 and sign in. On Windows, the account repository defaults to SQL Server Express. Set METAFLOW_ACCOUNT_DB=sqlite in the environment for portable demo authentication. SQL scenarios independently require SQL Server Express and database creation permission. Set METAFLOW_OLLAMA_URL and METAFLOW_OLLAMA_MODEL to the configured Ollama instance and model (default http://127.0.0.1:11434 and qwen2.5:3b). The model must be installed and available for AI planning, generation, and generative analysis. Set METAFLOW_OLLAMA_NUM_GPU=0 to use CPU-only inference if GPU offload fails. A recorded-run analysis can return a clearly marked evidence-only summary if Ollama is unavailable.

## Workspace modules

| Module | Workflow |
| --- | --- |
| Dashboard | Existing run analytics plus quality job counts |
| Quick Test | Select target, scenario, browser engine and execution mode |
| AI Assistant | Catalog skills, prefilled quality prompts, MCP execution, evidence-based analysis |
| Test Case Generator | Select an independent local screen template, enter a requirement, review the generated steps and approve |
| Test Cases | Registered metadata scenarios and approved generated cases |
| Test Suites | Save ordered scenario selections and browser matrix; run the suite |
| Test Results | Inspect existing runs, step evidence, browser engine, trace and locator suggestions |
| API Testing | Validate status and OpenAPI-compatible JSON response schemas |
| Database Testing | Execute DB001–DB003 and inspect SQL Server verification |
| Performance Testing | Run native HTTP load or k6; view throughput, timing and thresholds |
| Visual Testing | Capture approved baseline, compare current image, inspect diff |
| Accessibility | Run axe-core on a selected target and inspect violations |
| Defect Management | Generate evidence-based draft; configured admin can create a Jira issue after review |
| Knowledge Base | Save requirements, defects and notes, retrieve matching evidence |
| Schedules | Enable or pause recurring test-suite execution |
| Reports | BI execution diagnostics, browser-specific baselines, quality check summary and CSV, CSV/JSON and print |
| Administration | Existing user and role management |

## AI test generation and locator recovery

The generation service sends requirements, existing local screen metadata, the registered action vocabulary, example steps, data keys and retrieved context to Ollama. Structured JSON is parsed and checked against the metadata validator. Generated cases must include assertions and reference an approved local template. A draft is stored for review; approval registers the case in the existing SQLite scenario catalog. No generated JavaScript or arbitrary URLs are executed. Test Cases and the AI skill catalog expose approved additions.

When an existing scenario fails, MetaFlow checks whether the original locator has zero matches. It proposes exact label, text, placeholder or test ID alternatives only when the actual page contains one visible compatible element. Suggestions appear in Test Results and Reports. The failed step remains failed until a human reviews and changes the metadata, avoiding an accidental action against a different control.

## Cross-browser testing

Quick Test exposes Chromium, Firefox and WebKit selectors. AI Assistant supports the same selection for UI scenarios. API and SQL scenarios run without browser launch. Test Suites groups scenarios for one selected website and creates a separate queued run per selected browser. Local business workflow dependencies are retained. Headed mode uses slower visible actions; Reports separates timing baselines by browser and mode.

## API contract testing

Choose MetaFlow health, Toolshop product catalog or Automation Exercise product catalog. Set the expected HTTP status. Built-in response schemas follow OpenAPI-compatible JSON Schema; paste a custom JSON Schema for the selected endpoint if needed. AJV validates the actual response and reports schema errors independently of HTTP status. This feature validates response bodies and status codes on the allowlisted endpoints. For complete public API workflows, use the existing API scenarios.

## Performance

The native load runner sends concurrent GET requests to the local MetaFlow health endpoint. Configure up to 100 requests, five concurrent workers and a P95 threshold. Results include request count, failures, mean latency, P95 and throughput. k6 uses the same bounded configuration through performance/local-health.js and returns its actual summary JSON.

Install Grafana k6 and ensure k6 is on PATH or set METAFLOW_K6_EXECUTABLE to the executable path. Native mode is usable without k6. Load tests are intentionally limited to the local health endpoint; they do not send repeated requests to the public practice websites. Use these measurements to verify a controlled local baseline. An application-wide load/stress strategy requires a dedicated environment and approved workloads.

## Visual and accessibility testing

Select a page and browser. Visual tests use a fixed 1280×800 viewport, UTC timezone, disabled animations and hidden caret. Click Capture baseline and confirm to create or replace the baseline for that target/browser. Click Compare screenshot. The PNG comparator calculates changed-pixel percentage (per-channel tolerance 24) versus the selected threshold and stores baseline, current and highlighted diff images. Dynamic public pages may produce legitimate changes requiring review.

Accessibility scans use axe-core with WCAG 2.0 and 2.1 A/AA rule tags. The report includes violated rules, impact, help URL, affected selectors, failure descriptions, passed rules and manual review counts. A passing automated scan is not a full accessibility certification.

## Knowledge retrieval and AI analysis

Save synthetic requirements, known defect notes or testing guidance in Knowledge Base. Search returns up to five relevant entries ranked by token overlap, including recent failed-run evidence. MetaFlow uses retrieval-augmented generation with this transparent lexical retrieval approach (no external vector database or embedding service). AI test generation and run analysis receive retrieved notes as context; the assistant is directed to distinguish previous notes from current observed evidence and identify sources.

The existing assistant invokes real MCP tools for scenario execution and analysis. Additional quality prompt examples:
- Run performance test
- Run k6 performance test
- Validate API contract
- Run accessibility scan
- Run visual regression test (requires an approved baseline)

These explicit quality intents are mapped to allowlisted MCP quality checks. Use dedicated modules for custom thresholds, target configuration and baseline approval. The model-based planning remains available for standard scenario requests.

## Defect management and Jira

Select a failed run and inspect its generated defect draft, including run ID, target, browser and failed-step evidence. Copy the draft or create a real Jira Cloud issue after confirmation with an administrator account. Configure environment variables without adding credentials to source control.

| Variable | Purpose |
| --- | --- |
| METAFLOW_JIRA_URL | Jira HTTPS base URL |
| METAFLOW_JIRA_PROJECT | Project key |
| METAFLOW_JIRA_EMAIL | Jira account email |
| METAFLOW_JIRA_TOKEN | API token |
| METAFLOW_JIRA_ISSUE_TYPE | Issue type, defaults to Bug |

The connector sends the reviewed defect using Jira REST API v3. The issue key and link are stored against the original run. The integration requires a reachable Jira instance and valid credentials. The local draft feature works without a configured Jira account.

## Scheduling

Create a Test Suite, then open Schedules and select the suite plus an interval from one minute to seven days. The schedule persists in SQLite. The running service checks due schedules approximately every 15 seconds; overlapping active runs from the same schedule are skipped until the next interval; each due trigger submits the suite and records the created run IDs. Pause the schedule to stop future submissions. Restart recovery advances a due schedule without replaying every missed interval. MetaFlow must be running to execute schedules.

## Deployment

The Dockerfile installs MetaFlow dependencies and all three browser engines. Use:

```sh
docker compose up --build
```

The Compose configuration exposes port 4180 only on host loopback and persists the database and artifacts in named volumes. It defaults to SQLite account storage, and the Ollama URL points to the host (ensure the host service permits access). Docker's Linux container does not run the Windows SQL Server PowerShell bridge, so execute native SQL Server scenarios from Windows. k6 and Jira connectivity require separate configuration.

## Additional API and MCP interface

All quality endpoints require authentication. Quality jobs are queued and stored in SQLite, with image/JSON artifacts stored under artifacts/quality by default.

| HTTP endpoint | Purpose |
| --- | --- |
| GET /api/quality/jobs | List quality check results |
| POST /api/quality/jobs | Queue performance, contract, visual or accessibility check |
| GET /api/quality/jobs/{id} | Retrieve the result |
| POST /api/quality/drafts | Generate a local metadata draft |
| POST /api/quality/drafts/{id}/approve | Register validated draft |
| GET/POST /api/quality/suites | List/create suites |
| POST /api/quality/suites/{id}/run | Queue matrix runs |
| GET/POST /api/quality/schedules | List/create schedules |
| PATCH /api/quality/schedules/{id} | Pause/resume |
| GET/POST /api/quality/knowledge | List/add project knowledge |
| POST /api/quality/retrieve | Retrieve relevant context |
| GET /api/quality/defects/{runId} | Review failed-run defect draft |
| POST /api/admin/quality/jira | Create Jira issue after explicit review |

The MCP server exposes quality_jobs, quality_check, quality_job, retrieve_knowledge, list_test_suites, run_test_suite and prepare_defect in addition to the existing scenario and run tools.

## Verification

Run npm run test:all with all three Playwright browsers installed. Quality API regression tests exercise real local contract validation including a negative schema, native load, axe scan, screenshot baseline/comparison, persistent suite and schedule data, reviewed generated metadata using a deterministic test model, locator suggestion checks and real Chromium/Firefox/WebKit executions. Live external practice websites, Ollama, SQL Server, Jira, k6 and Docker have independent environment dependencies.

### Live demonstration results

- Ollama Qwen2.5:3b generated a validated five-step positive customer registration scenario using CPU inference; the approved test passed.
- TC001 passed in Chromium, Firefox and WebKit.
- Local API response contract passed; axe-core found no violations in the selected local customer page.
- The visual baseline matched with 0.000% changed pixels.
- Actual k6 execution completed 20 local health requests with two concurrent workers and zero HTTP failures, with an observed P95 of 16.6 ms on the demonstration machine.
- A one-minute persisted schedule fired and passed a browser run, then was paused.
- An intentional failed assertion produced a real defect draft. Jira issue creation requires configured credentials. Docker build and health smoke are part of GitHub Actions.

The initial live LLM failure-analysis request timed out during simultaneous local regression activity. After the regression completed, a CPU-only Qwen2.5:3b retry through MCP get_run succeeded, identified the missing confirmation text and suggested checking the status update. The assistant also provides a verified, explicitly marked evidence-only fallback when the model request fails. Model hypotheses require developer verification.

Regression verification completed 48 distinct test cases across the base, metadata engine, authentication, parallel and API suites. Two API tests initially timed out while the model and browsers were running in parallel; both passed in the final targeted rerun, along with all five new quality regression tests.
