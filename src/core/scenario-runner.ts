import {
    expect,
    test,
    type Page
} from "@playwright/test";

export interface Step {

    action: "fill" |
            "select" |
            "click" |
            "verifyText";

    locator: string;

    value?: string;
}

export interface Scenario {

    id: string;

    name: string;

    steps: Step[];
}

export class ScenarioRunner {

    constructor(private readonly page: Page) {}

    private requireValue(step: Step): string {

        if (typeof step.value !== "string") {

            throw new Error(
                `Missing value for ${step.action}`
            );
        }

        return step.value;
    }

    async executeStep(step: Step): Promise<void> {

        const locator = this.page.locator(
            step.locator
        );

        switch (step.action) {

            case "fill":

                await locator.fill(
                    this.requireValue(step)
                );

                break;

            case "select":

                await locator.selectOption(
                    this.requireValue(step)
                );

                break;

            case "click":

                await locator.click();

                break;

            case "verifyText":

                await expect(locator).toHaveText(
                    this.requireValue(step)
                );

                break;

            default:

                throw new Error(
                    `Unsupported action: ${step.action}`
                );
        }
    }

    async executeScenario(
        scenario: Scenario
    ): Promise<void> {

        for (
            const [index, step]
            of scenario.steps.entries()
        ) {

            await test.step(

                `${scenario.id} | Step ${index + 1} | ${step.action}`,

                async () => {

                    await this.executeStep(step);

                }
            );
        }
    }
}
