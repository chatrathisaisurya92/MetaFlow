import { defineConfig } from "@playwright/test";
export default defineConfig({
    testDir: "./tests/external",
    workers: 1,
    timeout: 90000,
    use: { browserName: "chromium", trace: "retain-on-failure", screenshot: "only-on-failure" },
    outputDir: "external-test-results",
    reporter: [["list"], ["html", { outputFolder: "external-report", open: "never" }]]
});
