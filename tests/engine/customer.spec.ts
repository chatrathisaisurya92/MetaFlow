import { test } from "@playwright/test";
import { MetadataLoader } from "../../src/engine/metadata-loader.js";
import { LocatorResolver } from "../../src/engine/locator-resolver.js";
import { ActionExecutor } from "../../src/engine/action-executor.js";
import { ExecutionEngine } from "../../src/engine/execution-engine.js";
import type { ScreenMetadata, ScenarioMetadata, TestData } from "../../src/engine/types.js";

test("TC001 Create Customer from independent metadata", async ({ page }) => {
  const loader = new MetadataLoader();
  const [screen, scenario, data] = await Promise.all([
    loader.load<ScreenMetadata>("metadata/screens/customer.json"),
    loader.load<ScenarioMetadata>("scenarios/create-customer.json"),
    loader.load<TestData>("test-data/customer-data.json"),
  ]);
  const engine = new ExecutionEngine(new LocatorResolver(), new ActionExecutor());
  await engine.run(page, screen, scenario, data);
});

test("Missing required fields", async ({ page }) => {
  const loader = new MetadataLoader();
  const screen = await loader.load<ScreenMetadata>("metadata/screens/customer.json");
  const scenario = await loader.load<ScenarioMetadata>("scenarios/create-customer.json");
  const data = await loader.load<TestData>("test-data/customer-data.json");
  await new ExecutionEngine(new LocatorResolver(), new ActionExecutor()).run(page, screen, scenario, {
    ...data, customerName: "", expectedMessage: "Required fields are missing"
  });
});
