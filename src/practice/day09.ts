import { BrowserManager } from
    "../core/browser-manager.js";

import { LocatorResolver } from
    "../core/locator-resolver.js";

import type { BrowserStep } from
    "../models/locator.js";

import { readFile } from "node:fs/promises";

import { resolve } from "node:path";

import { pathToFileURL } from "node:url";

import { expect } from "@playwright/test";

interface Scenario {

    id: string;

    name: string;

    steps: BrowserStep[];
}

function requireValue(
    step: BrowserStep
): string {

    if (typeof step.value !== "string") {

        throw new Error(
            `Missing value for ${step.fieldName}`
        );
    }

    return step.value;
}

async function main(): Promise<void> {

    const manager = new BrowserManager();

    try {

        const content = await readFile(
            "metadata/customer.json",
            "utf8"
        );

        const scenario: Scenario =
            JSON.parse(content);

        const page = await manager.launch(
            "chromium",
            true
        );

        page.setDefaultTimeout(5000);

        const url = pathToFileURL(
            resolve("demo/customer-basic.html")
        ).href;

        await page.goto(url);

        const resolver =
            new LocatorResolver(page);

        console.log(
            "Scenario:", scenario.name
        );

        for (const step of scenario.steps) {

            console.log(
                "Executing:", step.fieldName
            );

            const locator = resolver.resolve(
                step.locator
            );

            switch (step.action) {

                case "fill":

                    await locator.fill(
                        requireValue(step)
                    );

                    break;

                case "click":

                    await locator.click();

                    break;

                case "select":

                    await locator.selectOption(
                        requireValue(step)
                    );

                    break;

                case "verify":

                    await expect(locator)
                        .toHaveText(
                            requireValue(step)
                        );

                    break;

                default:

                    throw new Error(
                        "Unsupported browser action"
                    );
            }

            console.log(
                "Passed:", step.fieldName
            );
        }

        console.log(
            "Scenario completed successfully"
        );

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
