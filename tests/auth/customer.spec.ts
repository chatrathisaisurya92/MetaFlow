import { test, expect } from "../../src/fixtures/test-fixtures.js";

test("Day 13 create a customer using authenticated fixture", async ({ dashboardPage }) => {
    await dashboardPage.open();
    await expect(dashboardPage.heading).toBeVisible();
    await dashboardPage.createCustomer("Demo Customer");
    await expect(dashboardPage.status).toHaveText("Customer saved: Demo Customer");
});
test("Day 13 required name and logout", async ({ dashboardPage, loginPage }) => {
    await dashboardPage.open();
    await dashboardPage.createCustomer("");
    await expect(dashboardPage.status).toHaveText("Customer name is required");
    await dashboardPage.logout();
    await expect(loginPage.errorMessage).toBeAttached();
});
