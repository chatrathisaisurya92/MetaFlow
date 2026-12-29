import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { openDatabase } from "../../src/db/database.js";
import { BusinessStore } from "../../src/db/business-store.js";

test("API authentication, CRUD and database checks", async ({ request }) => {
    expect((await request.get("/api/scenarios",{headers:{Authorization:""}})).status()).toBe(401);
    const response = await request.post("/api/customers",{data:{name:"API customer",email:randomUUID()+"@example.test",country:"India"}});
    expect(response.status()).toBe(201);
    const customer = await response.json();
    expect((await request.post("/api/orders",{data:{customerId:customer.id,product:"Laptop",quantity:0}})).status()).toBe(400);
    const orderResponse = await request.post("/api/orders",{data:{customerId:customer.id,product:"Laptop",quantity:2}});
    expect(orderResponse.status()).toBe(201);
    const order = await orderResponse.json();
    expect(await (await request.get("/api/orders/"+order.id)).json()).toEqual(order);
    const db = openDatabase(process.env.METAFLOW_TEST_DB!);
    try {const business=new BusinessStore(db);expect(business.getCustomer(customer.id)).toEqual(customer);expect(business.getOrder(order.id)).toEqual(order)}
    finally {db.close()}
});
test("UI submission persists in API and SQLite",async ({page,request})=>{
    await page.goto("/persist-customer.html");
    const email=randomUUID()+"@example.test";
    await page.getByLabel("Name").fill("UI customer");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Country").fill("India");
    await page.getByRole("button",{name:"Save customer"}).click();
    await expect(page.getByRole("status")).toHaveText(/Customer saved: \d+/);
    const id=Number((await page.getByRole("status").textContent())!.split(": ")[1]);
    const customer=await (await request.get("/api/customers/"+id)).json();
    expect(customer.email).toBe(email);
    const db=openDatabase(process.env.METAFLOW_TEST_DB!);
    try {expect(new BusinessStore(db).getCustomer(id)).toEqual(customer)} finally {db.close()}
});
test("Dashboard quick run, full regression, trace and rerun history", async ({page,request})=>{
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Automation dashboard" })).toBeVisible();
    await page.getByRole("button", { name: "Quick Test", exact: true }).click();
    await expect(page.locator("#scenario option")).toHaveCount(3);
    await page.getByLabel("Website").selectOption("toolshop");
    await expect(page.locator("#scenario option")).toHaveCount(6);
    await expect(page.getByLabel("Scenario", { exact: true })).toHaveValue("TS001");
    await page.getByLabel("Scenario", { exact: true }).selectOption("TS006");
    await expect(page.getByLabel("Browser mode", { exact: true })).toBeDisabled();
    await page.getByLabel("Scenario", { exact: true }).selectOption("TS001");
    await expect(page.getByLabel("Browser mode", { exact: true })).toBeEnabled();
    await page.getByLabel("Website").selectOption("automation-exercise");
    await expect(page.getByLabel("Scenario", { exact: true })).toHaveValue("AE001");
    await page.getByLabel("Website").selectOption("local");
    await expect(page.locator("#scenario option")).toHaveCount(3);
    expect((await request.post("/api/runs", {data:{mode:"quick",website:"local",scenarioId:"TS001"}})).status()).toBe(400);
    await expect(page.getByLabel("Browser mode", { exact: true })).toHaveValue("headless");
    await expect(page.getByLabel("Browser mode", { exact: true }).locator("option")).toHaveCount(2);
    expect((await request.post("/api/runs", { data: { mode: "quick", browserMode: "invalid" } })).status()).toBe(400);
    await page.getByRole("button",{name:"Quick run"}).click();
    await expect.poll(async()=>{const runs=await (await request.get("/api/runs")).json();return runs[0]?.status},{timeout:60000}).toBe("passed");
    const quick=(await (await request.get("/api/runs")).json())[0];
    expect(quick.browserMode).toBe("headless");
    expect(quick.startedAt).toBeTruthy();
    expect(quick.reports[0].navigation.durationMs).toBeGreaterThanOrEqual(0);
    expect(quick.reports[0].navigation.httpStatus).toBe(200);
    expect((await request.get("/api/runs/"+quick.id+"/artifacts/trace.zip")).ok()).toBeTruthy();
    const response=await request.post("/api/runs",{data:{mode:"full"}});
    expect(response.status()).toBe(202);
    const full=await response.json();
    await expect.poll(async()=> (await (await request.get("/api/runs/"+full.id)).json()).status,{timeout:60000}).toBe("passed");
    const rerun=await (await request.post("/api/runs/"+full.id+"/rerun")).json();
    expect(rerun.previousId).toBe(full.id);
    expect(rerun.browserMode).toBe("headless");
    await expect.poll(async()=> (await (await request.get("/api/runs/"+rerun.id)).json()).status,{timeout:60000}).toBe("passed");
});

