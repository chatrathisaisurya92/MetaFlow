import type {
    Page,
    Locator
} from "@playwright/test";

import type {
    ScreenMetadata
} from "./types.js";

export class LocatorResolver {

    resolve(
        page: Page,
        screen: ScreenMetadata,
        fieldName: string
    ): Locator {

        const field = screen.fields[fieldName];

        if (!Object.hasOwn(screen.fields, fieldName) ||
            !field?.locator) {

            throw new Error(
                `Field not found: ${screen.screenId}.${fieldName}`
            );
        }

        return page.locator(field.locator);
    }
}
