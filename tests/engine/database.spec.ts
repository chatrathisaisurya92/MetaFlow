import { test, expect } from "@playwright/test";
import { openDatabase } from "../../src/db/database.js";
import { MetadataStore } from "../../src/db/metadata-store.js";
import { BusinessStore } from "../../src/db/business-store.js";
import { seedMetadata } from "../../src/db/seed.js";
import { ExecutionEngine } from "../../src/engine/execution-engine.js";
import { LocatorResolver } from "../../src/engine/locator-resolver.js";
import { ActionExecutor } from "../../src/engine/action-executor.js";

test("Days 22–24 SQL CRUD, constraints, joins and transactions", () => {
    const db = openDatabase(":memory:");
    try {
        const store = new BusinessStore(db);
        const customer = store.createCustomer({ name: "Demo", email: "demo@example.test", country: "India" });
        expect(store.getCustomer(customer.id)).toEqual(customer);
        expect(store.updateCustomerCountry(customer.id, "UK")).toBeTruthy();
        expect(store.getCustomer(customer.id)?.country).toBe("UK");
        expect(() => store.createCustomer({ name: "Duplicate", email: customer.email, country: "India" })).toThrow();
        expect(() => store.createOrder({ customerId: 999, product: "Laptop", quantity: 1 })).toThrow();
        expect(() => store.createOrder({ customerId: customer.id, product: "Laptop", quantity: 0 })).toThrow();
        const order = store.createOrder({ customerId: customer.id, product: "Laptop", quantity: 2 });
        expect(store.getOrder(order.id)).toEqual(order);
        expect(store.listOrderSummaries()).toEqual([{ customerId: customer.id, name: "Demo", orderCount: 1, totalQuantity: 2 }]);
        const rank = db.prepare("WITH totals AS (SELECT customer_id, SUM(quantity) AS total FROM orders GROUP BY customer_id) SELECT DENSE_RANK() OVER (ORDER BY total DESC) AS rank FROM totals").get();
        expect(rank?.rank).toBe(1);
        db.exec("BEGIN");
        const rolledBack = store.createCustomer({ name: "Rollback", email: "rollback@example.test", country: "India" });
        db.exec("ROLLBACK");
        expect(store.getCustomer(rolledBack.id)).toBeUndefined();
        const removable = store.createCustomer({ name: "Remove", email: "remove@example.test", country: "India" });
        expect(store.deleteCustomer(removable.id)).toBeTruthy();
        expect(store.getCustomer(removable.id)).toBeUndefined();
    } finally {
        db.close();
    }
});

test("Day 25 database metadata drives an actual Playwright customer registration", async ({ page }) => {
    const database = openDatabase(":memory:");
    try {
        const store = new MetadataStore(database);
        await seedMetadata(store);
        expect(store.list("local").map(row => row.scenarioId)).toEqual(["TC001", "TC018", "TC020"]);
        expect(store.list("toolshop").map(row => row.scenarioId)).toEqual(["TS001", "TS002", "TS003", "TS004", "TS005", "TS006"]);
        expect(store.list("automation-exercise").map(row => row.scenarioId)).toEqual(["AE001", "AE002", "AE003", "AE004", "AE005", "AE006"]);
        const stage = store.get("TC001");
        const report = await new ExecutionEngine(new LocatorResolver(), new ActionExecutor()).run(page, stage.screen, stage.scenario, stage.data);
        expect(report.status).toBe("passed");
        await expect(page.getByRole("status")).toHaveText(stage.data.expectedMessage);
    } finally {
        database.close();
    }
});
