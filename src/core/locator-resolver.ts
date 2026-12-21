import type {
    Page,
    Locator
} from "playwright";

import type {
    LocatorMetadata
} from "../models/locator.js";

export class LocatorResolver {

    constructor(
        private readonly page: Page
    ) {}

    resolve(
        metadata: LocatorMetadata
    ): Locator {

        if (
            typeof metadata.value !== "string" ||
            !metadata.value.trim()
        ) {

            throw new Error(
                "Locator value cannot be empty"
            );
        }

        switch (metadata.type) {

            case "label":

                return this.page.getByLabel(
                    metadata.value,
                    { exact: metadata.exact ?? true }
                );

            case "role":

                return this.page.getByRole(
                    metadata.value,
                    {
                        name: metadata.name,
                        exact: metadata.exact ?? true
                    }
                );

            case "text":

                return this.page.getByText(
                    metadata.value,
                    { exact: metadata.exact ?? true }
                );

            case "placeholder":

                return this.page.getByPlaceholder(
                    metadata.value,
                    { exact: metadata.exact ?? true }
                );

            case "testId":

                return this.page.getByTestId(
                    metadata.value
                );

            case "css":

                return this.page.locator(
                    "css=" + metadata.value
                );

            case "xpath":

                return this.page.locator(
                    "xpath=" + metadata.value
                );

            default:

                throw new Error(
                    "Unsupported locator type"
                );
        }
    }
}
