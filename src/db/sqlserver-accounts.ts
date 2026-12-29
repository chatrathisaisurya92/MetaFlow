import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import { type Account, type AccountRepository, type Role, hashPassword, verifyPassword, digest, sessionLifetime } from "./account-store.js";

type Parameter = string | number | null;
const columns = "id,name,email,role,CONVERT(varchar(23),created_at,126)+'Z' AS createdAt";
const lock = `DECLARE @lockResult int;
    EXEC @lockResult=sp_getapplock @Resource='MetaFlowAccountRoles', @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=10000;
    IF @lockResult < 0 THROW 50001, 'Failed to lock accounts.', 1;`;

export class SqlServerAccounts implements AccountRepository {
    constructor(private readonly server = process.env.METAFLOW_SQLSERVER_INSTANCE ?? "localhost\\SQLEXPRESS",
        private readonly database = process.env.METAFLOW_SQLSERVER_DATABASE ?? "MetaFlowDB") {
        if (!/^[A-Za-z][A-Za-z0-9_]{0,127}$/.test(database)) throw Error("Invalid SQL Server database name");
    }

    query<T>(sql: string, parameters: Record<string, Parameter> = {}, database = this.database): Promise<T[]> {
        return new Promise((resolveQuery, reject) => {
            const child = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "RemoteSigned", "-File",
                resolve("sql/sqlserver/execute.ps1"), "-Server", this.server, "-Database", database], { windowsHide: true });
            let output = "", error = "";
            child.stdout.setEncoding("utf8").on("data", value => { output += value; });
            child.stderr.setEncoding("utf8").on("data", value => { error += value; });
            child.on("error", reject);
            child.stdin.on("error", reject);
            child.on("close", code => {
                if (code !== 0) { reject(new Error("SQL Server account operation failed: " + error.trim())); return; }
                try { resolveQuery(JSON.parse(output)); } catch { reject(new Error("Invalid SQL Server response")); }
            });
            child.stdin.end(JSON.stringify({ sql: "SET NOCOUNT ON; " + sql, parameters }));
        });
    }

    async initialize(legacy?: DatabaseSync, requireNew = false): Promise<void> {
        await this.query(`DECLARE @result int;
            EXEC @result=sp_getapplock @Resource='MetaFlowDatabaseBootstrap', @LockMode='Exclusive', @LockOwner='Session', @LockTimeout=10000;
            IF @result < 0 THROW 50001, 'Failed to lock database creation.', 1;
            IF @fresh=1 AND DB_ID(@name) IS NOT NULL THROW 50003, 'Isolated test database already exists.', 1;
            IF DB_ID(@name) IS NULL BEGIN DECLARE @statement nvarchar(300) = N'CREATE DATABASE ' + QUOTENAME(@name); EXEC (@statement); END;`, { name: this.database, fresh: requireNew ? 1 : 0 }, "master");
        const accounts = legacy?.prepare("SELECT id,name,email,password_hash,role,created_at FROM users ORDER BY id").all() ?? [];
        await this.query(readFileSync(resolve("sql/sqlserver/accounts-schema.sql"), "utf8"), { legacy: JSON.stringify(accounts) });
    }

    async register(name: string, email: string, password: string): Promise<Account | undefined> {
        const [account] = await this.query<Account>(`SET XACT_ABORT ON; BEGIN TRANSACTION; ${lock}
            IF NOT EXISTS (SELECT 1 FROM dbo.users WHERE email=@email)
            BEGIN
                INSERT dbo.users(name,email,password_hash,role) VALUES (@name,@email,@hash,CASE WHEN EXISTS (SELECT 1 FROM dbo.users) THEN 'user' ELSE 'admin' END);
                SELECT ${columns} FROM dbo.users WHERE id=SCOPE_IDENTITY();
            END; COMMIT;`, { name, email, hash: hashPassword(password) });
        return account;
    }

    async authenticate(email: string, password: string): Promise<Account | undefined> {
        const [row] = await this.query<Account & { password_hash: string }>(`SELECT ${columns},password_hash FROM dbo.users WHERE email=@email`, { email });
        if (!verifyPassword(password, row?.password_hash) || !row) return undefined;
        const { password_hash: _hash, ...account } = row;
        return account;
    }

    async createSession(userId: number, event: "signup" | "login" = "login"): Promise<string> {
        const token = randomBytes(32).toString("hex");
        const now = Date.now();
        await this.query(`SET XACT_ABORT ON; BEGIN TRANSACTION;
            DELETE FROM dbo.user_sessions WHERE expires_at<=@now;
            INSERT dbo.user_sessions(token_hash,user_id,expires_at) VALUES (@hash,@id,@expiry);
            UPDATE dbo.users SET last_login_at=SYSUTCDATETIME() WHERE id=@id;
            INSERT dbo.login_history(user_id,event_type,role) SELECT id,@event,role FROM dbo.users WHERE id=@id;
            COMMIT;`, { now, hash: digest(token), id: userId, expiry: now + sessionLifetime, event });
        return token;
    }

    async session(token: string): Promise<Account | undefined> {
        if (!/^[a-f0-9]{64}$/.test(token)) return undefined;
        const [account] = await this.query<Account>(`SELECT ${columns} FROM dbo.users WHERE id=(SELECT user_id FROM dbo.user_sessions WHERE token_hash=@hash AND expires_at>@now)`, { hash: digest(token), now: Date.now() });
        return account;
    }

    async logout(token: string): Promise<void> {
        if (/^[a-f0-9]{64}$/.test(token)) await this.query("DELETE FROM dbo.user_sessions WHERE token_hash=@hash", { hash: digest(token) });
    }
    list(): Promise<Account[]> { return this.query<Account>(`SELECT ${columns} FROM dbo.users ORDER BY id`); }

    async changeRole(id: number, role: Role): Promise<Account | undefined> {
        const [account] = await this.query<Account>(`SET XACT_ABORT ON; BEGIN TRANSACTION; ${lock}
            UPDATE dbo.users SET role=@role WHERE id=@id AND (role<>'admin' OR @role='admin' OR (SELECT count(*) FROM dbo.users WHERE role='admin')>1);
            IF @@ROWCOUNT>0 SELECT ${columns} FROM dbo.users WHERE id=@id; COMMIT;`, { id, role });
        return account;
    }
}
