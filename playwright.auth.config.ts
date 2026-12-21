import {
    defineConfig,
    devices
} from "@playwright/test";

export default defineConfig({

    testDir: "./tests/auth",

    timeout: 30000,

    retries: 0,

    use: {

        baseURL: "http://127.0.0.1:4173",

        screenshot: "only-on-failure",

        trace: "retain-on-failure"
    },

    webServer: {

        command:
            "npx http-server demo -a 127.0.0.1 -p 4173 -c-1",

        url: "http://127.0.0.1:4173/auth/login.html",

        reuseExistingServer: false
    },

    projects: [

        {
            name: "setup",

            testMatch: /auth\.setup\.ts/,

            use: {
                ...devices["Desktop Chrome"]
            }
        },

        {
            name: "chromium",

            testMatch: /.*\.spec\.ts/,

            dependencies: ["setup"],

            use: {

                ...devices["Desktop Chrome"],

                storageState:
                    "playwright/.auth/user.json"
            }
        }
    ]
});
