export const websites = [
    { id: "local", name: "MetaFlow local demo", host: null },
    { id: "toolshop", name: "Toolshop", host: "practicesoftwaretesting.com" },
    { id: "automation-exercise", name: "Automation Exercise", host: "www.automationexercise.com" },
    { id: "sqlserver", name: "MetaFlow SQL Server DB Testing", host: null }
] as const;
export type Website = typeof websites[number]["id"];
export function isWebsite(value: unknown): value is Website {
    return websites.some(site => site.id === value);
}
export function websiteForUrl(url: string): Website {
    if (url.startsWith("/") && !url.startsWith("//")) return "local";
    const target = new URL(url);
    const site = websites.find(item => item.host === target.hostname && target.protocol === "https:");
    if (!site) throw new Error("Unsupported scenario website: " + target.hostname);
    return site.id;
}
