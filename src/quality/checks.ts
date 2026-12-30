import { chromium, firefox, webkit } from "playwright";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import Ajv from "ajv";
import { PNG } from "pngjs";
import type { BrowserEngine } from "../api/run-store.js";

export const browserEngines = { chromium, firefox, webkit };
export const auditTargets = {
    customer: { name: "Local customer form", url: "/customer.html" },
    orders: { name: "Local orders", url: "/orders.html" },
    toolshop: { name: "Toolshop home", url: "https://practicesoftwaretesting.com/" },
    exercise: { name: "Automation Exercise home", url: "https://www.automationexercise.com/" }
} as const;
export const contracts = {
    health: { name: "MetaFlow health", url: "/api/health", schema: { type: "object", required: ["status"], properties: { status: { const: "ok" } } } },
    toolshop: { name: "Toolshop product catalog", url: "https://api.practicesoftwaretesting.com/products", schema: { type: "object", required: ["data"], properties: { data: { type: "array", items: { type: "object", required: ["id", "name"], properties: { id: { type: "string" }, name: { type: "string" } } } } } } },
    exercise: { name: "Automation Exercise products", url: "https://www.automationexercise.com/api/productsList", schema: { type: "object", required: ["responseCode", "products"], properties: { responseCode: { const: 200 }, products: { type: "array", items: { type: "object", required: ["id", "name"], properties: { id: { type: "number" }, name: { type: "string" } } } } } } }
} as const;
export type AuditTarget = keyof typeof auditTargets;
export type ContractTarget = keyof typeof contracts;
export type QualityInput =
    | { kind: "accessibility" | "visual"; target: AuditTarget; browser: BrowserEngine; baseline?: boolean; threshold?: number }
    | { kind: "contract"; target: ContractTarget; schema?: Record<string, unknown>; expectedStatus: number }
    | { kind: "performance"; engine: "native" | "k6"; requests: number; concurrency: number; maxP95: number };
export type QualityResult = { passed: boolean; summary: string; metrics: Record<string, number | string>; details?: unknown; artifacts?: string[] };

