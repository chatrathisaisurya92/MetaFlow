import type { Page } from "@playwright/test";
import type { ScreenMetadata, ScenarioMetadata, TestData } from "./types.js";
import type { ExecutionReport } from "./execution-report.js";
import { ExecutionEngine } from "./execution-engine.js";
import { MetadataValidator } from "./metadata-validator.js";
import type { ExecutionContext } from "../models/browser-action.js";

export interface WorkflowStage {
    screen: ScreenMetadata;
    scenario: ScenarioMetadata;
    data: TestData;
}

export class WorkflowRunner {
    constructor(private readonly engine: ExecutionEngine, private readonly validator = new MetadataValidator()) {}

    async run(page: Page, stages: WorkflowStage[], context: ExecutionContext = { retainedData: Object.create(null) }): Promise<ExecutionReport[]> {
        for (const stage of stages) this.validator.validateExecution(stage.screen, stage.scenario, stage.data);
        const reports: ExecutionReport[] = [];
        for (const stage of stages) {
            reports.push(await this.engine.run(page, stage.screen, stage.scenario, stage.data, context));
        }
        return reports;
    }
}
