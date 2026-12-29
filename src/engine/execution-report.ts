export interface StepReport {
    index: number;
    field: string;
    action: string;
    status: "passed" | "skipped" | "failed";
    durationMs: number;
    message?: string;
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
}

export class ExecutionFailure extends Error {
    constructor(message: string, public readonly report: ExecutionReport, cause: unknown) {
        super(message, { cause });
        this.name = "ExecutionFailure";
    }
}
