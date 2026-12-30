import { chromium, firefox, webkit, type Page } from "playwright";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { MetadataStore } from "../db/metadata-store.js";
import { ExecutionEngine } from "../engine/execution-engine.js";
import { ExecutionFailure } from "../engine/execution-report.js";
import { ActionExecutor } from "../engine/action-executor.js";
import { LocatorResolver } from "../engine/locator-resolver.js";
import { RunStore, type Run, type BrowserMode, type BrowserEngine } from "./run-store.js";
import { websiteForUrl } from "../engine/websites.js";
import { isSqlServerScenario } from "../engine/sqlserver-scenarios.js";
import { runSqlServerScenario } from "../engine/sqlserver-scenario-runner.js";
import { runApiScenario } from "../engine/api-scenario-runner.js";

export class RunService {
    private queue = Promise.resolve();
    constructor(private readonly metadata: MetadataStore, public readonly runs: RunStore, private readonly baseURL: string,
        private readonly token?: string, private readonly artifacts = "artifacts/service-runs") {}

    submit(ids: string[], previousId?: string, browserMode: BrowserMode = "headless", browserEngine: BrowserEngine = "chromium"): Run {
        const scenarios = [...new Set(ids.flatMap(id => id === "TC020" ? ["TC018", id] : [id]))];
        const sites = new Set(scenarios.map(id => isSqlServerScenario(id) ? "sqlserver" as const : websiteForUrl(this.metadata.get(id).screen.url)));
        if (sites.size !== 1) throw new Error("Select scenarios for one website per run");
        const apiOnly = sites.has("sqlserver") || scenarios.every(id => this.metadata.get(id).scenario.apiChecks);
        const run = this.runs.create(scenarios, previousId, apiOnly ? "headless" : browserMode, [...sites][0], apiOnly ? "chromium" : browserEngine);
        this.queue = this.queue.then(() => this.execute(run)).catch(error => console.error("Run queue error", error));
        return run;
    }

    private async execute(run: Run): Promise<void> {
        run.status = "running";
        run.startedAt = new Date().toISOString();
        this.runs.save(run);
        const directory = join(this.artifacts, run.id);
        const engine = new ExecutionEngine(new LocatorResolver(), new ActionExecutor(), undefined, {
            step: async (_name, work) => work(), artifactsDirectory: directory
        });
        const executeStage = async (id: string, page?: Page, context = { retainedData: Object.create(null) }) => {
            const stage = this.metadata.get(id);
            try {
                run.reports.push(stage.scenario.apiChecks ? await runApiScenario(stage.screen, stage.scenario) :
                    await engine.run(page!, stage.screen, stage.scenario, stage.data, context));
            } catch (error) {
                if (error instanceof ExecutionFailure) run.reports.push(error.report);
                else throw error;
            }
            this.runs.save(run);
        };
        try {
            await mkdir(directory, { recursive: true });
            if (run.website === "sqlserver") {
                for (const id of run.scenarios) {
                    try { run.reports.push(await runSqlServerScenario(run.id, id)); }
                    catch (error) {
                        if (error instanceof ExecutionFailure) run.reports.push(error.report);
                        else throw error;
                    }
                    this.runs.save(run);
                }
            } else if (run.scenarios.every(id => this.metadata.get(id).scenario.apiChecks)) {
                for (const id of run.scenarios) await executeStage(id);
            } else {
                const browser = await ({ chromium, firefox, webkit })[run.browserEngine ?? "chromium"].launch({ headless: run.browserMode !== "headed", slowMo: run.browserMode === "headed" ? 350 : 0 });
                try {
                    // Local business workflows share retained state. Public scenarios get fresh browser contexts.
                    const groups = run.website === "local" ? [run.scenarios] : run.scenarios.map(id => [id]);
                    for (const ids of groups) {
                        if (ids.every(id => this.metadata.get(id).scenario.apiChecks)) {
                            for (const id of ids) await executeStage(id);
                            continue;
                        }
                        const context = await browser.newContext({ baseURL: this.baseURL,
                            extraHTTPHeaders: this.token && run.website === "local" ? { Authorization: "Bearer " + this.token } : {} });
                        await context.tracing.start({ screenshots: true, snapshots: true });
                        try {
                            const page = await context.newPage();
                            const retained = { retainedData: Object.create(null) };
                            for (const id of ids) await executeStage(id, page, retained);
                        } finally {
                            const trace = groups.length === 1 ? "trace.zip" : ids[0] + "-trace.zip";
                            await context.tracing.stop({ path: join(directory, trace) });
                            run.trace = trace;
                            for (const report of run.reports.filter(report => ids.includes(report.scenarioId))) report.trace = trace;
                            await context.close();
                        }
                    }
                } finally { await browser.close(); }
            }
            run.status = run.reports.every(report => report.status === "passed") ? "passed" : "failed";
        } catch (error) {
            run.status = "failed";
            run.error = error instanceof Error ? error.message : String(error);
        } finally {
            run.finishedAt = new Date().toISOString();
            this.runs.save(run);
        }
    }
}
