import { test, expect } from "@playwright/test";
import { openDatabase } from "../../src/db/database.js";

const password = "TestPassword123!";

test("Account API, SQLite persistence, role enforcement, session revocation and login UI", async ({ playwright, browser }) => {
    const baseURL = "http://127.0.0.1:4181";
    const admin = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Authorization: "" } });
    const user = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Authorization: "" } });
    const anonymous = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Authorization: "" } });
    const context = await browser.newContext({ baseURL, extraHTTPHeaders: { Authorization: "" } });
    try {
        expect((await anonymous.get("/api/runs")).status()).toBe(401);
        expect((await anonymous.get("/api/admin/users")).status()).toBe(401);
        const signup = await admin.post("/api/auth/signup", { data: { name: "First Admin", email: "admin@example.test", password } });
        expect(signup.status()).toBe(201);
        const first = await signup.json();
        expect(first.role).toBe("admin");
        expect(first.password_hash).toBeUndefined();
        const second = await user.post("/api/auth/signup", { data: { name: "QA User", email: "qa@example.test", password, role: "admin" } });
        expect(second.status()).toBe(201);
        const qa = await second.json();
        expect(qa.role).toBe("user");
        expect((await anonymous.post("/api/auth/signup", { data: { name: "Duplicate", email: "QA@example.test", password } })).status()).toBe(409);
        expect((await user.get("/api/scenarios")).status()).toBe(200);
        expect((await user.get("/api/admin/users")).status()).toBe(403);
        expect((await user.patch(`/api/admin/users/${qa.id}/role`, { data: { role: "admin" } })).status()).toBe(403);
        expect((await admin.get("/api/admin/users")).status()).toBe(200);
        expect((await admin.patch(`/api/admin/users/${first.id}/role`, { data: { role: "user" } })).status()).toBe(409);
        expect((await admin.patch(`/api/admin/users/${qa.id}/role`, { data: { role: "admin" } })).status()).toBe(200);
        expect((await user.get("/api/admin/users")).status()).toBe(200);
        expect((await admin.patch(`/api/admin/users/${qa.id}/role`, { data: { role: "user" } })).status()).toBe(200);
        expect((await user.get("/api/admin/users")).status()).toBe(403);
        const db = openDatabase(process.env.METAFLOW_TEST_DB!);
        try {
            const record = db.prepare("SELECT email,password_hash,role FROM users WHERE id = ?").get(qa.id)!;
            expect(record.email).toBe("qa@example.test");
            expect(record.password_hash).not.toBe(password);
            expect(record.role).toBe("user");
            expect(db.prepare("SELECT count(*) AS count FROM user_sessions WHERE user_id = ?").get(qa.id)?.count).toBe(1);
        } finally { db.close(); }
        expect((await user.post("/api/auth/logout")).status()).toBe(200);
        expect((await user.get("/api/auth/me")).status()).toBe(401);
        expect((await user.post("/api/auth/login", { data: { email: "qa@example.test", password: "wrong" } })).status()).toBe(401);
        expect((await user.post("/api/auth/login", { data: { email: "QA@example.test", password } })).status()).toBe(200);
        const page = await context.newPage();
        await page.goto("/");
        await expect(page.getByRole("heading", { name: "Sign in to MetaFlow" })).toBeVisible();
        await page.getByLabel("Email", { exact: true }).fill("qa@example.test");
        await page.getByLabel("Password", { exact: true }).fill(password);
        await page.getByRole("button", { name: "Sign in", exact: true }).click();
        await expect(page.getByRole("heading", { name: "Automation dashboard" })).toBeVisible();
        await expect(page.getByRole("button", { name: "Administration", exact: true })).toBeHidden();
        await page.reload();
        await expect(page.getByRole("heading", { name: "Automation dashboard" })).toBeVisible();
        await page.getByRole("button", { name: "Sign out" }).click();
        await expect(page.getByRole("heading", { name: "Sign in to MetaFlow" })).toBeVisible();
        await page.getByLabel("Email", { exact: true }).fill("admin@example.test");
        await page.getByLabel("Password", { exact: true }).fill(password);
        await page.getByRole("button", { name: "Sign in", exact: true }).click();
        await expect(page.getByRole("heading", { name: "Automation dashboard" })).toBeVisible();
        await page.getByRole("button", { name: "Administration", exact: true }).click();
        await expect(page.locator("#admin-panel")).toBeVisible();
        await expect(page.locator("#users")).toContainText("QA User");
    } finally { await Promise.all([admin.dispose(), user.dispose(), anonymous.dispose(), context.close()]); }
});
