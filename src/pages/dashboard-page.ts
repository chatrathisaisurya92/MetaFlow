import type {
    Page,
    Locator
} from "@playwright/test";

export class DashboardPage {

    readonly heading: Locator;

    readonly welcomeMessage: Locator;

    readonly status: Locator;

    private readonly customerName: Locator;

    private readonly saveButton: Locator;

    constructor(private readonly page: Page) {

        this.heading = page.getByRole(
            "heading",
            { name: "Customer Dashboard" }
        );

        this.welcomeMessage =
            page.locator("#welcome");

        this.customerName =
            page.getByLabel("Customer Name");

        this.saveButton = page.getByRole(
            "button",
            { name: "Save Customer" }
        );

        this.status = page.getByRole("status");
    }

    async open(): Promise<void> {

        await this.page.goto("/auth/dashboard.html");
    }

    async createCustomer(
        name: string
    ): Promise<void> {

        await this.customerName.fill(name);

        await this.saveButton.click();
    }

    async logout(): Promise<void> {

        await this.page.getByRole(
            "button",
            { name: "Logout" }
        ).click();
    }
}
