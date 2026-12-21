import { BrowserManager } from
    "../core/browser-manager.js";

import { resolve } from "node:path";

import { pathToFileURL } from "node:url";

import { mkdir } from "node:fs/promises";

import { expect } from "@playwright/test";

async function main(): Promise<void> {

    const manager = new BrowserManager();

    try {

        const page = await manager.launch(
            "chromium",
            true
        );

        const url = pathToFileURL(
            resolve("demo/customer-basic.html")
        ).href;

        await page.goto(url);

        console.log(
            "Page title:",
            await page.title()
        );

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

        console.log(
            "Customer registration: Passed"
        );

        await mkdir("reports", {
            recursive: true
        });

        await page.screenshot({
            path: "reports/customer-success.png"
        });

    } finally {

        await manager.close();
    }
}

main().catch(error => {

    console.error(
        "Execution failed:",
        error
    );

    process.exitCode = 1;
});
