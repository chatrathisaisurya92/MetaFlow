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
    variableKey?: string;
    when?: StepCondition;
}

export interface StepCondition {
    source: "data" | "retained";
    key: string;
    operator: "equals" | "notEquals";
    value: string;
}

export interface ScenarioMetadata {

    id: string;

    name: string;

    screenId: string;

    steps: StepMetadata[];
    apiChecks?: ApiCheck[];
}

export interface ApiCheck {
    name: string;
    method: "GET" | "POST";
    path: string;
    form?: Record<string, string>;
    status: number;
    responseCode?: number;
    arrayKey?: string;
    itemName?: string;
    requiredKeys?: string[];
}

export type TestData = Record<string, string>;

export interface WorkflowManifest {
    id: string;
    name: string;
    stages: Array<{ screen: string; scenario: string; data: string }>;
}
