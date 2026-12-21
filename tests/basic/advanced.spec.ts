import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { FrameLocatorResolver, type ScopedLocator } from "../../src/core/frame-locator-resolver.js";
import { PageRegistry } from "../../src/core/page-registry.js";
import { openPopup, uploadFile, downloadFile } from "../../src/actions/advanced-actions.js";

type AdvancedStep = { page: string; locator: ScopedLocator } & (
    | { action: "fill" | "verifyText" | "upload" | "download"; value: string }
    | { action: "openPopup"; targetPage: string }
);

test("Day 12 frames, tabs, uploads and downloads", async ({ page }) => {
    await page.goto("http://127.0.0.1:4173/advanced-customer.html");
    const pages = new PageRegistry();
    pages.register("main", page);
    const resolver = new FrameLocatorResolver();
    const metadata = JSON.parse(await readFile("metadata/advanced-customer.json", "utf8"));
    for (const step of metadata.steps as AdvancedStep[]) {
        const current = pages.get(step.page);
        const locator = resolver.resolve(current, step.locator);
        switch (step.action) {
            case "fill":
                await locator.fill(step.value);
                await expect(locator).toHaveValue(step.value);
                break;
            case "openPopup":
                pages.register(step.targetPage, await openPopup(current, locator));
                break;
            case "verifyText":
                await expect(locator).toHaveText(step.value);
                break;
            case "upload":
                await uploadFile(locator, step.value);
                break;
            case "download":
                expect(await readFile(await downloadFile(current, locator), "utf8")).toContain(step.value);
                break;
        }
    }
    await pages.close("report");
});