export class QualityChecks {
    constructor(private readonly baseUrl: string, public readonly directory = resolve(process.env.METAFLOW_QUALITY_ARTIFACTS ?? "artifacts/quality")) {}
    private async folder(id: string) { const folder = join(this.directory, id); await mkdir(folder, { recursive: true }); return folder; }
    async execute(id: string, input: QualityInput): Promise<QualityResult> {
        if (input.kind === "performance") return input.engine === "k6" ? this.k6(id, input) : this.performance(input);
        if (input.kind === "contract") return this.contract(input);
        return this.browser(id, input);
    }
    private async browser(id: string, input: Extract<QualityInput, { kind: "accessibility" | "visual" }>): Promise<QualityResult> {
        const browser = await browserEngines[input.browser].launch({ headless: true });
        try {
            const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, locale: "en-US", timezoneId: "UTC" });
            const response = await page.goto(new URL(auditTargets[input.target].url, this.baseUrl).href, { waitUntil: "domcontentloaded", timeout: 30000 });
            if (!response?.ok()) throw new Error("Navigation HTTP " + response?.status());
            if (input.kind === "accessibility") {
                await page.addScriptTag({ path: resolve("node_modules/axe-core/axe.min.js") });
                const result = await page.evaluate(async () => {
                    const axe = (window as unknown as { axe: { run: (options: object) => Promise<{ violations: Array<{ id: string; impact: string; description: string; help: string; helpUrl: string; nodes: Array<{ target: string[]; failureSummary: string }> }>; passes: unknown[]; incomplete: unknown[] }> } }).axe;
                    return axe.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
                });
                const details = result.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, description: v.description, helpUrl: v.helpUrl, nodes: v.nodes.slice(0, 20).map(n => ({ target: n.target, failureSummary: n.failureSummary })) }));
                return { passed: !details.length, summary: details.length ? details.length + " accessibility rules violated" : "No violations detected by the configured axe rules", metrics: { violations: details.length, passedRules: result.passes.length, manualReview: result.incomplete.length }, details };
            }
            const folder = await this.folder(id);
            await page.evaluate(() => document.fonts.ready.then(() => undefined));
            const shot = await page.screenshot({ animations: "disabled", caret: "hide", timeout: 10000 });
            await writeFile(join(folder, "current.png"), shot);
            const key = createHash("sha256").update(input.target + ":" + input.browser + ":1280x800").digest("hex");
            const baselinePath = join(this.directory, "baseline-" + key + ".png");
            if (input.baseline) {
                await writeFile(baselinePath, shot);
                return { passed: true, summary: "Baseline saved by explicit request", metrics: { browser: input.browser, viewport: "1280x800" }, artifacts: ["current.png"] };
            }
            let old: Buffer;
            try { old = await readFile(baselinePath); } catch { throw new Error("No baseline has been approved for this target and browser. Capture a baseline first."); }
            await writeFile(join(folder, "baseline.png"), old);
            const before = PNG.sync.read(old), after = PNG.sync.read(shot);
            if (before.width !== after.width || before.height !== after.height) return { passed: false, summary: "Screenshot dimensions changed", metrics: { changedPercent: 100 }, artifacts: ["baseline.png", "current.png"] };
            const diff = new PNG({ width: after.width, height: after.height });
            let changed = 0;
            for (let i = 0; i < after.data.length; i += 4) {
                const delta = Math.max(...[0,1,2].map(channel => Math.abs(before.data[i+channel] - after.data[i+channel])));
                const different = delta > 24;
                if (different) changed++;
                diff.data[i] = different ? 255 : Math.round(after.data[i]*.35+165);
                diff.data[i+1] = different ? 0 : Math.round(after.data[i+1]*.35+165);
                diff.data[i+2] = different ? 70 : Math.round(after.data[i+2]*.35+165);
                diff.data[i+3] = 255;
            }
            await writeFile(join(folder, "diff.png"), PNG.sync.write(diff));
            const percent = changed / (after.width * after.height) * 100;
            return { passed: percent <= (input.threshold ?? 1), summary: percent.toFixed(3) + "% changed pixels", metrics: { changedPercent: Number(percent.toFixed(4)), thresholdPercent: input.threshold ?? 1 }, artifacts: ["baseline.png","current.png","diff.png"] };
        } finally { await browser.close(); }
    }
    private async contract(input: Extract<QualityInput, { kind: "contract" }>): Promise<QualityResult> {
        const contract = contracts[input.target];
        const schema = input.schema ?? contract.schema;
        // Compile before contacting the target. No remote-schema loader is configured.
        const validate = new Ajv({ allErrors: true, strict: false }).compile(schema);
        const start = performance.now();
        const response = await fetch(new URL(contract.url, this.baseUrl), { redirect: "error", signal: AbortSignal.timeout(20000) });
        const elapsed = Math.round(performance.now() - start);
        let data: unknown;
        try { data = await response.json(); } catch { return { passed: false, summary: "Response is not valid JSON", metrics: { httpStatus: response.status, elapsedMs: elapsed } }; }
        const valid = validate(data);
        const passed = valid && response.status === input.expectedStatus;
        return { passed, summary: passed ? "HTTP status and OpenAPI-compatible response schema verified" : "Contract mismatch", metrics: { httpStatus: response.status, expectedStatus: input.expectedStatus, elapsedMs: elapsed, schemaValid: String(valid) }, details: validate.errors ?? [] };
    }
    private async performance(input: Extract<QualityInput, { kind: "performance" }>): Promise<QualityResult> {
        const timings: number[] = []; let failures = 0; let next = 0;
        const start = performance.now();
        await Promise.all(Array.from({ length: input.concurrency }, async () => {
            while (next++ < input.requests) {
                const before = performance.now();
                try {
                    const response = await fetch(this.baseUrl + "/api/health", { signal: AbortSignal.timeout(5000), redirect: "error" });
                    if (!response.ok) failures++;
                    await response.arrayBuffer();
                } catch { failures++; }
                finally { timings.push(performance.now() - before); }
            }
        }));
        const elapsed = performance.now()-start;
        timings.sort((a,b)=>a-b);
        const p95 = timings[Math.max(0,Math.ceil(timings.length*.95)-1)];
        return { passed: failures === 0 && p95 <= input.maxP95, summary: "Bounded local HTTP load test completed", metrics: { engine: "native", requests: timings.length, failures, meanMs: Number((timings.reduce((a,b)=>a+b,0)/timings.length).toFixed(2)), p95Ms: Number(p95.toFixed(2)), requestsPerSecond: Number((timings.length/(elapsed/1000)).toFixed(2)), thresholdMs: input.maxP95 } };
    }
    private async k6(id: string, input: Extract<QualityInput, { kind: "performance" }>): Promise<QualityResult> {
        const folder = await this.folder(id);
        const file = join(folder,"k6-summary.json");
        const execute = promisify(execFile);
        let exitCode = 0;
        try {
            const windowsK6 = join(process.env.ProgramFiles ?? "C:/Program Files","k6","k6.exe");
            const executable = process.env.METAFLOW_K6_EXECUTABLE ?? (process.platform==="win32"&&existsSync(windowsK6)?windowsK6:"k6");
            await execute(executable, ["run", "--quiet", resolve("performance/local-health.js")], {
                timeout: 120000, maxBuffer: 1024*1024,
                env: { ...process.env, MF_K6_URL: this.baseUrl + "/api/health", MF_K6_REQUESTS: String(input.requests), MF_K6_VUS: String(input.concurrency), MF_K6_P95: String(input.maxP95), MF_K6_SUMMARY: file }
            });
        } catch (error) {
            const failure = error as NodeJS.ErrnoException;
            if (failure.code === "ENOENT") throw new Error("k6 executable not found. Install k6 or set METAFLOW_K6_EXECUTABLE, or select the native load runner.");
            exitCode = Number(failure.code) || 1;
        }
        const summary = JSON.parse(await readFile(file, "utf8"));
        const duration = summary.metrics?.http_req_duration?.values ?? {};
        return { passed: exitCode === 0, summary: "k6 completed with exit code " + exitCode, metrics: { engine: "k6", requests: summary.metrics?.http_reqs?.values?.count ?? 0, p95Ms: duration["p(95)"] ?? 0, meanMs: duration.avg ?? 0, failureRate: summary.metrics?.http_req_failed?.values?.rate ?? 0, thresholdMs: input.maxP95 }, artifacts:["k6-summary.json"] };
    }
}
