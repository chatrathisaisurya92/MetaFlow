import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/basic",
  reporter: "list",
  use: { browserName: "chromium", headless: true, trace: "retain-on-failure" },
  webServer: { command: "npx http-server demo -a 127.0.0.1 -p 4173 -c-1", url: "http://127.0.0.1:4173/customer-basic.html", reuseExistingServer: false },
  timeout: 30000
});
