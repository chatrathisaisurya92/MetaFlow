export type ActionType =
    | "fill"
    | "click"
    | "dropdown"
    | "verify";

export type ExecutionStatus =
    | "Passed"
    | "Failed"
    | "Skipped";

export interface TestStep {
    readonly id: string;
    action: ActionType;
    field: string;
    enabled: boolean;
    value?: string;
    expected?: string;
    actual?: string;
}

export interface Scenario {
    readonly id: string;
    name: string;
    steps: TestStep[];
}

export interface StepResult {
    stepId: string;
    field: string;
    status: ExecutionStatus;
    duration: number;
    error?: string;
}

export interface ExecutionResult {
    scenarioId: string;
    scenarioName: string;
    status: ExecutionStatus;
    duration: number;
    steps: StepResult[];
}
