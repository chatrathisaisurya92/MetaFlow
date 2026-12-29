import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const base = process.env.METAFLOW_BASE_URL ?? "http://127.0.0.1:4180";
const token = process.env.METAFLOW_API_TOKEN;
const server = new McpServer({ name: "metaflow", version: "1.0.0" });

async function request(path: string, method = "GET", body?: unknown) {
    const response = await fetch(base + "/api" + path, {
        method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(15000)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "MetaFlow API request failed: " + response.status);
    return data;
}

async function result(work: () => Promise<unknown>) {
    try {
        return { content: [{ type: "text" as const, text: JSON.stringify(await work(), null, 2) }] };
    } catch (error) {
        return { isError: true, content: [{ type: "text" as const, text: error instanceof Error ? error.message : String(error) }] };
    }
}

const websiteSchema = z.enum(["local", "toolshop", "automation-exercise", "sqlserver"]);
server.registerTool("list_scenarios", { description: "List available automation scenarios, optionally for a website", inputSchema: { website: websiteSchema.optional() } }, args => result(() => request("/scenarios" + (args.website ? "?website=" + args.website : ""))));
server.registerTool("start_run", {
    description: "Queue a quick scenario or full regression, including isolated SQL Server authentication and database verification",
    inputSchema: { mode: z.enum(["quick", "full"]), scenarioId: z.string().optional(), browserMode: z.enum(["headless", "headed"]).optional(), website: websiteSchema.optional() }
}, args => result(() => request("/runs", "POST", args)));
server.registerTool("list_runs", { description: "List previous run IDs, statuses and scenarios" }, () => result(async () => {
    const runs = await request("/runs");
    return runs.map((run: { id: string; status: string; scenarios: string[]; website?: string }) => ({ id: run.id, status: run.status, scenarios: run.scenarios, website: run.website ?? "local" }));
}));
server.registerTool("get_run", {
    description: "Read execution status, steps, errors and artifact references",
    inputSchema: { runId: z.string().uuid() }
}, args => result(() => request("/runs/" + args.runId)));
server.registerTool("rerun", {
    description: "Queue a rerun of failed scenarios or the previous selection",
    inputSchema: { runId: z.string().uuid() }
}, args => result(() => request("/runs/" + args.runId + "/rerun", "POST")));
server.registerResource("scenario-catalog", "metaflow://scenarios", { description: "Current scenario catalog", mimeType: "application/json" },
    async uri => ({ contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(await request("/scenarios")) }] }));
server.registerPrompt("analyze-run", {
    description: "Prepare a structured investigation of a MetaFlow run",
    argsSchema: { runId: z.string().uuid() }
}, async ({ runId }) => ({ messages: [{ role: "user", content: { type: "text", text:
    "Call get_run for " + runId + ". Summarize the reported status, identify the first failed step and its evidence, distinguish observation from hypothesis, then suggest a focused rerun. Ask before triggering a new run." } }] }));

server.connect(new StdioServerTransport()).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
