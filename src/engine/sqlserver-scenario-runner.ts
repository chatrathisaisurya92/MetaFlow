import express from "express";
import { once } from "node:events";
import type { Server } from "node:http";
import { randomBytes, randomUUID } from "node:crypto";
import { request, type APIRequestContext } from "playwright";
import { accountRoutes } from "../api/account-routes.js";
import { SqlServerAccounts } from "../db/sqlserver-accounts.js";
import { verifyPassword, type Account, type Role } from "../db/account-store.js";
import { ExecutionFailure, type ExecutionReport, type StepReport } from "./execution-report.js";
import { isSqlServerScenario } from "./sqlserver-scenarios.js";

function check(condition: unknown, message: string): asserts condition {
    if (!condition) throw new Error(message);
}

interface AccountRow extends Account { password_hash: string; lastLogin: string | null }
interface CountRow { count: number }

/** Uses the application auth routes over HTTP with a fresh SQL Server database per scenario. */
export async function runSqlServerScenario(runId: string, scenarioId: string): Promise<ExecutionReport> {
    if (!isSqlServerScenario(scenarioId)) throw new Error("Unknown SQL Server scenario");
    const database = `MetaFlowDB_TestRun_${runId.replaceAll("-", "")}_${scenarioId}`;
    const started = Date.now();
    const report: ExecutionReport = { runId: randomUUID(), scenarioId, screenId: "SQLSERVER_ACCOUNTS", status: "running", startedAt: new Date(started).toISOString(), steps: [] };
    const store = new SqlServerAccounts(undefined, database);
    const contexts: APIRequestContext[] = [];
    let server: Server | undefined;
    const password = randomBytes(24).toString("hex") + "!A9";
    const adminData = { name: "Automation Admin", email: "admin@example.test", password };
    const userData = { name: "Automation QA", email: "qa@example.test", password };
    let adminAccount: Account;
    let userAccount: Account;
    let activeStep: StepReport | undefined;

    async function step(action: string, field: string, work: () => Promise<string>) {
        const start = Date.now();
        const entry: StepReport = { index: report.steps.length + 1, action, field, status: "passed", durationMs: 0 };
        activeStep = entry;
        report.steps.push(entry);
        try { entry.message = await work(); }
        catch (error) { entry.status = "failed"; entry.message = error instanceof Error ? error.message : String(error); throw error; }
        finally { entry.durationMs = Date.now() - start; }
    }

    async function http(client: APIRequestContext, method: string, path: string, expected: number, data?: unknown) {
        const start = Date.now();
        const timing = { method, path, expectedStatus: expected, durationMs: 0, status: undefined as number | undefined };
        if (activeStep) (activeStep.requests ??= []).push(timing);
        const response = await client.fetch(path, { method, data, timeout: 30000, maxRedirects: 0 })
            .finally(() => { timing.durationMs = Date.now() - start; });
        timing.status = response.status();
        check(response.status() === expected, `${method} ${path}: expected HTTP ${expected}, received ${response.status()}`);
        return response;
    }

    async function account(client: APIRequestContext, data: typeof adminData & { role?: Role }, role: Role): Promise<Account> {
        const response = await http(client, "POST", "/api/auth/signup", 201, data);
        const body: Account = await response.json();
        check(body.role === role && body.email === data.email && body.name === data.name && Number.isSafeInteger(body.id), "Signup response did not contain expected identity and role");
        check(!Object.hasOwn(body, "password_hash"), "Signup response exposed a password hash");
        return body;
    }

    async function verifyAccount(expected: Account): Promise<string> {
        const [row] = await store.query<AccountRow>(`SELECT id,name,email,role,password_hash,CONVERT(varchar(23),last_login_at,126) AS lastLogin FROM dbo.users WHERE id=@id`, { id: expected.id });
        check(row && row.email === expected.email && row.name === expected.name && row.role === expected.role, "SQL record did not match API identity and role");
        check(row.password_hash !== password && verifyPassword(password, row.password_hash), "Stored password hash failed verification");
        check(row.lastLogin, "SQL Server did not record successful authentication time");
        return `dbo.users: id=${row.id}; email=${row.email}; role=${row.role}; password hash verified; last_login_at present`;
    }

    async function count(sql: string, accountId: number) {
        const [row] = await store.query<CountRow>(sql, { id: accountId });
        return row.count;
    }

    try {
        await step("SQL", "Initialize isolated database", async () => {
            check(process.platform === "win32", "SQL Server authentication testing requires Windows PowerShell and SQLEXPRESS");
            await store.initialize(undefined, true);
            report.database = database;
            return `Created ${database}; production accounts were excluded`;
        });
        const app = express();
        app.use(express.json({ limit: "64kb" }));
        accountRoutes(app, store, randomBytes(32).toString("hex"), randomBytes(32).toString("hex"));
        app.use((_error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => res.status(500).json({ error: "Isolated account API operation failed" }));
        server = app.listen(0, "127.0.0.1");
        await once(server, "listening");
        const address = server.address();
        check(address && typeof address !== "string", "Isolated account API did not start");
        const baseURL = `http://127.0.0.1:${address.port}`;
        for (let index = 0; index < 3; index++) contexts.push(await request.newContext({ baseURL }));
        const [admin, user, anonymous] = contexts;

        await step("POST", "Signup first administrator", async () => {
            adminAccount = await account(admin, adminData, "admin");
            return `HTTP 201; id=${adminAccount.id}; first account is admin`;
        });
        await step("POST", "Signup regular user", async () => {
            userAccount = await account(user, { ...userData, role: "admin" }, "user");
            return `HTTP 201; id=${userAccount.id}; signup cannot elevate role`;
        });
        await step("SQL", "Verify signup records", async () => {
            const evidence = await Promise.all([verifyAccount(adminAccount), verifyAccount(userAccount)]);
            const [users] = await store.query<CountRow>("SELECT COUNT(*) AS count FROM dbo.users");
            check(users.count === 2, "Expected exactly two synthetic users");
            const [events] = await store.query<CountRow>("SELECT COUNT(*) AS count FROM dbo.login_history WHERE event_type='signup'");
            check(events.count === 2, "Expected two persisted signup events");
            return `${evidence.join(" | ")}; 2 signup events verified in dbo.login_history`;
        });
        if (scenarioId === "DB001") {
            await step("POST", "Duplicate email signup", async () => {
                await http(anonymous, "POST", "/api/auth/signup", 409, { ...userData, email: userData.email.toUpperCase() });
                const [row] = await store.query<CountRow>("SELECT COUNT(*) AS count FROM dbo.users");
                check(row.count === 2, "Duplicate signup changed SQL user count");
                return "HTTP 409; dbo.users still contains exactly two users";
            });
            await step("POST", "Invalid signup password", async () => {
                await http(anonymous, "POST", "/api/auth/signup", 400, { ...userData, email: "invalid@example.test", password: "short" });
                const [row] = await store.query<CountRow>("SELECT COUNT(*) AS count FROM dbo.users");
                check(row.count === 2, "Invalid signup changed SQL user count");
                return "HTTP 400; no invalid account persisted";
            });
        } else if (scenarioId === "DB002") {
            await step("POST", "End signup session", async () => {
                await http(user, "POST", "/api/auth/logout", 200);
                check(await count("SELECT COUNT(*) AS count FROM dbo.user_sessions WHERE user_id=@id", userAccount.id) === 0, "Signup session remained in SQL after logout");
                return "HTTP 200; signup session removed from dbo.user_sessions";
            });
            await step("POST", "Invalid password login", async () => {
                await http(user, "POST", "/api/auth/login", 401, { email: userData.email, password: "incorrect" });
                check(await count("SELECT COUNT(*) AS count FROM dbo.login_history WHERE user_id=@id AND event_type='login'", userAccount.id) === 0, "Invalid login created a successful login event");
                check(await count("SELECT COUNT(*) AS count FROM dbo.user_sessions WHERE user_id=@id", userAccount.id) === 0, "Invalid login created a session");
                return "HTTP 401; no SQL session or successful login event created";
            });
            await step("POST", "Valid login", async () => {
                const response = await http(user, "POST", "/api/auth/login", 200, { email: userData.email, password });
                const body: Account = await response.json();
                check(body.id === userAccount.id && body.role === "user", "Login identity or role mismatch");
                const session = await http(user, "GET", "/api/auth/me", 200);
                check((await session.json()).id === userAccount.id, "Session identity mismatch");
                return "HTTP 200; authenticated session returns matching user";
            });
            await step("SQL", "Verify login history and hashed session", async () => {
                const sessions = await count("SELECT COUNT(*) AS count FROM dbo.user_sessions WHERE user_id=@id AND LEN(token_hash)=64 AND expires_at>DATEDIFF_BIG(MILLISECOND,'1970-01-01',SYSUTCDATETIME())", userAccount.id);
                const logins = await count("SELECT COUNT(*) AS count FROM dbo.login_history WHERE user_id=@id AND event_type='login' AND role='user'", userAccount.id);
                check(sessions === 1 && logins === 1, "Expected one valid hashed session and one successful login event");
                return `${await verifyAccount(userAccount)}; dbo.user_sessions=1; dbo.login_history successful logins=1`;
            });
            await step("POST", "Logout and reject expired session", async () => {
                await http(user, "POST", "/api/auth/logout", 200);
                await http(user, "GET", "/api/auth/me", 401);
                check(await count("SELECT COUNT(*) AS count FROM dbo.user_sessions WHERE user_id=@id", userAccount.id) === 0, "SQL session was not revoked");
                check(await count("SELECT COUNT(*) AS count FROM dbo.login_history WHERE user_id=@id AND event_type='login'", userAccount.id) === 1, "Logout removed login history");
                return "HTTP 200 logout, 401 afterward; session removed and login history retained";
            });
        } else {
            await step("GET", "Anonymous and regular user denied", async () => {
                await http(anonymous, "GET", "/api/admin/users", 401);
                await http(user, "GET", "/api/admin/users", 403);
                await http(user, "PATCH", `/api/admin/users/${userAccount.id}/role`, 403, { role: "admin" });
                return "HTTP 401 anonymous; 403 regular user list and role escalation";
            });
            await step("GET", "Administrator access", async () => {
                const result = await http(admin, "GET", "/api/admin/users", 200);
                const users: Account[] = await result.json();
                check(users.length === 2 && users.some(record => record.id === adminAccount.id && record.role === "admin"), "Admin user list differed from expected accounts");
                await http(admin, "PATCH", `/api/admin/users/${adminAccount.id}/role`, 409, { role: "user" });
                return "HTTP 200; two accounts returned; HTTP 409 self-demotion";
            });
            await step("PATCH", "Promote regular account", async () => {
                const result = await http(admin, "PATCH", `/api/admin/users/${userAccount.id}/role`, 200, { role: "admin" });
                check((await result.json()).role === "admin", "Promotion response did not match requested role");
                await http(user, "GET", "/api/admin/users", 200);
                return "HTTP 200; newly promoted session receives admin access";
            });
            await step("SQL", "Verify promoted role", async () => verifyAccount({ ...userAccount, role: "admin" }));
            await step("PATCH", "Demote test account", async () => {
                await http(admin, "PATCH", `/api/admin/users/${userAccount.id}/role`, 200, { role: "user" });
                await http(user, "GET", "/api/admin/users", 403);
                return "HTTP 200 role update; HTTP 403 for demoted session";
            });
            await step("SQL", "Verify final roles", async () => {
                const evidence = await verifyAccount(userAccount);
                const [admins] = await store.query<CountRow>("SELECT COUNT(*) AS count FROM dbo.users WHERE role='admin'");
                check(admins.count === 1, "Expected exactly one administrator after demotion");
                return `${evidence}; one administrator retained`;
            });
        }
        // Explicitly end test sessions, retaining user and successful authentication history for SSMS inspection.
        await step("POST", "Close synthetic sessions", async () => {
            await http(admin, "POST", "/api/auth/logout", 200);
            await http(user, "POST", "/api/auth/logout", 200);
            const [sessions] = await store.query<CountRow>("SELECT COUNT(*) AS count FROM dbo.user_sessions");
            check(sessions.count === 0, "Synthetic sessions remain active");
            return `All sessions revoked; inspect ${database} in SSMS`;
        });
        report.status = "passed";
        return report;
    } catch (error) {
        report.status = "failed";
        report.error = error instanceof Error ? error.message : String(error);
        if (activeStep?.status === "passed") {
            report.steps.push({ index: report.steps.length + 1, action: "SETUP", field: "Isolated API setup", status: "failed", durationMs: 0, message: report.error });
        }
        throw new ExecutionFailure(`SQL Server scenario failed: ${scenarioId}`, report, error);
    } finally {
        report.finishedAt = new Date().toISOString();
        report.durationMs = Date.now() - started;
        await Promise.allSettled(contexts.map(context => context.dispose()));
        if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
    }
}
