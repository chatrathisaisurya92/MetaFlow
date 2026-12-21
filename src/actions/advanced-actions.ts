import type {
    Page,
    Locator
} from "playwright";

import { mkdir } from "node:fs/promises";

import { join } from "node:path";

export async function openPopup(

    page: Page,

    locator: Locator

): Promise<Page> {

    const [popup] = await Promise.all([

        page.waitForEvent("popup", {
            timeout: 10000
        }),

        locator.click()
    ]);

    await popup.waitForLoadState();

    return popup;
}

export async function uploadFile(

    locator: Locator,

    filePath: string

): Promise<void> {

    await locator.setInputFiles(filePath);
}

export async function downloadFile(

    page: Page,

    locator: Locator

): Promise<string> {

    const [download] = await Promise.all([

        page.waitForEvent("download", {
            timeout: 10000
        }),

        locator.click()
    ]);

    const directory = "artifacts/downloads";

    await mkdir(directory, {
        recursive: true
    });

    const filePath = join(

        directory,

        "customers.csv"
    );

    await download.saveAs(filePath);

    return filePath;
}
