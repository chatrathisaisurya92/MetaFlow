import { expect } from "@playwright/test";

import type {
    ActionHandler,
    ActionStep
} from "../models/browser-action.js";

function requireValue(
    step: ActionStep
): string {

    if (typeof step.value !== "string") {

        throw new Error(
            `Missing value for ${step.fieldName}`
        );
    }

    return step.value;
}

export const fillAction: ActionHandler =
    async (locator, step) => {

        await locator.fill(
            requireValue(step)
        );
    };

export const clickAction: ActionHandler =
    async (locator) => {

        await locator.click();
    };

export const selectAction: ActionHandler =
    async (locator, step) => {

        await locator.selectOption(
            requireValue(step)
        );
    };

export const checkAction: ActionHandler =
    async (locator) => {

        await locator.check();
    };

export const uncheckAction: ActionHandler =
    async (locator) => {

        await locator.uncheck();
    };

export const pressAction: ActionHandler =
    async (locator, step) => {

        await locator.press(
            requireValue(step)
        );
    };

export const verifyTextAction: ActionHandler =
    async (locator, step) => {

        await expect(locator).toHaveText(
            requireValue(step),
            { timeout: step.timeout ?? 5000 }
        );
    };

export const verifyValueAction: ActionHandler =
    async (locator, step) => {

        await expect(locator).toHaveValue(
            requireValue(step)
        );
    };

export const retainValueAction: ActionHandler =
    async (locator, step, context) => {

        if (!step.retainAs?.trim()) {

            throw new Error(
                "Retention key is required"
            );
        }

        const value =
            await locator.inputValue();

        context.retainedData[step.retainAs] =
            value;

        console.log(
            `Retained ${step.retainAs}: ${value}`
        );
    };
