import { test, expect } from "@playwright/test";
import { access } from "node:fs/promises";
import { MetadataLoader } from "../../src/engine/metadata-loader.js";
import { ExecutionEngine } from "../../src/engine/execution-engine.js";
import { ExecutionFailure } from "../../src/engine/execution-report.js";
import { ActionExecutor } from "../../src/engine/action-executor.js";
import { LocatorResolver } from "../../src/engine/locator-resolver.js";
import { WorkflowRunner } from "../../src/engine/workflow-runner.js";

const loader = new MetadataLoader();

test("Day 20 business workflow carries retained customer ID and skips an optional condition", async ({ page }) => {
    const stages = await loader.loadWorkflow("workflows/customer-order.json");
    const engine = new ExecutionEngine(new LocatorResolver(), new ActionExecutor());
    const reports = await new WorkflowRunner(engine).run(page, stages);
    expect(reports.map(report => report.status)).toEqual(["passed", "passed"]);
    expect(reports[1].steps.map(step => step.status)).toEqual(["passed", "passed", "passed", "skipped", "passed", "passed"]);
    await expect(page.getByRole("status")).toHaveText("Order created: CUST-1001 - Laptop x 2");
});

test("Day 21 failure report captures step, error and screenshot", async ({ page }) => {
    const stages = await loader.loadWorkflow("workflows/customer-order.json");
    const stage = stages[0];
    const screen = { ...stage.screen, fields: { ...stage.screen.fields, saveButton: { type: "button" as const, locator: "#not-present" } } };
    const scenario = { ...stage.scenario, steps: [{ field: "saveButton", action: "click" as const, timeout: 250 }] };
    const engine = new ExecutionEngine(new LocatorResolver(), new ActionExecutor(), undefined, {
        step: async (_name, work) => work()
    });
    try {
        await engine.run(page, screen, scenario, stage.data);
        throw new Error("Expected execution failure");
    } catch (error) {
        expect(error).toBeInstanceOf(ExecutionFailure);
        const report = (error as ExecutionFailure).report;
        expect(report.status).toBe("failed");
        expect(report.steps[0]).toMatchObject({ status: "failed", field: "saveButton" });
        expect(report.error).toBeTruthy();
        expect(report.finishedAt).toBeTruthy();
        expect(report.screenshot).toBeTruthy();
        await access(report.screenshot!);
    }
});
