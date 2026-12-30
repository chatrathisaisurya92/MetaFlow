import express from "express";
import { randomBytes } from "node:crypto";
import { SqlServerAccounts } from "../db/sqlserver-accounts.js";
import { AccountStore, type AccountRepository } from "../db/account-store.js";
import { accountRoutes } from "./account-routes.js";
import { resolve, basename } from "node:path";
import { openDatabase } from "../db/database.js";
import { MetadataStore } from "../db/metadata-store.js";
import { BusinessStore } from "../db/business-store.js";
import { seedMetadata } from "../db/seed.js";
import { RunStore } from "./run-store.js";
import { QualityService } from "../quality/service.js";
import { qualityRoutes } from "../quality/routes.js";
import { RunService } from "./run-service.js";
import { AutomationAssistant } from "../ai/assistant.js";
import { z } from "zod";
import { sqlServerScenarios } from "../engine/sqlserver-scenarios.js";
import { isWebsite, websites, type Website } from "../engine/websites.js";

async function main() {
    const port = Number(process.env.METAFLOW_PORT ?? 4180);
    const token = process.env.METAFLOW_API_TOKEN;
    const automationToken = randomBytes(32).toString("hex");
    const businessToken = randomBytes(32).toString("hex");
    const artifacts = process.env.METAFLOW_ARTIFACTS ?? "artifacts/service-runs";
    const db = openDatabase();
    const catalog = new MetadataStore(db);
    await seedMetadata(catalog);
    const business = new BusinessStore(db);
    const runs = new RunStore(db);
    runs.recover();
    const service = new RunService(catalog, runs, "http://127.0.0.1:" + port, businessToken, artifacts);
    const quality = new QualityService(db, catalog, service, "http://127.0.0.1:" + port);
    const assistant = new AutomationAssistant("http://127.0.0.1:" + port, automationToken);
    const app = express();
    app.use(express.json({ limit: "64kb" }));
    app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
    const accountProvider = process.env.METAFLOW_ACCOUNT_DB ?? (process.platform === "win32" ? "sqlserver" : "sqlite");
    let accounts: AccountRepository;
    if (accountProvider === "sqlserver") {
        const sqlAccounts = new SqlServerAccounts();
        await sqlAccounts.initialize(db);
        accounts = sqlAccounts;
        console.log("Accounts: SQL Server (" + (process.env.METAFLOW_SQLSERVER_DATABASE ?? "MetaFlowDB") + ")");
    } else if (accountProvider === "sqlite") {
        accounts = new AccountStore(db);
    } else {
        throw Error("METAFLOW_ACCOUNT_DB must be sqlserver or sqlite");
    }
    accountRoutes(app, accounts, automationToken, businessToken, token);
    const listScenarios = (website?: Website) => [...catalog.list(website), ...(!website || website === "sqlserver" ? sqlServerScenarios : [])];
    qualityRoutes(app, quality);
    quality.startScheduler();
    app.get("/api/websites", (_req, res) => res.json(websites));
    app.get("/api/scenarios", (req, res) => {
        const website = req.query.website;
        if (website !== undefined && !isWebsite(website)) { res.status(400).json({ error: "Unknown website" }); return; }
        res.json(listScenarios(website));
    });
    app.post("/api/assistant", async (req, res) => {
        const input = z.object({ prompt: z.string().trim().min(1).max(2000), browserMode: z.enum(["headless", "headed"]).default("headless"), browserEngine: z.enum(["chromium", "firefox", "webkit"]).default("chromium"), website: z.enum(["local", "toolshop", "automation-exercise", "sqlserver"]).default("local"), runId: z.string().uuid().optional(), analyzeOnly: z.boolean().optional(), skill: z.discriminatedUnion("mode", [z.object({ mode: z.literal("quick"), scenarioId: z.string().min(1) }), z.object({ mode: z.literal("full") })]).optional() }).safeParse(req.body);
        if (!input.success) { res.status(400).json({ error: "Enter a valid prompt and browser mode" }); return; }
        const { skill, website } = input.data;
        if (skill?.mode === "quick" && !listScenarios(website).some(row => row.scenarioId === skill.scenarioId)) {
            res.status(400).json({ error: "Skill does not belong to the selected target" }); return;
        }
        if (skill && input.data.analyzeOnly) { res.status(400).json({ error: "Select execution or analysis" }); return; }
        res.json(await assistant.respond(input.data));
    });
    app.get("/api/runs", (_req, res) => res.json(runs.list()));
    app.get("/api/runs/:id", (req, res) => {
        const run = runs.get(req.params.id);
        if (!run) { res.status(404).json({ error: "Run not found" }); return; }
        res.json(run);
    });
    app.post("/api/runs", (req, res) => {
        const { mode, scenarioId, browserMode = "headless", website = "local", browserEngine = "chromium" } = req.body ?? {};
        if (!isWebsite(website)) { res.status(400).json({ error: "Unknown website" }); return; }
        if (browserMode !== "headless" && browserMode !== "headed") { res.status(400).json({ error: "Select headless or headed browser mode" }); return; }
        if (!["chromium", "firefox", "webkit"].includes(browserEngine)) { res.status(400).json({ error: "Unknown browser engine" }); return; }
        const available = listScenarios(website).map(row => row.scenarioId);
        const ids = mode === "full" ? available : mode === "quick" ? [typeof scenarioId === "string" ? scenarioId : available[0]] : [];
        if (ids.some(id => !available.includes(id))) { res.status(400).json({ error: "Scenario does not belong to the selected website" }); return; }
        if (!ids.length) { res.status(400).json({ error: "Select quick or full mode" }); return; }
        res.status(202).json(service.submit(ids, undefined, browserMode, browserEngine));
    });
    app.post("/api/runs/:id/rerun", (req, res) => {
        const prior = runs.get(req.params.id);
        if (!prior) { res.status(404).json({ error: "Run not found" }); return; }
        if (prior.status === "running" || prior.status === "queued") { res.status(409).json({ error: "Run still active" }); return; }
        const failed = prior.reports.filter(report => report.status === "failed").map(report => report.scenarioId);
        res.status(202).json(service.submit(failed.length ? failed : prior.scenarios, prior.id, prior.browserMode, prior.browserEngine));
    });
    app.get("/api/runs/:id/artifacts/:file", (req, res) => {
        const run = runs.get(req.params.id);
        if (!run || ![run.trace, ...run.reports.flatMap(report => [report.trace, report.screenshot && basename(report.screenshot)])].includes(req.params.file)) {
            res.status(404).json({ error: "Artifact not found" }); return;
        }
        res.sendFile(resolve(artifacts, run.id, req.params.file));
    });
    app.post("/api/customers", (req, res) => {
        const { name, email, country } = req.body ?? {};
        if (![name, email, country].every(value => typeof value === "string" && value.trim()) || !email.includes("@")) {
            res.status(400).json({ error: "Valid name, email and country required" }); return;
        }
        res.status(201).json(business.createCustomer({ name, email, country }));
    });
    app.get("/api/customers/:id", (req, res) => {
        const result = business.getCustomer(Number(req.params.id));
        if (!result) { res.status(404).json({ error: "Customer not found" }); return; }
        res.json(result);
    });
    app.post("/api/orders", (req, res) => {
        const { customerId, product, quantity } = req.body ?? {};
        if (!Number.isInteger(customerId) || typeof product !== "string" || !product.trim() || !Number.isInteger(quantity) || quantity <= 0) {
            res.status(400).json({ error: "Valid customer, product and positive quantity required" }); return;
        }
        res.status(201).json(business.createOrder({ customerId, product, quantity }));
    });
    app.get("/api/orders/:id", (req, res) => {
        const result = business.getOrder(Number(req.params.id));
        if (!result) { res.status(404).json({ error: "Order not found" }); return; }
        res.json(result);
    });
    app.get("/", (_req, res) => res.sendFile(resolve("dashboard/index.html")));
    app.use("/dashboard", express.static(resolve("dashboard")));
    app.use(express.static(resolve("demo")));
    app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
        const message = error instanceof Error ? error.message : String(error);
        res.status(400).json({ error: message });
    });
    app.listen(port, process.env.METAFLOW_HOST ?? "127.0.0.1", () => console.log("MetaFlow dashboard: http://127.0.0.1:" + port));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
