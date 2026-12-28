import { test, expect } from "@playwright/test";
import { MetadataLoader } from "../../src/engine/metadata-loader.js";
import { ExecutionEngine } from "../../src/engine/execution-engine.js";
import { LocatorResolver } from "../../src/engine/locator-resolver.js";
import { ActionExecutor } from "../../src/engine/action-executor.js";

for (const [file, screenFile] of [["toolshop-search", "toolshop"], ["toolshop-cart", "toolshop"], ["exercise-search", "automation-exercise"], ["exercise-cart", "automation-exercise"]]) {
    test(file, async ({ page }) => {
        const loader = new MetadataLoader();
        const [screen, scenario, data] = await Promise.all([
            loader.loadScreen("metadata/screens/" + screenFile + ".json"),
            loader.loadScenario("scenarios/" + file + ".json"),
            loader.loadTestData("test-data/" + file + ".json")
        ]);
        const report = await new ExecutionEngine(new LocatorResolver(), new ActionExecutor()).run(page, screen, scenario, data);
        expect(report.status).toBe("passed");
    });
}
