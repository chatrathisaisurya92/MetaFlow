import { test, expect } from "@playwright/test";
import { AutomationAssistant, OllamaModel } from "../../src/ai/assistant.js";
import { openDatabase } from "../../src/db/database.js";

class TestModel extends OllamaModel {
    override async chat(_system: string, input: string, format?: object): Promise<string> {
        if (format) return JSON.stringify({ action: "quick", scenarioId: "TC001", message: "" });
        const evidence = JSON.parse(input).runEvidence;
        expect(input).toContain("statusMessage");
        if (evidence.status === "failed") {
            expect(evidence.reports[0].steps.some((step: { status: string }) => step.status === "failed")).toBeTruthy();
            return "The status message verification failed. Inspect the expected and actual text.";
        }
        expect(evidence.status).toBe("passed");
        return "All steps passed. No failure observed.";
    }
}

test("AI planner invokes real MCP tools and analysis receives real evidence", async ({ request }) => {
    const assistant = new AutomationAssistant("http://127.0.0.1:4181", "test-token", new TestModel("test-model"));
    const queued = await assistant.respond({ prompt: "Run customer registration", browserMode: "headless" });
    expect(queued.tool).toBe("start_run");
    expect(queued.runId).toBeTruthy();
    await expect.poll(async () => (await (await request.get("/api/runs/" + queued.runId)).json()).status, { timeout: 60000 }).toBe("passed");
    const analysis = await assistant.respond({ prompt: "Analyze this run", browserMode: "headless", analyzeOnly: true, runId: queued.runId });
    expect(analysis.tool).toBe("get_run");
    expect(analysis.message).toContain("No failure observed");
    const db = openDatabase(process.env.METAFLOW_TEST_DB!);
    const original = String(db.prepare("SELECT data_json FROM scenario_data WHERE scenario_id = ?").get("TC001")?.data_json);
    try {
        db.prepare("UPDATE scenario_data SET data_json = ? WHERE scenario_id = ?").run(JSON.stringify({ ...JSON.parse(original), expectedMessage: "Deliberately incorrect result" }), "TC001");
        const failed = await assistant.respond({ prompt: "Run customer registration", browserMode: "headless" });
        await expect.poll(async () => (await (await request.get("/api/runs/" + failed.runId)).json()).status, { timeout: 60000 }).toBe("failed");
        const failureAnalysis = await assistant.respond({ prompt: "Explain the failure", browserMode: "headless", analyzeOnly: true, runId: failed.runId });
        expect(failureAnalysis.message).toContain("verification failed");
    } finally {
        db.prepare("UPDATE scenario_data SET data_json = ? WHERE scenario_id = ?").run(original, "TC001");
        db.close();
    }
});

test("Assistant panel and validation are available", async ({ page, request }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "AI Assistant", exact: true }).click();
    await expect(page.getByRole("heading", { name: "AI automation assistant" })).toBeVisible();
    expect((await request.post("/api/assistant", { data: { prompt: "" } })).status()).toBe(400);
});

test("AI catalog requests stay scoped to the named public website", async () => {
    class CatalogModel extends OllamaModel {
        override async chat(_system: string, input: string): Promise<string> {
            const { website, scenarios } = JSON.parse(input);
            expect(website).toBe("toolshop");
            expect(scenarios.map((row: { scenarioId: string }) => row.scenarioId)).toEqual(["TS001", "TS002", "TS003", "TS004", "TS005", "TS006"]);
            return JSON.stringify({ action: "list", scenarioId: "", message: "" });
        }
    }
    const assistant = new AutomationAssistant("http://127.0.0.1:4181", "test-token", new CatalogModel("test-model"));
    const reply = await assistant.respond({ prompt: "List Toolshop scenarios", website: "local", browserMode: "headless" });
    expect(reply.website).toBe("toolshop");
    expect(reply.message).toContain("TS002");
    expect(reply.message).not.toContain("AE001");
});

