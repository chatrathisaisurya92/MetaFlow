import type {
    Page,
    FrameLocator,
    Locator
} from "playwright";

export interface ScopedLocator {

    type: "css" | "label" | "text";

    value: string;

    frames?: string[];
}

export class FrameLocatorResolver {

    resolve(
        page: Page,
        metadata: ScopedLocator
    ): Locator {

        let scope: Page | FrameLocator = page;

        for (const frame of metadata.frames ?? []) {

            scope = scope.frameLocator(frame);
        }

        switch (metadata.type) {

            case "css":

                return scope.locator(
                    metadata.value
                );

            case "label":

                return scope.getByLabel(
                    metadata.value,
                    { exact: true }
                );

            case "text":

                return scope.getByText(
                    metadata.value,
                    { exact: true }
                );

            default:

                throw new Error(
                    "Unsupported locator type"
                );
        }
    }
}
