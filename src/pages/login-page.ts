import type {
    Page,
    Locator
} from "@playwright/test";

export class LoginPage {

    private readonly email: Locator;

    private readonly password: Locator;

    private readonly loginButton: Locator;

    readonly errorMessage: Locator;

    constructor(private readonly page: Page) {

        this.email = page.getByLabel("Email");

        this.password = page.getByLabel("Password");

        this.loginButton = page.getByRole(
            "button",
            { name: "Login" }
        );

        this.errorMessage = page.getByRole("alert");
    }

    async open(): Promise<void> {

        await this.page.goto("/auth/login.html");
    }

    async login(
        email: string,
        password: string
    ): Promise<void> {

        await this.email.fill(email);

        await this.password.fill(password);

        await this.loginButton.click();
    }
}
