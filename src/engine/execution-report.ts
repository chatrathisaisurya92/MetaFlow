export interface RequestTiming {
    method: string;
    path: string;
    durationMs: number;
    status?: number;
    expectedStatus?: number;
}

export interface NavigationTiming {
    durationMs: number;
    httpStatus?: number;
    responseStartMs?: number;
    domContentLoadedMs?: number;
    loadMs?: number;
}

export interface StepReport {
    index: number;
    field: string;
    action: string;
    status: "passed" | "skipped" | "failed";
    durationMs: number;
    message?: string;
    requests?: RequestTiming[];
    locatorSuggestions?: Array<{ type: "label" | "text" | "placeholder" | "testId"; value: string; evidence: string }>;
}

export interface ExecutionReport {
    runId: string;
    scenarioId: string;
    screenId: string;
    status: "running" | "passed" | "failed";
    startedAt: string;
    finishedAt?: string;
    durationMs?: number;
    steps: StepReport[];
    error?: string;
    screenshot?: string;
    trace?: string;
    database?: string;
    navigation?: NavigationTiming;
}

export class ExecutionFailure extends Error {
    constructor(message: string, public readonly report: ExecutionReport, cause: unknown) {
        super(message, { cause });
        this.name = "ExecutionFailure";
    }
}
