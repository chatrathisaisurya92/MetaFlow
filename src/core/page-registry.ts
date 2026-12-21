import type { Page } from "playwright";

export class PageRegistry {

    private readonly pages =
        new Map<string, Page>();

    register(
        name: string,
        page: Page
    ): void {

        if (this.pages.has(name)) {

            throw new Error(
                `Page already registered: ${name}`
            );
        }

        this.pages.set(name, page);
    }

    get(name: string): Page {

        const page = this.pages.get(name);

        if (!page || page.isClosed()) {

            throw new Error(
                `Page unavailable: ${name}`
            );
        }

        return page;
    }

    async close(name: string): Promise<void> {

        const page = this.get(name);

        await page.close();

        this.pages.delete(name);
    }
}
