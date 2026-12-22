import type { Locator } from "playwright";

import type { LocatorMetadata } from "./locator.js";

export type ActionName =
    | "fill"
    | "click"
    | "select"
    | "check"
    | "uncheck"
    | "press"
    | "verifyText"
    | "verifyValue"
    | "retainValue"
    | "waitForState"
    | "verifyVisible"
    | "verifyEnabled";

export interface ActionStep {

    id: string;

    fieldName: string;

    action: ActionName;

    locator: LocatorMetadata;

    value?: string;

    retainAs?: string;
    state?: 'attached' | 'detached' | 'visible' | 'hidden';
    timeout?: number;
}

export interface ExecutionContext {

    retainedData: Record<string, string>;
}

export type ActionParameters = Pick<ActionStep, "fieldName" | "value" | "retainAs" | "state" | "timeout">;

export type ActionHandler = (

    locator: Locator,

    step: ActionParameters,

    context: ExecutionContext

) => Promise<void>;
