import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { MetadataStore } from "../db/metadata-store.js";
import { ExecutionEngine } from "../engine/execution-engine.js";
import { ExecutionFailure } from "../engine/execution-report.js";
import { ActionExecutor } from "../engine/action-executor.js";
import { LocatorResolver } from "../engine/locator-resolver.js";
import { RunStore, type Run, type BrowserMode } from "./run-store.js";
import { websiteForUrl } from "../engine/websites.js";

export class RunService {
    private queue = Promise.resolve();
    constructor(private readonly metadata: MetadataStore, public readonly runs: RunStore, private readonly baseURL: string,
        private readonly token?: string, private readonly artifacts = "artifacts/service-runs") {}

    submit(ids: string[], previousId?: string, browserMode: BrowserMode = "headless"): Run {
        const scenarios = [...new Set(ids.flatMap(id => id === "TC020" ? ["TC018", id] : [id]))];
        const sites = new Set(scenarios.map(id => websiteForUrl(this.metadata.get(id).screen.url)));
        if (sites.size !== 1) throw new Error("Select scenarios for one website per run");
        const website = [...sites][0];
        const run = this.runs.create(scenarios, previousId, browserMode, website);
        this.queue = this.queue.then(() => this.execute(run)).catch(error => console.error("Run queue error", error));
        return run;
    }
    private async execute(run: Run): Promise<void> {
        run.status = "running";
        this.runs.save(run);
        const directory = join(this.artifacts, run.id);
        try {
            await mkdir(directory, { recursive: true });
            const browser = await chromium.launch({ headless: run.browserMode !== "headed", slowMo: run.browserMode === "headed" ? 350 : 0 });
            try {
                const context = await browser.newContext({ baseURL: this.baseURL,
                    extraHTTPHeaders: this.token && run.website === "local" ? { Authorization: "Bearer " + this.token } : {} });
                await context.tracing.start({ screenshots: true, snapshots: true });
                try {
                    const page = await context.newPage();
                    const dataContext = { retainedData: Object.create(null) };
                    const engine = new ExecutionEngine(new LocatorResolver(), new ActionExecutor(), undefined, {
                        step: async (_name, work) => work(), artifactsDirectory: directory
                    });
                    for (const id of run.scenarios) {
                        const stage = this.metadata.get(id);
                        try {
                            run.reports.push(await engine.run(page, stage.screen, stage.scenario, stage.data, dataContext));
                        } catch (error) {
                            if (error instanceof ExecutionFailure) run.reports.push(error.report);
                            else throw error;
                        }
                        this.runs.save(run);
                    }
                } finally {
                    await context.tracing.stop({ path: join(directory, "trace.zip") });
                    run.trace = "trace.zip";
                    await context.close();
                }
            } finally {
                await browser.close();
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
