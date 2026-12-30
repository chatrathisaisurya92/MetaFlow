import type { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import type { ExecutionReport } from "../engine/execution-report.js";
import type { Website } from "../engine/websites.js";

export type BrowserMode = "headless" | "headed";
export type BrowserEngine = "chromium" | "firefox" | "webkit";

export interface Run {
    id: string;
    scenarios: string[];
    browserMode?: BrowserMode;
    browserEngine?: BrowserEngine;
    website?: Website;
    status: "queued" | "running" | "passed" | "failed";
    createdAt: string;
    startedAt?: string;
    finishedAt?: string;
    reports: ExecutionReport[];
    error?: string;
    trace?: string;
    previousId?: string;
}

export class RunStore {
    constructor(private readonly db: DatabaseSync) {
        db.exec("CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)))");
    }
    create(scenarios: string[], previousId?: string, browserMode: BrowserMode = "headless", website: Website = "local", browserEngine: BrowserEngine = "chromium"): Run {
        const run: Run = { id: randomUUID(), scenarios, browserMode, website, browserEngine, status: "queued", createdAt: new Date().toISOString(), reports: [], previousId };
        this.db.prepare("INSERT INTO runs VALUES (?, ?, ?)").run(run.id, run.createdAt, JSON.stringify(run));
        return run;
    }
    save(run: Run): void {
        this.db.prepare("UPDATE runs SET body = ? WHERE id = ?").run(JSON.stringify(run), run.id);
    }
    get(id: string): Run | undefined {
        const row = this.db.prepare("SELECT body FROM runs WHERE id = ?").get(id);
        return row ? JSON.parse(String(row.body)) : undefined;
    }
    list(): Run[] {
        return this.db.prepare("SELECT body FROM runs ORDER BY created_at DESC, id DESC").all().map(row => JSON.parse(String(row.body)));
    }
    recover(): void {
        for (const run of this.list()) {
            if (run.status === "queued" || run.status === "running") {
                this.save({ ...run, status: "failed", error: "Interrupted by server restart", finishedAt: new Date().toISOString() });
            }
        }
    }
}
