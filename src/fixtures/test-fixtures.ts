import {
    test as base
} from "@playwright/test";

import { LoginPage } from "../pages/login-page.js";

import {
    DashboardPage
} from "../pages/dashboard-page.js";

interface MetaFlowFixtures {

    loginPage: LoginPage;

    dashboardPage: DashboardPage;
}

export const test = base.extend<MetaFlowFixtures>({

    loginPage: async ({ page }, use) => {

        const loginPage = new LoginPage(page);

        await use(loginPage);
    },

    dashboardPage: async ({ page }, use) => {

        const dashboardPage =
            new DashboardPage(page);

        await use(dashboardPage);
    }
});

export { expect } from "@playwright/test";
