import Ajv, { type ValidateFunction } from "ajv";
import screenSchema from "../../metadata/schemas/screen.schema.json";
import scenarioSchema from "../../metadata/schemas/scenario.schema.json";
import testDataSchema from "../../metadata/schemas/test-data.schema.json";
import workflowSchema from "../../metadata/schemas/workflow.schema.json";
import type { ScreenMetadata, ScenarioMetadata, TestData, WorkflowManifest } from "./types.js";

const ajv = new Ajv({ allErrors: true, strict: true });

const screenValidator = ajv.compile<ScreenMetadata>(screenSchema);
const scenarioValidator = ajv.compile<ScenarioMetadata>(scenarioSchema);
const testDataValidator = ajv.compile<TestData>(testDataSchema);
const workflowValidator = ajv.compile<WorkflowManifest>(workflowSchema);

function validate<T>(validator: ValidateFunction<T>, value: unknown, source: string): T {
    if (!validator(value)) {
        const details = (validator.errors ?? []).map(error =>
            `${error.instancePath || "/"} ${error.message}`
        ).join("; ");
        throw new Error(`Invalid metadata in ${source}: ${details}`);
    }
    return value;
}

export class MetadataValidator {
    screen(value: unknown, source = "screen"): ScreenMetadata {
        return validate(screenValidator, value, source);
    }

    scenario(value: unknown, source = "scenario"): ScenarioMetadata {
        return validate(scenarioValidator, value, source);
    }

    testData(value: unknown, source = "test data"): TestData {
        return validate(testDataValidator, value, source);
    }

    workflow(value: unknown, source = "workflow"): WorkflowManifest {
        return validate(workflowValidator, value, source);
    }

    validateExecution(screen: ScreenMetadata, scenario: ScenarioMetadata, data: TestData): void {
        this.screen(screen);
        this.scenario(scenario);
        this.testData(data);

        if (screen.screenId !== scenario.screenId) {
            throw new Error(`Scenario and screen metadata mismatch: ${scenario.screenId} != ${screen.screenId}`);
        }

        for (const [index, step] of scenario.steps.entries()) {
            const location = `${scenario.id} | Step ${index + 1}`;
            if (!Object.hasOwn(screen.fields, step.field)) {
                throw new Error(`${location}: Field not found: ${screen.screenId}.${step.field}`);
            }
            if (step.dataKey !== undefined && !Object.hasOwn(data, step.dataKey)) {
                throw new Error(`${location}: Test data missing: ${step.dataKey}`);
            }
            if (step.when?.source === "data" && !Object.hasOwn(data, step.when.key)) {
                throw new Error(`${location}: Condition data missing: ${step.when.key}`);
            }
        }
    }
}
