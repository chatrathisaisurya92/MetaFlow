import { readFile } from "node:fs/promises";

export class MetadataLoader {

    async load<T>(filePath: string): Promise<T> {

        try {

            const content = await readFile(
                filePath,
                "utf8"
            );

            return JSON.parse(content) as T;

        } catch (error) {

            throw new Error(
                `Unable to load metadata: ${filePath}. ${String(error)}`
            );
        }
    }
}
