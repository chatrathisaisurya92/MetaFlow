import { XMLParser, XMLValidator } from "fast-xml-parser";

export type MetadataKind = "screen" | "scenario" | "testData";

type XmlObject = Record<string, unknown>;

const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@",
    parseAttributeValue: false,
    parseTagValue: false,
    trimValues: false,
    ignoreDeclaration: true,
    ignorePiTags: true
});

function readObject(value: unknown, path: string, allowedKeys: string[]): XmlObject {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error(`Expected XML element at ${path}`);
    }
    const node = value as XmlObject;
    for (const [key, child] of Object.entries(node)) {
        if (key === "#text" && typeof child === "string" && !child.trim()) continue;
        if (!allowedKeys.includes(key)) {
            throw new Error(`Unexpected XML property ${path}/${key}`);
        }
    }
    return node;
}

function elements(value: unknown): unknown[] {
    if (value === undefined) return [];
    return Array.isArray(value) ? value : [value];
}

function namedEntries(
    rows: unknown[], path: string, keyAttribute: string, allowedKeys: string[],
    readValue: (node: XmlObject) => unknown
): Record<string, unknown> {
    const result = new Map<string, unknown>();
    for (const row of rows) {
        const node = readObject(row, path, [keyAttribute, ...allowedKeys]);
        const key = node[keyAttribute];
        if (typeof key !== "string" || !key.trim()) {
            throw new Error(`Missing XML key ${path}/${keyAttribute}`);
        }
        if (result.has(key)) throw new Error(`Duplicate XML key ${path}: ${key}`);
        result.set(key, readValue(node));
    }
    return Object.fromEntries(result);
}

function readField(node: XmlObject): unknown {
    if (!Object.hasOwn(node, "locator")) {
        return { type: node["@type"], locator: node["@locator"] };
    }
    if (Object.hasOwn(node, "@locator")) {
        throw new Error("A field cannot use both locator attribute and locator element");
    }
    const locator = readObject(node.locator, "screen/fields/field/locator", ["@type", "@value", "@name", "@exact"]);
    const exact = locator["@exact"];
    return {
        type: node["@type"],
        locator: {
            type: locator["@type"], value: locator["@value"],
            ...(Object.hasOwn(locator, "@name") ? { name: locator["@name"] } : {}),
            ...(Object.hasOwn(locator, "@exact") ? { exact: exact === "true" ? true : exact === "false" ? false : exact } : {})
        }
    };
}

function parseScreen(root: unknown): unknown {
    const node = readObject(root, "screen", ["@screenId", "@url", "fields"]);
    const fields = readObject(node.fields, "screen/fields", ["field"]);
    return {
        screenId: node["@screenId"],
        url: node["@url"],
        fields: namedEntries(elements(fields.field), "screen/fields/field", "@name", ["@type", "@locator", "locator"], readField)
    };
}

function parseScenario(root: unknown): unknown {
    const node = readObject(root, "scenario", ["@id", "@name", "@screenId", "steps"]);
    const steps = readObject(node.steps, "scenario/steps", ["step"]);
    return {
        id: node["@id"],
        name: node["@name"],
        screenId: node["@screenId"],
        steps: elements(steps.step).map(step => {
            const item = readObject(step, "scenario/steps/step", ["@field", "@action", "@dataKey", "@variableKey", "@timeout", "@state", "@retainAs", "when"]);
            const timeout = item["@timeout"];
            const when = Object.hasOwn(item, "when") ? readObject(item.when, "scenario/steps/step/when", ["@source", "@key", "@operator", "@value"]) : undefined;
            return {
                field: item["@field"],
                action: item["@action"],
                ...(Object.hasOwn(item, "@dataKey") ? { dataKey: item["@dataKey"] } : {}),
                ...(Object.hasOwn(item, "@variableKey") ? { variableKey: item["@variableKey"] } : {}),
                ...(Object.hasOwn(item, "@timeout") ? { timeout: typeof timeout === "string" && /^\d+$/.test(timeout) ? Number(timeout) : timeout } : {}),
                ...(Object.hasOwn(item, "@state") ? { state: item["@state"] } : {}),
                ...(Object.hasOwn(item, "@retainAs") ? { retainAs: item["@retainAs"] } : {}),
                ...(when ? { when: { source: when["@source"], key: when["@key"], operator: when["@operator"], value: when["@value"] } } : {})
            };
        })
    };
}

function parseTestData(root: unknown): unknown {
    if (root === "") return {};
    const node = readObject(root, "testData", ["entry"]);
    return namedEntries(elements(node.entry), "testData/entry", "@key", ["@value"], entry => entry["@value"]);
}

export class MetadataParser {
    parse(content: string, extension: string, kind?: MetadataKind): unknown {
        if (extension === ".json") return JSON.parse(content.replace(/^\uFEFF/, ""));
        if (extension !== ".xml") throw new Error(`Unsupported metadata format: ${extension || "(none)"}`);
        if (!kind) throw new Error("XML metadata requires a document kind");
        if (/<!DOCTYPE\s/i.test(content)) throw new Error("XML document type declarations are unsupported");

        const validation = XMLValidator.validate(content);
        if (validation !== true) {
            throw new Error(`Malformed XML at line ${validation.err.line}: ${validation.err.msg}`);
        }

        const document = readObject(parser.parse(content), "document", [kind]);
        switch (kind) {
            case "screen": return parseScreen(document.screen);
            case "scenario": return parseScenario(document.scenario);
            case "testData": return parseTestData(document.testData);
        }
    }
}
