import type { ExecutionContext } from "../models/browser-action.js";
import type { StepMetadata, TestData } from "./types.js";

function readValue(source: Record<string, string>, key: string, description: string): string {
    if (!Object.hasOwn(source, key)) throw new Error(`${description} missing: ${key}`);
    return source[key];
}

export function shouldExecute(step: StepMetadata, data: TestData, context: ExecutionContext): boolean {
    if (!step.when) return true;
    const { source, key, operator, value } = step.when;
    const actual = source === "data" ? readValue(data, key, "Condition test data") :
        readValue(context.retainedData, key, "Condition variable");
    return operator === "equals" ? actual === value : actual !== value;
}

export function resolveStepValue(step: StepMetadata, data: TestData, context: ExecutionContext): string | undefined {
    if (step.variableKey !== undefined) return readValue(context.retainedData, step.variableKey, "Retained variable");
    if (step.dataKey !== undefined) return readValue(data, step.dataKey, "Test data");
    return undefined;
}
