import { request } from "playwright";
import { randomUUID } from "node:crypto";
import type { ScreenMetadata, ScenarioMetadata } from "./types.js";
import { websiteForUrl } from "./websites.js";
import { MetadataValidator } from "./metadata-validator.js";
import { ExecutionFailure, type ExecutionReport, type StepReport } from "./execution-report.js";

export async function runApiScenario(screen: ScreenMetadata, scenario: ScenarioMetadata): Promise<ExecutionReport> {
    new MetadataValidator().validateExecution(screen, scenario, {});
    const site = websiteForUrl(screen.url);
    const baseURL = site === "toolshop" ? "https://api.practicesoftwaretesting.com" :
        site === "automation-exercise" ? "https://www.automationexercise.com" : undefined;
    if (!baseURL || !scenario.apiChecks?.length) throw new Error("No supported public API checks configured");
    const started = Date.now();
    const report: ExecutionReport = { runId: randomUUID(), scenarioId: scenario.id, screenId: screen.screenId, status: "running", startedAt: new Date(started).toISOString(), steps: [] };
    const context = await request.newContext({ baseURL });
    let current: StepReport | undefined;
    try {
        for (const [index, check] of scenario.apiChecks.entries()) {
            if (!check.path.startsWith("/") || check.path.startsWith("//")) throw new Error("Invalid API path");
            const start = Date.now();
            current = { index: index + 1, field: check.name, action: check.method, status: "passed", durationMs: 0 };
            report.steps.push(current);
            try {
                const timing = { method: check.method, path: check.path, expectedStatus: check.status, durationMs: 0, status: undefined as number | undefined };
                current.requests = [timing];
                const response = await context.fetch(check.path, { method: check.method, form: check.form, timeout: 30000, maxRedirects: 0 })
                    .finally(() => { timing.durationMs = Date.now() - start; });
                timing.status = response.status();
                if (response.status() !== check.status) throw new Error("HTTP expected " + check.status + ", received " + response.status());
                const body = await response.json();
                if (check.responseCode !== undefined && body.responseCode !== check.responseCode) throw new Error("Expected responseCode " + check.responseCode + ", received " + body.responseCode);
                if (check.arrayKey) {
                    const list = body[check.arrayKey];
                    if (!Array.isArray(list) || !list.length) throw new Error("Expected a nonempty array: " + check.arrayKey);
                    if (check.itemName && !list.some(item => item.name === check.itemName)) throw new Error("Expected item not found: " + check.itemName);
                    if (check.requiredKeys && !list.every(item => item && typeof item === "object" && check.requiredKeys!.every(key => Object.hasOwn(item, key)))) throw new Error("Catalog records missing required keys");
                }
                current.message = "HTTP " + response.status() + (check.responseCode !== undefined ? "; API responseCode " + body.responseCode : "") + (check.arrayKey ? "; " + body[check.arrayKey].length + " records verified" : "");
                console.log("PASS:", scenario.id, check.name);
            } finally {
                current.durationMs = Date.now() - start;
            }
        }
        report.status = "passed";
        return report;
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (current) { current.status = "failed"; current.message = message; }
        report.error = message;
        report.status = "failed";
        throw new ExecutionFailure("API scenario failed: " + scenario.id, report, error);
    } finally {
        report.finishedAt = new Date().toISOString();
        report.durationMs = Date.now() - started;
        await context.dispose();
    }
}
