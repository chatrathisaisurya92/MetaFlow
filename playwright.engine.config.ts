import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/engine",
  reporter: [["list"], ["html", { open: "never", outputFolder: "engine-report" }]],
  outputDir: "engine-test-results",
  use: { baseURL: "http://127.0.0.1:4175", browserName: "chromium", trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: { command: "npx http-server demo -a 127.0.0.1 -p 4175 -c-1", url: "http://127.0.0.1:4175/customer.html", reuseExistingServer: false }
});
