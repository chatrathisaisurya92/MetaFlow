import { expect, test } from "@playwright/test";
import { ActionRegistry } from "../../src/core/action-registry.js";
import { ActionExecutor } from "../../src/engine/action-executor.js";
import { ExecutionEngine } from "../../src/engine/execution-engine.js";
import { LocatorResolver } from "../../src/engine/locator-resolver.js";
import { MetadataLoader } from "../../src/engine/metadata-loader.js";
import type { ExecutionContext } from "../../src/models/browser-action.js";

const loader = new MetadataLoader();

async function loadFlow(format: "json" | "xml") {
    const [screen, scenario, data] = await Promise.all([
        loader.loadScreen(`metadata/screens/customer-actions.${format}`),
        loader.loadScenario(`scenarios/customer-actions.${format}`),
        loader.loadTestData(`test-data/customer-actions-data.${format}`)
    ]);
    return { screen, scenario, data };
}

for (const format of ["json", "xml"] as const) {
    test(`Day 18 dynamic locators and Day 19 registry - ${format.toUpperCase()} metadata`, async ({ page }) => {
        const { screen, scenario, data } = await loadFlow(format);
        const registry = new ActionRegistry();
        const verifyText = registry.get("verifyText");
        const verifiedFields: string[] = [];
        registry.register("verifyText", async (locator, parameters, context) => {
            await verifyText(locator, parameters, context);
            verifiedFields.push(parameters.fieldName);
        });

        const context: ExecutionContext = { retainedData: {} };
        const engine = new ExecutionEngine(new LocatorResolver(), new ActionExecutor(registry));
        await engine.run(page, screen, scenario, data, context);

        await expect(page.getByLabel("Active")).toBeChecked();
        await expect(page.getByLabel("Retail")).toBeChecked();
        await expect(page.getByLabel("Customer Name")).toHaveValue(data.customerName);
        await expect(page.getByRole("status")).toHaveText(data.expectedMessage);
        expect(context.retainedData).toEqual({ customerId: data.expectedCustomerId });
        expect(verifiedFields).toEqual(["statusMessage"]);
    });
}

test("Day 19 independent executions do not share retained values", async ({ page }) => {
    const { screen, scenario, data } = await loadFlow("json");
    const registry = new ActionRegistry();
    const retained = registry.get("retainValue");
    const valuesBeforeRetention: Record<string, string>[] = [];
    registry.register("retainValue", async (locator, parameters, context) => {
        valuesBeforeRetention.push({ ...context.retainedData });
        await retained(locator, parameters, context);
    });
    const engine = new ExecutionEngine(new LocatorResolver(), new ActionExecutor(registry));
    const retentionScenario = { ...scenario, steps: [{ field: "customerId", action: "retainValue" as const, retainAs: "id" }] };
    await engine.run(page, screen, retentionScenario, data);
    await engine.run(page, screen, retentionScenario, data);
    expect(valuesBeforeRetention).toEqual([{}, {}]);
});

test("Day 18 structured locators and Day 19 action options are equivalent across formats", async () => {
    expect(await loadFlow("xml")).toEqual(await loadFlow("json"));
});