test("AI scopes SQL Server authentication prompts to the intended database scenarios", async () => {
    class SqlCatalogModel extends OllamaModel {
        constructor(private readonly ids: string[], private readonly action: "list" | "clarify") { super("test-model"); }
        override async chat(_system: string, input: string): Promise<string> {
            const { website, scenarios } = JSON.parse(input);
            expect(website).toBe("sqlserver");
            expect(scenarios.map((row: { scenarioId: string }) => row.scenarioId)).toEqual(this.ids);
            return JSON.stringify({ action: this.action, scenarioId: "", message: "SQL Server scenario verified" });
        }
    }
    for (const [prompt, ids] of [
        ["Run SQL Server signup and verify details", ["DB001"]],
        ["Test SQL Server login and session persistence", ["DB002"]],
        ["Run SQL Server admin access and verify the role", ["DB003"]],
        ["Run SQL Server signup login and admin access", ["DB001", "DB002", "DB003"]]
    ] as const) {
        const assistant = new AutomationAssistant("http://127.0.0.1:4181", "test-token", new SqlCatalogModel([...ids], "clarify"));
        const reply = await assistant.respond({ prompt, website: "local", browserMode: "headless" });
        expect(reply.website).toBe("sqlserver");
        expect(reply.tool).toBe("none");
    }
    const assistant = new AutomationAssistant("http://127.0.0.1:4181", "test-token", new SqlCatalogModel(["DB001", "DB002", "DB003"], "list"));
    const reply = await assistant.respond({ prompt: "List SQL Server scenarios", browserMode: "headless" });
    expect(reply.tool).toBe("list_scenarios");
    expect(reply.message).toContain("DB003");
});

test("AI Assistant skills prefill prompts and disable the browser for API and SQL", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "AI Assistant", exact: true }).click();
    await expect(page.locator("#skill-count")).toHaveText("22");
    const assistantMode = page.getByLabel("AI browser mode", { exact: true });
    await page.locator('[data-skill="TS005"]').getByRole("button", { name: "Use prompt" }).click();
    await expect(page.getByLabel("Tell MetaFlow what to do")).toHaveValue(/TS005/);
    await expect(assistantMode).toBeEnabled();
    await assistantMode.selectOption("headed");
    await page.getByLabel("Skill test type").selectOption("api");
    await expect(page.locator("#skill-count")).toHaveText("2");
    await page.locator('[data-skill="AE006"]').getByRole("button", { name: "Use prompt" }).click();
    await expect(assistantMode).toBeDisabled();
    await expect(assistantMode).toHaveValue("headless");
    await page.getByLabel("Skill test type").selectOption("sql");
    await expect(page.locator("#skill-count")).toHaveText("3");
    await page.locator('[data-skill="DB002"]').getByRole("button", { name: "Use prompt" }).click();
    await expect(page.getByLabel("Tell MetaFlow what to do")).toHaveValue(/DB002/);
    await expect(assistantMode).toBeDisabled();
    const submissions: Array<{ browserMode: string; website: string; skill?: { mode: string; scenarioId?: string } }> = [];
    await page.route("**/api/assistant", async route => {
        const body = route.request().postDataJSON();
        submissions.push(body);
        await route.fulfill({ json: { model: "test-model", tool: "start_run", website: body.website, message: "Run queued. Browser mode: " + body.browserMode } });
    });
    await page.getByRole("button", { name: "Run selected skill" }).click();
    await expect(page.locator("#ai-result")).toContainText("headless");
    expect(submissions[0]).toMatchObject({ website: "sqlserver", browserMode: "headless", skill: { mode: "quick", scenarioId: "DB002" } });
    await page.getByLabel("Tell MetaFlow what to do").fill("Run Toolshop checkout");
    await expect(assistantMode).toBeEnabled();
    await expect(assistantMode).toHaveValue("headed");
    await expect(page.getByRole("button", { name: "Run selected skill" })).toBeDisabled();
    await page.getByRole("button", { name: "Ask assistant" }).click();
    await expect(page.locator("#ai-result")).toContainText("headed");
    expect(submissions[1].browserMode).toBe("headed");
    expect(submissions[1].skill).toBeUndefined();
    await page.getByLabel("Tell MetaFlow what to do").fill("Run Automation Exercise API testing");
    await expect(assistantMode).toBeDisabled();
    await page.getByRole("button", { name: "Ask assistant" }).click();
    await expect(page.locator("#ai-result")).toContainText("headless");
    expect(submissions[2].browserMode).toBe("headless");
});

test("Direct selected skill executes through real MCP without asking the model", async ({ request }) => {
    class UnusedModel extends OllamaModel {
        override async chat(): Promise<string> { throw new Error("Direct skills must not require model planning"); }
    }
    const assistant = new AutomationAssistant("http://127.0.0.1:4181", "test-token", new UnusedModel("unused"));
    const result = await assistant.respond({ prompt: "Run local scenario TC001", website: "local", browserMode: "headless", skill: { mode: "quick", scenarioId: "TC001" } });
    expect(result.tool).toBe("start_run");
    expect(result.model).toBe("Selected skill");
    await expect.poll(async () => (await (await request.get("/api/runs/" + result.runId)).json()).status, { timeout: 60000 }).toBe("passed");
    const rejected = await request.post("/api/assistant", { data: { prompt: "Run SQL skill", website: "local", skill: { mode: "quick", scenarioId: "DB001" } } });
    expect(rejected.status()).toBe(400);
});
