import { expect, test } from "@playwright/test";
import { MetadataLoader } from "../../src/engine/metadata-loader.js";
import { MetadataParser } from "../../src/engine/metadata-parser.js";
import { MetadataValidator } from "../../src/engine/metadata-validator.js";

const loader = new MetadataLoader();
const validator = new MetadataValidator();
const parser = new MetadataParser();

test("Day 16 schemas reject malformed screens, steps and data", () => {
    expect(() => validator.screen({ screenId: "CUSTOMER", url: "/customer.html", fields: {} }))
        .toThrow(/fields/);
    expect(() => validator.screen({ screenId: "CUSTOMER", url: "/customer.html", fields: { name: { type: "textbox", locator: " " } } }))
        .toThrow(/locator/);
    expect(() => validator.scenario({ id: "TC1", name: "Invalid", screenId: "CUSTOMER", steps: [{ field: "name", action: "delete" }] }))
        .toThrow(/action/);
    expect(() => validator.scenario({ id: "TC1", name: "Invalid", screenId: "CUSTOMER", steps: [{ field: "name", action: "fill" }] }))
        .toThrow(/dataKey/);
    expect(() => validator.testData({ customerName: 123 })).toThrow(/customerName/);
    expect(validator.testData({ customerName: "" })).toEqual({ customerName: "" });
});

test("Day 17 JSON and XML represent identical typed metadata", async () => {
    expect(await loader.loadScreen("metadata/screens/customer.xml"))
        .toEqual(await loader.loadScreen("metadata/screens/customer.json"));
    expect(await loader.loadScenario("scenarios/create-customer.xml"))
        .toEqual(await loader.loadScenario("scenarios/create-customer.json"));
    expect(await loader.loadTestData("test-data/customer-data.xml"))
        .toEqual(await loader.loadTestData("test-data/customer-data.json"));
});

test("Day 17 parser handles singleton XML entries and string values", () => {
    const data = parser.parse('<testData><entry key="code" value="001"/></testData>', ".xml", "testData");
    expect(validator.testData(data)).toEqual({ code: "001" });
    const blank = parser.parse('<testData><entry key="name" value=""/></testData>', ".xml", "testData");
    expect(validator.testData(blank)).toEqual({ name: "" });
    expect(validator.testData(parser.parse('<testData/>', ".xml", "testData"))).toEqual({});
});

test("Day 17 parser rejects malformed documents, unexpected properties and duplicate keys", () => {
    expect(() => parser.parse('{"id":', ".json")).toThrow();
    expect(() => parser.parse("<screen><fields></screen>", ".xml", "screen")).toThrow("Malformed XML");
    expect(() => parser.parse('<testData><entry key="x" value="a"/><entry key="x" value="b"/></testData>', ".xml", "testData"))
        .toThrow("Duplicate XML key");
    expect(() => parser.parse('<testData><entry key="x" value="a" extra="b"/></testData>', ".xml", "testData"))
        .toThrow("Unexpected XML property");
    expect(() => parser.parse("<testData/>", ".txt", "testData")).toThrow("Unsupported metadata format");
});

test("Day 17 cross-document validation detects a mismatched screen or unknown field", async () => {
    const screen = await loader.loadScreen("metadata/screens/customer.json");
    const scenario = await loader.loadScenario("scenarios/create-customer.json");
    const data = await loader.loadTestData("test-data/customer-data.json");
    expect(() => validator.validateExecution(screen, { ...scenario, screenId: "OTHER" }, data)).toThrow("metadata mismatch");
    expect(() => validator.validateExecution(screen, { ...scenario, steps: [{ field: "missing", action: "click" }] }, data)).toThrow("Field not found");
});
