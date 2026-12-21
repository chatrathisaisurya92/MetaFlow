import {
    test,
    type Page
} from "@playwright/test";

import type {
    ScreenMetadata,
    ScenarioMetadata,
    TestData
} from "./types.js";

import {
    LocatorResolver
} from "./locator-resolver.js";

import {
    ActionExecutor
} from "./action-executor.js";

export class ExecutionEngine {

    constructor(

        private readonly resolver: LocatorResolver,

        private readonly executor: ActionExecutor

    ) {}

    async run(
        page: Page,
        screen: ScreenMetadata,
        scenario: ScenarioMetadata,
        data: TestData
    ): Promise<void> {

        if (screen.screenId !== scenario.screenId) {

            throw new Error(
                "Scenario and screen metadata mismatch"
            );
        }

        await page.goto(screen.url);

        for (
            const [index, step]
            of scenario.steps.entries()
        ) {

            const stepName =
                `${scenario.id} | Step ${index + 1} | ${step.action} | ${step.field}`;

            await test.step(stepName, async () => {

                try {

                    const locator =
                        this.resolver.resolve(
                            page,
                            screen,
                            step.field
                        );

                    let value: string | undefined;

                    if (step.dataKey !== undefined) {

                        if (!Object.hasOwn(data, step.dataKey)) {

                            throw new Error(
                                `Test data missing: ${step.dataKey}`
                            );
                        }

                        value = data[step.dataKey];
                    }

                    await this.executor.execute(
                        step.action,
                        locator,
                        value
                    );

                    console.log(
                        `PASS: ${stepName}`
                    );

                } catch (error) {

                    throw new Error(
                        `FAILED: ${stepName}`,
                        { cause: error }
                    );
                }
            });
        }
    }
}
