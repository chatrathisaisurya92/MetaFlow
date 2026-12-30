import { test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { ScreenMetadata, ScenarioMetadata, TestData } from "./types.js";
import type { ExecutionContext } from "../models/browser-action.js";
import { suggestLocators } from "./locator-suggestions.js";
import { LocatorResolver } from "./locator-resolver.js";
import { ActionExecutor } from "./action-executor.js";
import { MetadataValidator } from "./metadata-validator.js";
import { resolveStepValue, shouldExecute } from "./data-resolver.js";
import { ExecutionFailure, type ExecutionReport, type StepReport } from "./execution-report.js";

export interface ExecutionOptions {
    step?: (name: string, work: () => Promise<void>) => Promise<void>;
    log?: (message: string) => void;
    artifactsDirectory?: string;
}

export class ExecutionEngine {
    constructor(
        private readonly resolver: LocatorResolver,
        private readonly executor: ActionExecutor,
        private readonly validator = new MetadataValidator(),
        private readonly options: ExecutionOptions = {}
    ) {}

    async run(
        page: Page, screen: ScreenMetadata, scenario: ScenarioMetadata, data: TestData,
        context: ExecutionContext = { retainedData: Object.create(null) }
    ): Promise<ExecutionReport> {
        this.validator.validateExecution(screen, scenario, data);
        const started = Date.now();
        const report: ExecutionReport = {
            runId: randomUUID(), scenarioId: scenario.id, screenId: screen.screenId,
            status: "running", startedAt: new Date(started).toISOString(), steps: []
        };
        const executionData = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, value.replaceAll("{{unique}}", report.runId.slice(0, 12))]));
        const runStep = this.options.step ?? ((name, work) => test.step(name, work));
        const log = this.options.log ?? console.log;
        let currentStep = `${scenario.id} | Navigate to ${screen.screenId}`;

        try {
            const navigationStarted = Date.now();
            try {
                const response = await page.goto(screen.url);
                report.navigation = { durationMs: Date.now() - navigationStarted, httpStatus: response?.status() };
                // Navigation timing is optional for older browsers and interrupted pages.
                try {
                    const timings = await page.evaluate(() => {
                        const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
                        return entry ? {
                            responseStartMs: Math.round(entry.responseStart),
                            domContentLoadedMs: Math.round(entry.domContentLoadedEventEnd),
                            loadMs: Math.round(entry.loadEventEnd || entry.loadEventStart)
                        } : undefined;
                    });
                    if (timings) Object.assign(report.navigation, timings);
                } catch { /* A timing lookup must not alter the test outcome. */ }
            } catch (error) {
                report.navigation = { durationMs: Date.now() - navigationStarted };
                throw error;
            }
            for (const [index, step] of scenario.steps.entries()) {
                currentStep = `${scenario.id} | Step ${index + 1} | ${step.action} | ${step.field}`;
                const stepStarted = Date.now();
                const result: StepReport = {
                    index: index + 1, field: step.field, action: step.action, status: "passed", durationMs: 0
                };
                report.steps.push(result);
                try {
                    await runStep(currentStep, async () => {
                        if (!shouldExecute(step, executionData, context)) {
                            result.status = "skipped";
                            result.message = "Condition was not met";
                            log(`SKIP: ${currentStep}`);
                            return;
                        }
                        const locator = this.resolver.resolve(page, screen, step.field);
                        const value = resolveStepValue(step, executionData, context);
                        await this.executor.execute(step.action, locator, value, {
                            fieldName: step.field, timeout: step.timeout, state: step.state, retainAs: step.retainAs
                        }, context);
                        log(`PASS: ${currentStep}`);
                    });
                } catch (error) {
                    result.status = "failed";
                    result.message = error instanceof Error ? error.message : String(error);
                    try { result.locatorSuggestions = await suggestLocators(page, screen, step.field, this.resolver); } catch { /* preserve original evidence */ }
                    throw error;
                } finally {
                    result.durationMs = Date.now() - stepStarted;
                }
            }
            report.status = "passed";
            return report;
        } catch (cause) {
            report.status = "failed";
            report.error = cause instanceof Error ? cause.message : String(cause);
            log(`FAIL: ${currentStep}`);
            try {
                const directory = this.options.artifactsDirectory ?? "artifacts/engine-failures";
                await mkdir(directory, { recursive: true });
                const filename = join(directory, `${report.runId}.png`);
                await page.screenshot({ path: filename, timeout: 5000, fullPage: true });
                report.screenshot = filename;
            } catch {
                // A closed browser or unavailable filesystem must not hide the original failure.
            }
            // If a demo account was created before a later UI failure, clean up only our generated account.
            if (screen.screenId === "EXERCISE_ACCOUNT" && /^metaflow-[a-f0-9-]+@example\.com$/.test(executionData.signupEmail ?? "") && report.steps.some(step => step.field === "create")) {
                try {
                    await page.request.delete("https://www.automationexercise.com/api/deleteAccount", {
                        form: { email: executionData.signupEmail, password: executionData.password }, timeout: 10000
                    });
                } catch { /* preserve original failure */ }
            }
            throw new ExecutionFailure(`FAILED: ${currentStep}`, report, cause);
        } finally {
            report.finishedAt = new Date().toISOString();
            report.durationMs = Date.now() - started;
        }
    }
}
