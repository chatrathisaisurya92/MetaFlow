export class ExecutionError extends Error {
    constructor(message: string, readonly stepId: string, options?: ErrorOptions) {
        super(message, options);
        this.name = "ExecutionError";
    }
}
