import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

export function openDatabase(filename = process.env.METAFLOW_DB_PATH ?? "var/metaflow.sqlite"): DatabaseSync {
    if (filename !== ":memory:") mkdirSync(dirname(resolve(filename)), { recursive: true });
    const database = new DatabaseSync(filename);
    try {
        database.exec(readFileSync(resolve("sql/schema.sql"), "utf8"));
        return database;
    } catch (error) {
        database.close();
        throw error;
    }
}
