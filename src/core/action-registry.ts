import type { ActionHandler, ActionName } from "../models/browser-action.js";
import { fillAction, clickAction, selectAction, checkAction, uncheckAction, pressAction, verifyTextAction, verifyValueAction, retainValueAction } from "../actions/browser-actions.js";
import { waitForStateAction, verifyVisibleAction, verifyEnabledAction } from "../actions/synchronization-actions.js";

export class ActionRegistry {
    private readonly actions: Record<ActionName, ActionHandler> = {
        fill: fillAction, click: clickAction, select: selectAction,
        check: checkAction, uncheck: uncheckAction, press: pressAction,
        verifyText: verifyTextAction, verifyValue: verifyValueAction,
        retainValue: retainValueAction, waitForState: waitForStateAction,
        verifyVisible: verifyVisibleAction, verifyEnabled: verifyEnabledAction
    };

    get(name: ActionName): ActionHandler {
        if (!Object.hasOwn(this.actions, name)) throw new Error("Unsupported action: " + name);
        return this.actions[name];
    }

    register(name: ActionName, handler: ActionHandler): void {
        if (!Object.hasOwn(this.actions, name)) throw new Error("Unsupported action: " + name);
        this.actions[name] = handler;
    }
}
