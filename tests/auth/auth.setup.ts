import {
    test as setup,
    expect
} from "@playwright/test";

import { mkdir } from "node:fs/promises";

import { LoginPage } from "../../src/pages/login-page.js";

setup("Authenticate demo user", async ({ page }) => {

    const loginPage = new LoginPage(page);

    await loginPage.open();

    await loginPage.login(

        "tester@example.com",

        "Demo123!"
    );

    await expect(page).toHaveURL(
        /dashboard\.html$/
    );

    await expect(
        page.getByRole("heading", {
            name: "Customer Dashboard"
        })
    ).toBeVisible();

    await mkdir("playwright/.auth", {
        recursive: true
    });

    await page.context().storageState({

        path: "playwright/.auth/user.json"
    });
});
