import express from "express";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { sessionLifetime, type AccountRepository, type Account } from "../db/account-store.js";

const cookieName = "metaflow_session";
const cookieOptions = { httpOnly: true, sameSite: "strict" as const, path: "/" };
const credentials = z.object({ email: z.string().trim().email().max(254).transform(value => value.toLowerCase()), password: z.string().min(1).max(128) });
const registration = credentials.extend({ name: z.string().trim().min(1).max(100), password: z.string().min(8).max(128) });
const serviceAccount: Account = { id: 0, name: "API service", email: "", role: "admin", createdAt: "" };

function sessionToken(req: express.Request): string {
    const cookie = req.get("Cookie")?.split(";").map(part => part.trim()).find(part => part.startsWith(cookieName + "="));
    return cookie?.slice(cookieName.length + 1) ?? "";
}

export function accountRoutes(app: express.Express, accounts: AccountRepository, automationToken: string, businessToken: string, serviceToken?: string) {
    const authenticate = async (req: express.Request): Promise<Account | undefined> => {
        const supplied = Buffer.from(req.get("Authorization") ?? "");
        const matches = (token?: string) => {
            if (!token) return false;
            const expected = Buffer.from("Bearer " + token);
            return supplied.length === expected.length && timingSafeEqual(supplied, expected);
        };
        if (matches(serviceToken)) return serviceAccount;
        if (matches(automationToken) && /^\/(?:websites|scenarios|runs|quality)(?:\/|$)/.test(req.path)) return { ...serviceAccount, role: "user" };
        if (matches(businessToken) && /^\/(?:customers|orders)(?:\/|$)/.test(req.path)) return { ...serviceAccount, role: "user" };
        return accounts.session(sessionToken(req));
    };
    app.use("/api", async (req, res, next) => {
        res.set("Cache-Control", "no-store");
        const origin = req.get("Origin");
        if (origin && !["GET", "HEAD", "OPTIONS"].includes(req.method) && origin !== req.protocol + "://" + req.get("Host")) {
            res.status(403).json({ error: "Cross-origin write denied" }); return;
        }
        next();
    });
    app.post("/api/auth/signup", async (req, res) => {
        const input = registration.safeParse(req.body);
        if (!input.success) { res.status(400).json({ error: "Enter a name, valid email and password of 8–128 characters" }); return; }
        const user = await accounts.register(input.data.name, input.data.email, input.data.password);
        if (!user) { res.status(409).json({ error: "Account already exists" }); return; }
        await accounts.logout(sessionToken(req));
        res.cookie(cookieName, await accounts.createSession(user.id, "signup"), { ...cookieOptions, maxAge: sessionLifetime }).status(201).json(user);
    });
    app.post("/api/auth/login", async (req, res) => {
        const input = credentials.safeParse(req.body);
        const user = input.success ? await accounts.authenticate(input.data.email, input.data.password) : undefined;
        if (!user) { res.status(401).json({ error: "Invalid email or password" }); return; }
        await accounts.logout(sessionToken(req));
        res.cookie(cookieName, await accounts.createSession(user.id, "login"), { ...cookieOptions, maxAge: sessionLifetime }).json(user);
    });
    app.post("/api/auth/logout", async (req, res) => {
        await accounts.logout(sessionToken(req));
        res.clearCookie(cookieName, cookieOptions).json({ status: "ok" });
    });
    app.use("/api", async (req, res, next) => {
        const user = await authenticate(req);
        if (!user) { res.status(401).json({ error: "Sign in required" }); return; }
        res.locals.user = user;
        next();
    });
    app.get("/api/auth/me", (_req, res) => res.json(res.locals.user));
    app.use("/api/admin", (_req, res, next) => {
        if (res.locals.user.role !== "admin") { res.status(403).json({ error: "Administrator access required" }); return; }
        next();
    });
    app.get("/api/admin/users", async (_req, res) => res.json(await accounts.list()));
    app.patch("/api/admin/users/:id/role", async (req, res) => {
        const role = z.enum(["admin", "user"]).safeParse(req.body?.role);
        const id = Number(req.params.id);
        if (!role.success || !Number.isSafeInteger(id) || id < 1) { res.status(400).json({ error: "Invalid user or role" }); return; }
        if (id === res.locals.user.id) { res.status(409).json({ error: "Cannot change your own role" }); return; }
        if (!(await accounts.list()).some(user => user.id === id)) { res.status(404).json({ error: "User not found" }); return; }
        const user = await accounts.changeRole(id, role.data);
        if (!user) { res.status(409).json({ error: "At least one administrator is required" }); return; }
        res.json(user);
    });
}
