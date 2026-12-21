import { expect } from "@playwright/test";

import type {
    ActionHandler
} from "../models/browser-action.js";

export const waitForStateAction:
    ActionHandler = async (locator, step) => {

        if (!step.state) {

            throw new Error(
                "Element state is required"
            );
        }

        await locator.waitFor({

            state: step.state,

            timeout: step.timeout ?? 5000
        });
    };

export const verifyVisibleAction:
    ActionHandler = async (locator, step) => {

        await expect(locator).toBeVisible({

            timeout: step.timeout ?? 5000
        });
    };

export const verifyEnabledAction:
    ActionHandler = async (locator, step) => {

        await expect(locator).toBeEnabled({

            timeout: step.timeout ?? 5000
        });
    };