test("Dashboard analytics, module navigation and exports use the run history", async ({ page }) => {
    const now = new Date();
    const earlier = new Date(now); earlier.setDate(earlier.getDate() - 1);
    const old = new Date(now); old.setDate(old.getDate() - 40);
    const fixtures = [
        { id: "dashboard-pass", website: "local", scenarios: ["TC001"], status: "passed", createdAt: now.toISOString(), finishedAt: now.toISOString(), reports: [] },
        { id: "dashboard-fail", website: "toolshop", scenarios: ["TS001"], status: "failed", createdAt: earlier.toISOString(), finishedAt: earlier.toISOString(), reports: [] },
        { id: "dashboard-running", website: "sqlserver", scenarios: ["DB001"], status: "running", createdAt: now.toISOString(), reports: [] },
        { id: "dashboard-old", website: "local", scenarios: ["TC018"], status: "passed", createdAt: old.toISOString(), finishedAt: old.toISOString(), reports: [] }
    ];
    await page.route("**/api/runs", route => route.request().method() === "GET" ? route.fulfill({ json: fixtures }) : route.continue());
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Automation dashboard" })).toBeVisible();
    await expect(page.locator("#total")).toHaveText("3");
    await expect(page.locator("#pass-rate")).toHaveText("50.0%");
    await expect(page.locator("#trend-chart")).toHaveAttribute("aria-label", /100\.0%.*0\.0%|0\.0%.*100\.0%/);
    await page.locator("#page-dashboard").getByLabel("Target", { exact: true }).selectOption("local");
    await expect(page.locator("#total")).toHaveText("1");
    await expect(page.locator("#pass-rate")).toHaveText("100.0%");
    await page.getByRole("button", { name: "Test Cases", exact: true }).click();
    await page.getByLabel("Search scenarios").fill("DB002");
    await expect(page.locator("#case-table")).toContainText("Login, invalid password");
    await page.getByRole("button", { name: "Configure", exact: true }).click();
    await expect(page.getByLabel("Website")).toHaveValue("sqlserver");
    await expect(page.getByLabel("Scenario", { exact: true })).toHaveValue("DB002");
    await expect(page.getByLabel("Browser mode", { exact: true })).toBeDisabled();
    await page.getByRole("button", { name: "Test Results", exact: true }).click();
    await page.getByLabel("Status", { exact: true }).selectOption("failed");
    await expect(page.locator("#history tr")).toHaveCount(1);
    await expect(page.locator("#history")).toContainText("TS001");
    await page.getByRole("button", { name: "Reports", exact: true }).click();
    await expect(page.locator("#report-metrics")).toContainText("66.7%");
    await expect(page.locator("#daily-report tr")).toHaveCount(3);
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download CSV" }).click();
    expect((await download).suggestedFilename()).toMatch(/^metaflow-execution-report-.*\.csv$/);
});

test("Developer reports diagnose measured failures, slow steps and comparable baselines", async ({ page }) => {
    const today = new Date();
    const makeRun = (id: string, age: number, status: string, durationMs: number, message?: string) => {
        const created = new Date(today.getTime() - age * 60_000);
        const started = new Date(created.getTime() + 250);
        const finished = new Date(started.getTime() + durationMs + 100);
        return { id, website: "toolshop", browserMode: "headless", scenarios: ["TS006"], status,
            createdAt: created.toISOString(), startedAt: started.toISOString(), finishedAt: finished.toISOString(),
            reports: [{ runId: id + "-scenario", scenarioId: "TS006", status, durationMs: durationMs + 100,
                steps: [{ index: 1, action: "GET", field: "Product catalog", status, durationMs, message,
                    requests: [{ method: "GET", path: "/products", durationMs: durationMs - 40, status: status === "failed" ? 503 : 200, expectedStatus: 200 }] }]}] };
    };
    const fixtures = [makeRun("diagnostic-failed", 0, "failed", 4500, "HTTP expected 200, received 503"),
        makeRun("diagnostic-regression", 1, "passed", 2100), makeRun("baseline-3", 2, "passed", 900),
        makeRun("baseline-2", 3, "passed", 800), makeRun("baseline-1", 4, "passed", 700)];
    await page.route("**/api/runs", route => route.fulfill({ json: fixtures }));
    await page.goto("/");
    await page.getByRole("button", { name: "Reports", exact: true }).click();
    await expect(page.locator("#report-failures")).toContainText("HTTP response");
    await expect(page.locator("#report-failures")).toContainText("HTTP expected 200, received 503");
    await expect(page.locator("#report-failures")).toContainText("server logs");
    await expect(page.locator("#slow-count")).toHaveText("2");
    await expect(page.locator("#report-slow-steps")).toContainText("2.6× baseline");
    await expect(page.locator("#report-slow-steps")).toContainText("800 ms (3)");
    await expect(page.locator("#report-timing-chart")).toHaveAttribute("aria-label", /average.*P95/);
    await page.getByLabel("Report status").selectOption("failed");
    await expect(page.locator("#reports-table tr")).toHaveCount(1);
    await page.locator("#reports-table").getByRole("button", { name: "Diagnose" }).click();
    await expect(page.locator("#report-detail")).toBeVisible();
    await expect(page.locator("#report-detail")).toContainText("HTTP 503 (expected 200)");
    await expect(page.locator("#report-detail")).toContainText("250 ms");
    await expect(page.locator("#report-detail")).toContainText("4.50 s");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Step evidence CSV" }).click();
    expect((await download).suggestedFilename()).toMatch(/^metaflow-step-evidence-.*\.csv$/);
});
