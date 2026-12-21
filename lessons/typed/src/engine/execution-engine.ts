import type { ActionHandler } from "../actions/action-handler.js";
import type { ActionType, ExecutionResult, Scenario, StepResult } from "../models/types.js";
import { Logger } from "../utils/logger.js";
import { ExecutionError } from "../utils/errors.js";

export class ExecutionEngine {
    constructor(private readonly handlers: Record<ActionType, ActionHandler>, private readonly logger = new Logger()) {}
    async run(scenario: Scenario): Promise<ExecutionResult> {
        const start = Date.now();
        const steps: StepResult[] = [];
        for (const step of scenario.steps) {
            const started = Date.now();
            const result: StepResult = { stepId: step.id, field: step.field, status: "Skipped", duration: 0 };
            if (step.enabled) {
                try {
                    await this.handlers[step.action].execute(step);
                    result.status = "Passed";
                    this.logger.info(step.field);
                } catch (cause) {
                    const error = new ExecutionError(String(cause), step.id, { cause });
                    result.status = "Failed";
                    result.error = error.message;
                    this.logger.error(error.message);
                }
            }
            result.duration = Date.now() - started;
            steps.push(result);
        }
        const status = steps.some(step => step.status === "Failed") ? "Failed" : steps.some(step => step.status === "Passed") ? "Passed" : "Skipped";
        return { scenarioId: scenario.id, scenarioName: scenario.name, status, duration: Date.now() - start, steps };
    }
}
