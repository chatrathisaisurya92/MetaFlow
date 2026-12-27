import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { MetadataParser, type MetadataKind } from "./metadata-parser.js";
import { MetadataValidator } from "./metadata-validator.js";
import type { ScreenMetadata, ScenarioMetadata, TestData } from "./types.js";
import type { WorkflowStage } from "./workflow-runner.js";

export class MetadataLoader {
    constructor(
        private readonly parser = new MetadataParser(),
        private readonly validator = new MetadataValidator()
    ) {}

    // Preserve the original JSON loading API for callers that provide their own validation.
    async load<T>(filePath: string): Promise<T> {
        return await this.read(filePath) as T;
    }

    async loadScreen(filePath: string): Promise<ScreenMetadata> {
        return this.validator.screen(await this.read(filePath, "screen"), filePath);
    }

    async loadScenario(filePath: string): Promise<ScenarioMetadata> {
        return this.validator.scenario(await this.read(filePath, "scenario"), filePath);
    }

    async loadTestData(filePath: string): Promise<TestData> {
        return this.validator.testData(await this.read(filePath, "testData"), filePath);
    }

    async loadWorkflow(filePath: string): Promise<WorkflowStage[]> {
        const manifest = this.validator.workflow(await this.read(filePath), filePath);
        return Promise.all(manifest.stages.map(async stage => {
            const [screen, scenario, data] = await Promise.all([
                this.loadScreen(stage.screen), this.loadScenario(stage.scenario), this.loadTestData(stage.data)
            ]);
            return { screen, scenario, data };
        }));
    }

    private async read(filePath: string, kind?: MetadataKind): Promise<unknown> {
        try {
            const content = await readFile(filePath, "utf8");
            return this.parser.parse(content, extname(filePath).toLowerCase(), kind);
        } catch (error) {
            throw new Error(`Unable to load metadata: ${filePath}. ${String(error)}`, { cause: error });
        }
    }
}
