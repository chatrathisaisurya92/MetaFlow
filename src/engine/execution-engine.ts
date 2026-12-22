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

import { MetadataValidator } from "./metadata-validator.js";
import type { ExecutionContext } from "../models/browser-action.js";

export class ExecutionEngine {

    constructor(

        private readonly resolver: LocatorResolver,

        private readonly executor: ActionExecutor,
        private readonly validator = new MetadataValidator()

    ) {}

    async run(
        page: Page,
        screen: ScreenMetadata,
        scenario: ScenarioMetadata,
        data: TestData,
        context: ExecutionContext = { retainedData: Object.create(null) }
    ): Promise<void> {

        this.validator.validateExecution(screen, scenario, data);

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

                    const value = step.dataKey === undefined ? undefined : data[step.dataKey];

                    await this.executor.execute(
                        step.action,
                        locator,
                        value,
                        {
                            fieldName: step.field,
                            timeout: step.timeout,
                            state: step.state,
                            retainAs: step.retainAs
                        },
                        context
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
