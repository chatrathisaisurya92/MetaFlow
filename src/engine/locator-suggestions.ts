import type { Page } from "playwright";
import type { ScreenMetadata } from "./types.js";
import type { LocatorResolver } from "./locator-resolver.js";
import type { StepReport } from "./execution-report.js";

export async function suggestLocators(page: Page, screen: ScreenMetadata, fieldName: string, resolver: LocatorResolver): Promise<NonNullable<StepReport["locatorSuggestions"]>> {
    if (await resolver.resolve(page, screen, fieldName).count() !== 0) return [];
    const field = screen.fields[fieldName];
    const original = field.locator;
    const semantic = typeof original === "string" ? original.match(/^#([\w-]+)$/)?.[1] :
        original.type === "role" ? original.name : ["label", "text", "placeholder", "testId"].includes(original.type) ? original.value : undefined;
    const words = (value: string) => value.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ");
    const names = [...new Set([semantic, semantic && words(semantic), fieldName, words(fieldName), words(fieldName).replace(/\b\w/g, ch => ch.toUpperCase()), semantic && words(semantic).replace(/\b\w/g, ch => ch.toUpperCase())].filter((name): name is string => !!name))];
    const suggestions: NonNullable<StepReport["locatorSuggestions"]> = [];
    for (const value of names) {
        const alternatives = [
            { type: "label" as const, locator: page.getByLabel(value, { exact: true }) },
            { type: "placeholder" as const, locator: page.getByPlaceholder(value, { exact: true }) },
            { type: "testId" as const, locator: page.getByTestId(value) },
            { type: "text" as const, locator: page.getByText(value, { exact: true }) }
        ];
        for (const candidate of alternatives) {
            if (await candidate.locator.count() !== 1 || !await candidate.locator.isVisible()) continue;
            const compatible = await candidate.locator.evaluate((element, type) => {
                if (type === "textbox") return element.matches("input:not([type=checkbox]):not([type=radio]),textarea,[contenteditable=true]");
                if (type === "dropdown") return element.matches("select,[role=combobox]");
                if (type === "button") return element.matches("button,a,input[type=submit],[role=button]");
                if (type === "checkbox" || type === "radio") return element.matches(`input[type=${type}],[role=${type}]`);
                return true;
            }, field.type);
            if (compatible) suggestions.push({ type: candidate.type, value, evidence: "Exactly one visible element with a compatible field type on the failed page. Review before changing metadata." });
        }
    }
    return suggestions.slice(0, 6);
}
