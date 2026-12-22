import type {
    Page,
    Locator
} from "@playwright/test";

import type {
    ScreenMetadata
} from "./types.js";
import { LocatorResolver as StrategyLocatorResolver } from "../core/locator-resolver.js";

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

        if (typeof field.locator === "string") {
            return page.locator(field.locator);
        }
        return new StrategyLocatorResolver(page).resolve(field.locator);
    }
}
