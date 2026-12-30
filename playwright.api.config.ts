import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
process.env.METAFLOW_TEST_DB ??= resolve("artifacts", "api-" + randomUUID() + ".sqlite");
export default defineConfig({
    testDir: "./tests/api", workers: 1, timeout: 120000,
    outputDir: "api-test-results", reporter: [["list"],["html",{open:"never",outputFolder:"api-report"}]],
    use: { baseURL: "http://127.0.0.1:4181", browserName: "chromium", extraHTTPHeaders: { Authorization: "Bearer test-token" } },
    webServer: { command: "npm run start", url: "http://127.0.0.1:4181/api/health", reuseExistingServer: false, timeout: 60000,
        env: { METAFLOW_ACCOUNT_DB: "sqlite", METAFLOW_PORT:"4181", METAFLOW_DB_PATH:process.env.METAFLOW_TEST_DB, METAFLOW_API_TOKEN:"test-token", METAFLOW_ARTIFACTS:"artifacts/api-runs", METAFLOW_QUALITY_ARTIFACTS:process.env.METAFLOW_TEST_DB + "-quality" } }
});
