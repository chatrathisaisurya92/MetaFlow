import { test } from "@playwright/test";

import { readFileSync } from "node:fs";

import {
    ScenarioRunner,
    type Scenario
} from "../../src/core/scenario-runner.js";

const scenarios: Scenario[] = JSON.parse(

    readFileSync(

        "metadata/order-scenarios.json",

        "utf8"
    )
);

test.describe.configure({

    mode: "parallel"

});

for (const scenario of scenarios) {

    test(

        `${scenario.id} - ${scenario.name}`,

        async ({ page }, testInfo) => {

            console.log(

                `Scenario: ${scenario.id}`,

                `Worker: ${testInfo.workerIndex}`,

                `Retry: ${testInfo.retry}`
            );

            await page.goto("/orders.html");

            const runner =
                new ScenarioRunner(page);

            await runner.executeScenario(
                scenario
            );
        }
    );
}
