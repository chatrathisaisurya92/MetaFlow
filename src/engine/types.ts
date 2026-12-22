import type { ActionName, ActionParameters } from "../models/browser-action.js";
import type { LocatorMetadata } from "../models/locator.js";

export type ActionType = ActionName;

export type FieldType =
    | "textbox"
    | "dropdown"
    | "button"
    | "checkbox"
    | "radio"
    | "text";

export interface FieldMetadata {

    type: FieldType;

    locator: string | LocatorMetadata;
}

export interface ScreenMetadata {

    screenId: string;

    url: string;

    fields: Record<string, FieldMetadata>;
}

export interface StepMetadata extends Pick<ActionParameters, "timeout" | "state" | "retainAs"> {

    field: string;

    action: ActionType;

    dataKey?: string;
}

export interface ScenarioMetadata {

    id: string;

    name: string;

    screenId: string;

    steps: StepMetadata[];
}

export type TestData = Record<string, string>;
