import { MetadataLoader } from "../engine/metadata-loader.js";
import { MetadataStore } from "./metadata-store.js";

export async function seedMetadata(store: MetadataStore): Promise<void> {
    const loader = new MetadataLoader();
    const [screen, scenario, data] = await Promise.all([
        loader.loadScreen("metadata/screens/customer.json"),
        loader.loadScenario("scenarios/create-customer.json"),
        loader.loadTestData("test-data/customer-data.json")
    ]);
    store.save({ screen, scenario, data });
    for (const stage of await loader.loadWorkflow("workflows/customer-order.json")) store.save(stage);
    for (const [file, screenFile] of [["toolshop-search", "toolshop"], ["toolshop-cart", "toolshop"], ["exercise-search", "automation-exercise"], ["exercise-cart", "automation-exercise"]]) {
        const [screen, scenario, data] = await Promise.all([
            loader.loadScreen(`metadata/screens/${screenFile}.json`),
            loader.loadScenario(`scenarios/${file}.json`),
            loader.loadTestData(`test-data/${file}.json`)
        ]);
        store.save({ screen, scenario, data });
    }
}
