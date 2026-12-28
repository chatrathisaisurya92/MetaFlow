import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { openDatabase } from "../../src/db/database.js";
import { BusinessStore } from "../../src/db/business-store.js";

test("API authentication, CRUD and database checks", async ({ request }) => {
    expect((await request.get("/api/scenarios",{headers:{Authorization:""}})).status()).toBe(401);
    const response = await request.post("/api/customers",{data:{name:"API customer",email:randomUUID()+"@example.test",country:"India"}});
    expect(response.status()).toBe(201);
    const customer = await response.json();
    expect((await request.post("/api/orders",{data:{customerId:customer.id,product:"Laptop",quantity:0}})).status()).toBe(400);
    const orderResponse = await request.post("/api/orders",{data:{customerId:customer.id,product:"Laptop",quantity:2}});
    expect(orderResponse.status()).toBe(201);
    const order = await orderResponse.json();
    expect(await (await request.get("/api/orders/"+order.id)).json()).toEqual(order);
    const db = openDatabase(process.env.METAFLOW_TEST_DB!);
    try {const business=new BusinessStore(db);expect(business.getCustomer(customer.id)).toEqual(customer);expect(business.getOrder(order.id)).toEqual(order)}
    finally {db.close()}
});
test("UI submission persists in API and SQLite",async ({page,request})=>{
    await page.goto("/persist-customer.html");
    const email=randomUUID()+"@example.test";
    await page.getByLabel("Name").fill("UI customer");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Country").fill("India");
    await page.getByRole("button",{name:"Save customer"}).click();
    await expect(page.getByRole("status")).toHaveText(/Customer saved: \d+/);
    const id=Number((await page.getByRole("status").textContent())!.split(": ")[1]);
    const customer=await (await request.get("/api/customers/"+id)).json();
    expect(customer.email).toBe(email);
    const db=openDatabase(process.env.METAFLOW_TEST_DB!);
    try {expect(new BusinessStore(db).getCustomer(id)).toEqual(customer)} finally {db.close()}
});
test("Dashboard quick run, full regression, trace and rerun history", async ({page,request})=>{
    await page.goto("/");
    await page.getByLabel("API token (if configured)").fill("test-token");
    await page.getByLabel("API token (if configured)").blur();
    await expect(page.locator("#scenario option")).toHaveCount(3);
    await page.getByLabel("Website").selectOption("toolshop");
    await expect(page.locator("#scenario option")).toHaveCount(2);
    await expect(page.getByLabel("Scenario")).toHaveValue("TS001");
    await page.getByLabel("Website").selectOption("automation-exercise");
    await expect(page.getByLabel("Scenario")).toHaveValue("AE001");
    await page.getByLabel("Website").selectOption("local");
    await expect(page.locator("#scenario option")).toHaveCount(3);
    expect((await request.post("/api/runs", {data:{mode:"quick",website:"local",scenarioId:"TS001"}})).status()).toBe(400);
    await expect(page.getByLabel("Browser mode")).toHaveValue("headless");
    await expect(page.getByLabel("Browser mode").locator("option")).toHaveCount(2);
    expect((await request.post("/api/runs", { data: { mode: "quick", browserMode: "invalid" } })).status()).toBe(400);
    await page.getByRole("button",{name:"Quick run"}).click();
    await expect.poll(async()=>{const runs=await (await request.get("/api/runs")).json();return runs[0]?.status},{timeout:60000}).toBe("passed");
    const quick=(await (await request.get("/api/runs")).json())[0];
    expect(quick.browserMode).toBe("headless");
    expect((await request.get("/api/runs/"+quick.id+"/artifacts/trace.zip")).ok()).toBeTruthy();
    const response=await request.post("/api/runs",{data:{mode:"full"}});
    expect(response.status()).toBe(202);
    const full=await response.json();
    await expect.poll(async()=> (await (await request.get("/api/runs/"+full.id)).json()).status,{timeout:60000}).toBe("passed");
    const rerun=await (await request.post("/api/runs/"+full.id+"/rerun")).json();
    expect(rerun.previousId).toBe(full.id);
    expect(rerun.browserMode).toBe("headless");
    await expect.poll(async()=> (await (await request.get("/api/runs/"+rerun.id)).json()).status,{timeout:60000}).toBe("passed");
});
