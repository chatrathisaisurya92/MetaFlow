import {
    defineConfig,
    devices
} from "@playwright/test";

export default defineConfig({

    testDir: "./tests/parallel",

    fullyParallel: true,

    workers: 3,

    retries: 1,

    timeout: 30000,

    expect: {

        timeout: 5000
    },

    reporter: [

        ["list"],

        ["html", {
            open: "never",
            outputFolder: "parallel-report"
        }],

        ["json", {
            outputFile:
                "artifacts/parallel-results.json"
        }]
    ],

    outputDir: "parallel-test-results",

    use: {

        ...devices["Desktop Chrome"],

        baseURL: "http://127.0.0.1:4174",

        screenshot: "only-on-failure",

        trace: "retain-on-failure"
    },

    webServer: {

        command:
            "npx http-server demo -a 127.0.0.1 -p 4174 -c-1",

        url:
            "http://127.0.0.1:4174/orders.html",

        reuseExistingServer: false
    }
});
