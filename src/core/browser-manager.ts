import {
    chromium,
    firefox,
    webkit
} from "playwright";

import type {
    Browser,
    BrowserContext,
    Page
} from "playwright";

export type BrowserName =
    | "chromium"
    | "firefox"
    | "webkit";

export class BrowserManager {

    private browser?: Browser;

    private context?: BrowserContext;

    private page?: Page;

    async launch(
        browserName: BrowserName = "chromium",
        headless: boolean = false
    ): Promise<Page> {

        if (this.browser) {

            throw new Error(
                "Browser is already running"
            );
        }

        const browserTypes = {
            chromium,
            firefox,
            webkit
        };

        try {

            this.browser =
                await browserTypes[browserName].launch({

                    headless
                });

            this.context =
                await this.browser.newContext({

                    viewport: {
                        width: 1280,
                        height: 720
                    }
                });

            this.page =
                await this.context.newPage();

            console.log("Browser launched");

            return this.page;

        } catch (error) {

            await this.close();

            throw error;
        }
    }

    getPage(): Page {

        if (!this.page) {

            throw new Error(
                "Page has not been initialized"
            );
        }

        return this.page;
    }

    async close(): Promise<void> {

        try {

            await this.context?.close();

        } finally {

            try {

                await this.browser?.close();

            } finally {

                this.page = undefined;

                this.context = undefined;

                this.browser = undefined;

                console.log("Browser cleanup completed");
            }
        }
    }
}
