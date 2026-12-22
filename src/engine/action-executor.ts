import type { Locator } from "@playwright/test";
import type { ActionType } from "./types.js";
import type { ActionParameters, ExecutionContext } from "../models/browser-action.js";
import { ActionRegistry } from "../core/action-registry.js";

export class ActionExecutor {

    constructor(private readonly registry = new ActionRegistry()) {}

    async execute(
        action: ActionType,
        locator: Locator,
        value?: string,
        parameters: Omit<ActionParameters, "value"> = { fieldName: action },
        context: ExecutionContext = { retainedData: Object.create(null) }
    ): Promise<void> {

        const handler = this.registry.get(action);
        await handler(locator, { ...parameters, value }, context);
    }
}
