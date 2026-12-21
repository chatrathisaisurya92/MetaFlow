import type { Page } from "playwright";

import type {
    ActionStep
} from "../models/browser-action.js";

import { mkdir } from "node:fs/promises";

import { join } from "node:path";

export class FailureDiagnostics {

    async capture(

        page: Page,

        step: ActionStep,

        error: unknown

    ): Promise<void> {

        const message =
            error instanceof Error

                ? error.message

                : String(error);

        console.error("Failed Step:", step.id);

        console.error("Field:", step.fieldName);

        console.error("Action:", step.action);

        console.error("URL:", page.url());

        console.error("Error:", message);

        try {

            const directory =
                "artifacts/screenshots";

            await mkdir(directory, {

                recursive: true
            });

            const safeId = step.id.replace(
                /[^a-zA-Z0-9_-]/g,
                "_"
            );

            const fileName =
                `${safeId}-${Date.now()}.png`;

            const screenshotPath =
                join(directory, fileName);

            await page.screenshot({

                path: screenshotPath,

                fullPage: true,

                timeout: 5000
            });

            console.log(

                "Screenshot:",

                screenshotPath
            );

        } catch (captureError) {

            console.error(

                "Screenshot capture failed:",

                captureError
            );
        }
    }
}
