import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export type Entity = { id: string; createdAt: string };
export class QualityStore {
    constructor(private readonly db: DatabaseSync) {
        db.exec("CREATE TABLE IF NOT EXISTS quality_entities (kind TEXT NOT NULL, id TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), PRIMARY KEY(kind,id))");
    }
    list<T extends Entity>(kind: string): T[] {
        return this.db.prepare("SELECT body FROM quality_entities WHERE kind=? ORDER BY rowid DESC").all(kind).map(row => JSON.parse(String(row.body)));
    }
    get<T extends Entity>(kind: string, id: string): T | undefined {
        const row = this.db.prepare("SELECT body FROM quality_entities WHERE kind=? AND id=?").get(kind, id);
        return row && JSON.parse(String(row.body));
    }
    save<T extends Entity>(kind: string, entity: T): T {
        this.db.prepare("INSERT INTO quality_entities VALUES (?,?,?) ON CONFLICT(kind,id) DO UPDATE SET body=excluded.body").run(kind, entity.id, JSON.stringify(entity));
        return entity;
    }
    create<T>(kind: string, data: T): T & Entity {
        return this.save(kind, { ...data, id: randomUUID(), createdAt: new Date().toISOString() });
    }
    delete(kind: string, id: string): void {
        this.db.prepare("DELETE FROM quality_entities WHERE kind=? AND id=?").run(kind, id);
    }
}
