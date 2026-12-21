import type { Page } from "playwright";

export type LocatorType =
    | "label"
    | "role"
    | "text"
    | "placeholder"
    | "testId"
    | "css"
    | "xpath";

export type AccessibleRole =
    Parameters<Page["getByRole"]>[0];

export type LocatorMetadata =
    | {
        type: "role";
        value: AccessibleRole;
        name?: string;
        exact?: boolean;
    }
    | {
        type: Exclude<LocatorType, "role">;
        value: string;
        exact?: boolean;
    };

export interface BrowserStep {

    id: string;

    fieldName: string;

    action:
        | "fill"
        | "click"
        | "select"
        | "verify";

    locator: LocatorMetadata;

    value?: string;
}
