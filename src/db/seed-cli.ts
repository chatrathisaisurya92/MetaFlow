import { openDatabase } from "./database.js";
import { MetadataStore } from "./metadata-store.js";
import { seedMetadata } from "./seed.js";

async function main() {
    const database = openDatabase();
    try {
        const store = new MetadataStore(database);
        await seedMetadata(store);
        console.table(store.list());
    } finally {
        database.close();
    }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
