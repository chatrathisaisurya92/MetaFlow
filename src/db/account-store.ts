import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export type Role = "admin" | "user";
export interface Account { id: number; name: string; email: string; role: Role; createdAt: string }
type StoredAccount = Account & { password_hash: string };
const accountColumns = "id, name, email, role, created_at AS createdAt";
export const sessionLifetime = 8 * 60 * 60 * 1000;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export class AccountStore {
    constructor(private readonly db: DatabaseSync) {}

    register(name: string, email: string, password: string): Account | undefined {
        const salt = randomBytes(16).toString("hex");
        const hash = salt + ":" + scryptSync(password, salt, 64).toString("hex");
        // A single SQLite write assigns the initial administrator atomically.
        const row = this.db.prepare(`INSERT INTO users(name,email,password_hash,role,created_at)
            VALUES (?, ?, ?, CASE WHEN EXISTS (SELECT 1 FROM users) THEN 'user' ELSE 'admin' END, ?)
            ON CONFLICT(email) DO NOTHING RETURNING ${accountColumns}`).get(name, email, hash, new Date().toISOString());
        return row as unknown as Account | undefined;
    }

    authenticate(email: string, password: string): Account | undefined {
        const row = this.db.prepare(`SELECT ${accountColumns}, password_hash FROM users WHERE email = ?`).get(email) as unknown as StoredAccount | undefined;
        const [salt, hash] = row?.password_hash.split(":") ?? ["0".repeat(32), "0".repeat(128)];
        const attempted = scryptSync(password, salt, 64);
        if (!timingSafeEqual(attempted, Buffer.from(hash, "hex")) || !row) return undefined;
        const { password_hash: _hash, ...account } = row;
        return account;
    }

    createSession(userId: number): string {
        const token = randomBytes(32).toString("hex");
        const now = Date.now();
        this.db.prepare("DELETE FROM user_sessions WHERE expires_at <= ?").run(now);
        this.db.prepare("INSERT INTO user_sessions VALUES (?, ?, ?)").run(digest(token), userId, now + sessionLifetime);
        return token;
    }

    session(token: string): Account | undefined {
        if (!/^[a-f0-9]{64}$/.test(token)) return undefined;
        return this.db.prepare(`SELECT ${accountColumns} FROM users WHERE id =
            (SELECT user_id FROM user_sessions WHERE token_hash = ? AND expires_at > ?)`)
            .get(digest(token), Date.now()) as unknown as Account | undefined;
    }

    logout(token: string) { this.db.prepare("DELETE FROM user_sessions WHERE token_hash = ?").run(digest(token)); }
    list(): Account[] { return this.db.prepare(`SELECT ${accountColumns} FROM users ORDER BY id`).all() as unknown as Account[]; }

    changeRole(id: number, role: Role): Account | undefined {
        return this.db.prepare(`UPDATE users SET role = ? WHERE id = ? AND
            (role <> 'admin' OR ? = 'admin' OR (SELECT count(*) FROM users WHERE role = 'admin') > 1)
            RETURNING ${accountColumns}`).get(role, id, role) as unknown as Account | undefined;
    }
}
