import {
    expect,
    type Locator
} from "@playwright/test";

import type {
    ActionType
} from "./types.js";

export class ActionExecutor {

    private requireValue(
        value: string | undefined
    ): string {

        if (typeof value !== "string") {

            throw new Error(
                "Action requires a string value"
            );
        }

        return value;
    }

    async execute(
        action: ActionType,
        locator: Locator,
        value?: string
    ): Promise<void> {

        switch (action) {

            case "fill":

                await locator.fill(
                    this.requireValue(value)
                );

                break;

            case "select":

                await locator.selectOption(
                    this.requireValue(value)
                );

                break;

            case "click":

                await locator.click();

                break;

            case "verifyText":

                await expect(locator).toHaveText(
                    this.requireValue(value)
                );

                break;

            default:

                throw new Error(
                    `Unsupported action: ${action}`
                );
        }
    }
}
