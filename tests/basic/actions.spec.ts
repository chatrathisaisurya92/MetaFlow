import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { LocatorResolver } from "../../src/core/locator-resolver.js";
import { ActionRegistry } from "../../src/core/action-registry.js";
import { FailureDiagnostics } from "../../src/core/failure-diagnostics.js";
import type { ActionStep } from "../../src/models/browser-action.js";

const base = "http://127.0.0.1:4173";
test("Day 9 metadata locators", async ({ page }) => {
    await page.goto(base + "/customer-basic.html");
    const metadata = JSON.parse(await readFile("metadata/customer.json", "utf8"));
    const resolver = new LocatorResolver(page);
    const registry = new ActionRegistry();
    const context = { retainedData: {} };
    for (const step of metadata.steps) {
        await registry.get(step.action === "verify" ? "verifyText" : step.action)(resolver.resolve(step.locator), step, context);
    }
});
test("Day 10 reusable actions and value retention", async ({ page }) => {
    await page.goto(base + "/customer-actions.html");
    const registry = new ActionRegistry();
    const resolver = new LocatorResolver(page);
    const context = { retainedData: {} };
    const steps: ActionStep[] = [
        { id: "1", fieldName: "Active", action: "check", locator: { type: "label", value: "Active" } },
        { id: "2", fieldName: "Customer ID", action: "retainValue", locator: { type: "label", value: "Customer ID" }, retainAs: "customerId" },
        { id: "3", fieldName: "Customer Name", action: "fill", locator: { type: "label", value: "Customer Name" }, value: "Demo Customer" },
        { id: "4", fieldName: "Country", action: "select", locator: { type: "label", value: "Country" }, value: "IN" },
        { id: "5", fieldName: "Retail", action: "check", locator: { type: "label", value: "Retail" } },
        { id: "6", fieldName: "Save", action: "click", locator: { type: "role", value: "button", name: "Save" } },
        { id: "7", fieldName: "Status", action: "verifyText", locator: { type: "role", value: "status" }, value: "Saved successfully" }
    ];
    for (const step of steps) await registry.get(step.action)(resolver.resolve(step.locator), step, context);
    expect(context.retainedData).toEqual({ customerId: "CUST-1001" });
});
test("Day 11 async application and diagnostics", async ({ page }) => {
    await page.goto(base + "/async-customer.html");
    const metadata = JSON.parse(await readFile("metadata/async-customer.json", "utf8"));
    const resolver = new LocatorResolver(page);
    const registry = new ActionRegistry();
    const diagnostics = new FailureDiagnostics();
    for (const step of metadata.steps as ActionStep[]) {
        try {
            await registry.get(step.action)(resolver.resolve(step.locator), step, { retainedData: {} });
        } catch (error) {
            await diagnostics.capture(page, step, error);
            throw error;
        }
    }
});
