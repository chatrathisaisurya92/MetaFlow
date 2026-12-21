import type { TestStep } from "../models/types.js";

import type {
    ActionHandler
} from "./action-handler.js";

function delay(ms: number): Promise<void> {

    return new Promise(resolve => {
        setTimeout(resolve, ms);
    });
}

export class FillAction implements ActionHandler {

    async execute(step: TestStep): Promise<void> {

        await delay(300);

        if (!step.value?.trim()) {
            throw new Error(
                "Invalid value for " + step.field
            );
        }

        console.log(
            "Filled:", step.field, step.value
        );
    }
}

export class ClickAction implements ActionHandler {

    async execute(step: TestStep): Promise<void> {

        await delay(300);

        console.log("Clicked:", step.field);
    }
}

export class DropdownAction implements ActionHandler {

    async execute(step: TestStep): Promise<void> {

        await delay(300);

        if (!step.value?.trim()) {
            throw new Error(
                "Invalid selection for " + step.field
            );
        }

        console.log(
            "Selected:", step.field, step.value
        );
    }
}

export class VerifyAction implements ActionHandler {

    async execute(step: TestStep): Promise<void> {

        await delay(300);

        if (
            step.expected === undefined ||
            step.actual === undefined ||
            step.expected !== step.actual
        ) {
            throw new Error(
                "Verification failed: " + step.field
            );
        }

        console.log("Verified:", step.field);
    }
}
