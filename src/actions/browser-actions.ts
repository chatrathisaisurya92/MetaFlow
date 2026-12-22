import { expect } from "@playwright/test";

import type {
    ActionHandler,
    ActionParameters
} from "../models/browser-action.js";

function requireValue(
    step: ActionParameters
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
            requireValue(step), { timeout: step.timeout }
        );
    };

export const clickAction: ActionHandler =
    async (locator, step) => {

        await locator.click({ timeout: step.timeout });
    };

export const selectAction: ActionHandler =
    async (locator, step) => {

        await locator.selectOption(
            requireValue(step), { timeout: step.timeout }
        );
    };

export const checkAction: ActionHandler =
    async (locator, step) => {

        await locator.check({ timeout: step.timeout });
    };

export const uncheckAction: ActionHandler =
    async (locator, step) => {

        await locator.uncheck({ timeout: step.timeout });
    };

export const pressAction: ActionHandler =
    async (locator, step) => {

        await locator.press(
            requireValue(step), { timeout: step.timeout }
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
            requireValue(step), { timeout: step.timeout }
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
            await locator.inputValue({ timeout: step.timeout });

        context.retainedData[step.retainAs] =
            value;

        console.log(
            `Retained ${step.retainAs}: ${value}`
        );
    };
