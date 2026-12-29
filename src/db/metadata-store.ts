import type { DatabaseSync } from "node:sqlite";
import { MetadataValidator } from "../engine/metadata-validator.js";
import type { WorkflowStage } from "../engine/workflow-runner.js";
import { websiteForUrl, type Website } from "../engine/websites.js";

interface CatalogRow {
    scenarioId: string;
    screenId: string;
    name: string;
    website: Website;
    executionType: "ui" | "api";
}

export class MetadataStore {
    constructor(private readonly database: DatabaseSync, private readonly validator = new MetadataValidator()) {}

    save(stage: WorkflowStage): void {
        const { screen, scenario, data } = stage;
        this.validator.validateExecution(screen, scenario, data);
        this.database.exec("BEGIN IMMEDIATE");
        try {
            this.database.prepare(`
                INSERT INTO screens (screen_id, metadata_json) VALUES (?, ?)
                ON CONFLICT(screen_id) DO UPDATE SET metadata_json = excluded.metadata_json
            `).run(screen.screenId, JSON.stringify(screen));
            this.database.prepare(`
                INSERT INTO scenarios (scenario_id, screen_id, name, metadata_json) VALUES (?, ?, ?, ?)
                ON CONFLICT(scenario_id) DO UPDATE SET screen_id = excluded.screen_id, name = excluded.name,
                    metadata_json = excluded.metadata_json
            `).run(scenario.id, scenario.screenId, scenario.name, JSON.stringify(scenario));
            this.database.prepare(`
                INSERT INTO scenario_data (scenario_id, data_json) VALUES (?, ?)
                ON CONFLICT(scenario_id) DO UPDATE SET data_json = excluded.data_json
            `).run(scenario.id, JSON.stringify(data));
            this.database.exec("COMMIT");
        } catch (error) {
            this.database.exec("ROLLBACK");
            throw error;
        }
    }

    get(scenarioId: string): WorkflowStage {
        const row = this.database.prepare(`
            SELECT sc.metadata_json AS screen, s.metadata_json AS scenario, d.data_json AS data
            FROM scenarios s JOIN screens sc ON sc.screen_id = s.screen_id
            JOIN scenario_data d ON d.scenario_id = s.scenario_id WHERE s.scenario_id = ?
        `).get(scenarioId);
        if (!row) throw new Error(`Scenario not found: ${scenarioId}`);
        const stage = {
            screen: this.validator.screen(JSON.parse(String(row.screen))),
            scenario: this.validator.scenario(JSON.parse(String(row.scenario))),
            data: this.validator.testData(JSON.parse(String(row.data)))
        };
        this.validator.validateExecution(stage.screen, stage.scenario, stage.data);
        return stage;
    }

    list(website?: Website): CatalogRow[] {
        const rows = this.database.prepare(`
            SELECT s.scenario_id AS scenarioId, s.screen_id AS screenId, s.name, CASE WHEN json_type(s.metadata_json, '$.apiChecks') = 'array' THEN 'api' ELSE 'ui' END AS executionType, sc.metadata_json AS screen
            FROM scenarios s JOIN screens sc ON sc.screen_id = s.screen_id ORDER BY s.scenario_id
        `).all();
        return rows.map(row => ({ scenarioId: String(row.scenarioId), screenId: String(row.screenId), name: String(row.name), executionType: row.executionType as "ui" | "api", website: websiteForUrl(this.validator.screen(JSON.parse(String(row.screen))).url) }))
            .filter(row => website === undefined || row.website === website);
    }
}
