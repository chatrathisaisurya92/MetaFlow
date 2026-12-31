# MetaFlow interview preparation — Days 35–42

For the complete MetaFlow 2.0 architecture, AI generation, Ollama/MCP/RAG, UI/API/SQL, quality engineering, reporting and expanded interview questions, read [MetaFlow Project Explanation & Interview Preparation (PDF)](MetaFlow-Project-Explanation-Interview.pdf).

## Framework design
- Explain why screen, scenario and test data are separate. Describe how JSON/XML schemas catch invalid references before opening the page.
- Explain strategy selection for seven locator types and registry dispatch for twelve actions. How would you add a new action? Update its contract/schema, register a handler, and exercise it with a focused test.
- Explain conditional steps, retained variables, and independent scenario contexts. Discuss why TC020 requires TC018.
- Explain how parallel Playwright workers isolate browser contexts, how retries differ from a rerun, and how traces support diagnosis.
- Draw the sequence: dashboard → Express API → SQLite catalog → validation → runner → Playwright → reports → run history.

## JavaScript, TypeScript and Playwright
| Question | Key points |
|---|---|
| Promise vs async/await? | Promise represents eventual settlement; async returns a Promise; await sequences asynchronous work; Promise.all combines independent operations. |
| Interface vs type? | Both describe structural types; interfaces support declaration merging; type aliases support unions and mapped types. |
| Why use auto-waiting locators? | Playwright checks actionability and retries assertions. Avoid arbitrary sleeps; wait for observable UI state. |
| What is test isolation? | Independent contexts, data, and state prevent order dependency between unrelated tests. |
| How do mocks help? | Simulate a controlled dependency for deterministic behavior; integration tests still exercise real boundaries. |

## SQL and API
- Write a JOIN of customers and orders, a grouped count, and a CTE with DENSE_RANK. Use sql/learning-queries.sql to practice.
- Explain primary keys, foreign keys, unique constraints, normalization, transaction rollback, and parameterized statements.
- Explain HTTP methods and statuses 200, 201, 202, 400, 401, 404 and 409. Demonstrate API create/read and cross-check with SQLite.
- A SQL Server procedure example lives in sql/sqlserver/metadata-procedures.sql. The current project uses SQLite for metadata and run history, SQL Server Express for Windows account/session persistence, and isolated SQL Server test databases for authentication verification.

## AI, MCP and tool calling
An LLM can reason about user requests and choose tools; MCP provides a protocol for clients to discover tools, read resources, and retrieve prompts. No model provider credentials are required by the local MCP server. The server exposes an explicit interface to the local automation API. Tool results are evidence; distinguish hypotheses from facts.

Practice prompts:
1. List the available scenarios. Explain which scenario is relevant to customer registration without starting a run.
2. Start a quick run of TC001, poll until terminal status, and summarize failures using step evidence.
3. For a failed run, retrieve its report, identify the first failed step, suggest a fix, and ask before rerunning.
4. Compare the prior run with a rerun and explain what was actually verified.

## Testing and career interview
- SDLC covers planning through maintenance; STLC concentrates on testing requirements, design, execution and closure. Agile uses incremental delivery and frequent feedback.
- Defect lifecycle example: new → triaged → assigned → fixed → retested → closed, with reopen when the issue persists.
- Compare Selenium and Playwright on browser support, locator strategies, auto-waiting and parallel execution. Discuss project tradeoffs.
- Coding practice: count passed/failed results from an array; find the first failed step; validate a JSON field; parameterize a SQL query; write a page object test.
- Managerial round: describe an incident using situation, task, action and result. Use a real experience; avoid invented metrics.

## Final mock demonstration and readiness
1. Start the dashboard and explain the architecture.
2. Run TC001 then full catalog and inspect the step report.
3. Demonstrate the workflow conditional skip and compare JSON/XML metadata.
4. Run the API suite and explain the actual SQLite persistence check.
5. Open a trace and explain debugging.
6. Show the MCP tools and explain why they make the automation callable by a client.
7. Present lessons learned and one improvement you would prioritize.

Self-assess each item using 0 = unable to explain, 1 = can explain with notes, 2 = can independently demonstrate. A score of 12/14 is a useful practice target, not a certification or hiring guarantee.
