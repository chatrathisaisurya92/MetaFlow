import { test, expect } from "@playwright/test";
import { MetadataLoader } from "../../src/engine/metadata-loader.js";
import { LocatorResolver } from "../../src/engine/locator-resolver.js";
import { ActionExecutor } from "../../src/engine/action-executor.js";
import { ExecutionEngine } from "../../src/engine/execution-engine.js";

test("TC001 Create Customer from independent metadata", async ({ page }) => {
  const loader = new MetadataLoader();
  const [screen, scenario, data] = await Promise.all([
    loader.loadScreen("metadata/screens/customer.json"),
    loader.loadScenario("scenarios/create-customer.json"),
    loader.loadTestData("test-data/customer-data.json"),
  ]);
  const engine = new ExecutionEngine(new LocatorResolver(), new ActionExecutor());
  await engine.run(page, screen, scenario, data);
});

test("Missing required fields", async ({ page }) => {
  const loader = new MetadataLoader();
  const screen = await loader.loadScreen("metadata/screens/customer.json");
  const scenario = await loader.loadScenario("scenarios/create-customer.json");
  const data = await loader.loadTestData("test-data/customer-data.json");
  await new ExecutionEngine(new LocatorResolver(), new ActionExecutor()).run(page, screen, scenario, {
    ...data, customerName: "", expectedMessage: "Required fields are missing"
  });
});

test("TC001 Create Customer from XML metadata", async ({ page }) => {
  const loader = new MetadataLoader();
  const [screen, scenario, data] = await Promise.all([
    loader.loadScreen("metadata/screens/customer.xml"),
    loader.loadScenario("scenarios/create-customer.xml"),
    loader.loadTestData("test-data/customer-data.xml")
  ]);
  await new ExecutionEngine(new LocatorResolver(), new ActionExecutor()).run(page, screen, scenario, data);
  await expect(page.getByRole("status")).toHaveText(data.expectedMessage);
});

test("Missing data key blocks execution before page navigation", async ({ page }) => {
  const loader = new MetadataLoader();
  const screen = await loader.loadScreen("metadata/screens/customer.json");
  const scenario = await loader.loadScenario("scenarios/create-customer.json");
  const data = await loader.loadTestData("test-data/customer-data.json");
  const invalid = { ...scenario, steps: [...scenario.steps, { field: "customerName", action: "fill" as const, dataKey: "notProvided" }] };
  await expect(new ExecutionEngine(new LocatorResolver(), new ActionExecutor()).run(page, screen, invalid, data))
    .rejects.toThrow("Test data missing: notProvided");
  expect(page.url()).toBe("about:blank");
});
