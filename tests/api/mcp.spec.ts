import { test, expect } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { resolve } from "node:path";

test("MCP tools, resources and prompts integrate with the local API", async () => {
    const client = new Client({ name: "metaflow-test", version: "1.0.0" });
    const transport = new StdioClientTransport({
        command: process.execPath, args: [resolve("node_modules/tsx/dist/cli.mjs"), resolve("src/mcp/server.ts")],
        env: { ...Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === "string")), METAFLOW_BASE_URL: "http://127.0.0.1:4181", METAFLOW_API_TOKEN: "test-token" }
    });
    try {
        await client.connect(transport);
        expect((await client.listTools()).tools.map(tool => tool.name)).toEqual(expect.arrayContaining(["list_scenarios","start_run","get_run","rerun"]));
        const catalog = await client.callTool({ name: "list_scenarios", arguments: {} });
        expect(JSON.stringify(catalog)).toContain("TC001");
        expect(JSON.stringify(await client.readResource({ uri: "metaflow://scenarios" }))).toContain("TC018");
        const run = await client.callTool({ name:"start_run", arguments:{ mode:"quick",scenarioId:"TC001" } });
        const returned = run.content as Array<{ text: string }>;
        const id = JSON.parse(returned[0].text).id;
        expect(id).toBeTruthy();
        await expect.poll(async () => {
            const status = await client.callTool({ name:"get_run",arguments:{runId:id} });
            return JSON.parse((status.content as Array<{text:string}>)[0].text).status;
        }, { timeout: 60000 }).toBe("passed");
        expect(JSON.stringify(await client.getPrompt({ name:"analyze-run",arguments:{runId:id} }))).toContain("first failed step");
    } finally {
        await client.close();
    }
});
