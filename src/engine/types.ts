export type ActionType =
    | "fill"
    | "select"
    | "click"
    | "verifyText";

export type FieldType =
    | "textbox"
    | "dropdown"
    | "button"
    | "text";

export interface FieldMetadata {

    type: FieldType;

    locator: string;
}

export interface ScreenMetadata {

    screenId: string;

    url: string;

    fields: Record<string, FieldMetadata>;
}

export interface StepMetadata {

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
