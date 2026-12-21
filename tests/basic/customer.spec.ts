import { test, expect } from "@playwright/test";

import { resolve } from "node:path";

import { pathToFileURL } from "node:url";

test("Customer registration", async ({ page }) => {

    const url = pathToFileURL(
        resolve("demo/customer-basic.html")
    ).href;

    await page.goto(url);

    await page
        .getByLabel("Customer Name")
        .fill("Demo Customer");

    await page
        .getByLabel("Email")
        .fill("demo@example.com");

    await page
        .getByLabel("Country")
        .selectOption("India");

    await page
        .getByRole("button", {
            name: "Save"
        })
        .click();

    await expect(
        page.getByRole("status")
    ).toHaveText("Saved successfully");
});
