import { test, expect, type APIRequestContext } from "@playwright/test";
import { openDatabase } from "../../src/db/database.js";
import { LocatorResolver } from "../../src/engine/locator-resolver.js";
import { suggestLocators } from "../../src/engine/locator-suggestions.js";
import { AutomationAssistant, OllamaModel } from "../../src/ai/assistant.js";
import { QualityService } from "../../src/quality/service.js";
import { MetadataStore } from "../../src/db/metadata-store.js";
import { RunStore } from "../../src/api/run-store.js";
import { RunService } from "../../src/api/run-service.js";
import { seedMetadata } from "../../src/db/seed.js";

async function complete(request: APIRequestContext, input: object) {
    const queued = await request.post("/api/quality/jobs",{data:input});
    expect(queued.status()).toBe(202);
    const {id}=await queued.json();
    await expect.poll(async()=> (await (await request.get("/api/quality/jobs/"+id)).json()).status,{ timeout:60000 }).toMatch(/passed|failed/);
    return (await request.get("/api/quality/jobs/"+id)).json();
}
test("quality contract, load, accessibility and visual checks record actual results", async ({request})=>{
    const contract=await complete(request,{kind:"contract",target:"health",expectedStatus:200});
    expect(contract.status).toBe("passed");
    const broken=await complete(request,{kind:"contract",target:"health",expectedStatus:200,schema:{type:"object",required:["missing"]}});
    expect(broken.status).toBe("failed");
    const load=await complete(request,{kind:"performance",engine:"native",requests:10,concurrency:2,maxP95:5000});
    expect(load.status).toBe("passed");
    expect(load.result.metrics.requests).toBe(10);
    expect((await request.post("/api/quality/jobs",{data:{kind:"performance",engine:"native",requests:1000,concurrency:2,maxP95:500}})).status()).toBe(400);
    const a11y=await complete(request,{kind:"accessibility",target:"customer",browser:"chromium"});
    expect(a11y.result.metrics.violations).toBeGreaterThanOrEqual(0);
    const baseline=await complete(request,{kind:"visual",target:"customer",browser:"chromium",baseline:true});
    expect(baseline.status).toBe("passed");
    const compare=await complete(request,{kind:"visual",target:"customer",browser:"chromium",threshold:1});
    expect(compare.result.metrics.changedPercent).toBeLessThanOrEqual(1);
    expect((await request.get("/api/quality/jobs/"+compare.id+"/artifacts/diff.png")).status()).toBe(200);
});
test("knowledge retrieval, generation approval, suite and scheduling use persistent data",async({request})=>{
    const saved=await request.post("/api/quality/knowledge",{data:{title:"Customer confirmation",category:"requirement",text:"Customer registration requires customer name and confirmation."}});
    expect(saved.status()).toBe(201);
    const retrieved=await (await request.post("/api/quality/retrieve",{data:{query:"customer confirmation"}})).json();expect(retrieved.some((row:{title:string})=>row.title==="Customer confirmation")).toBe(true);
    const plan={name:"Generated customer validation",steps:[{field:"customerName",action:"fill",dataKey:"customerName"},{field:"customerName",action:"verifyVisible"}]};
    // Use existing schema data and a fake model for deterministic generation. Approval is a separate step.
    const db=openDatabase(":memory:");
    try{
        const catalog=new MetadataStore(db);await seedMetadata(catalog);
        const runs=new RunService(catalog,new RunStore(db),"http://127.0.0.1:4181");
        class GeneratorModel extends OllamaModel { async chat(){return JSON.stringify(plan);} }
        const service=new QualityService(db,catalog,runs,"http://127.0.0.1:4181",new GeneratorModel("test-model"));
        const generated=await service.generate("TC001","Customer field visible");expect(generated.scenario.steps).toHaveLength(2);
        expect(service.approveDraft(generated.id).approvedId).toBe(generated.scenario.id);
    }finally{db.close();}
    const draft=await request.post("/api/quality/drafts/preview",{data:{baseId:"TC001",requirement:"Verify customer field exists",plan:{name:"Customer field visible",steps:[{field:"customerName",action:"verifyVisible"}]}}});
    expect(draft.status()).toBe(201);
    const data=await draft.json();
    expect((await request.post("/api/quality/drafts/"+data.id+"/approve")).ok()).toBe(true);
    const suiteResponse=await request.post("/api/quality/suites",{data:{name:"Customer smoke",website:"local",scenarioIds:[data.scenario.id],browserEngines:["chromium"],browserMode:"headless"}});
    expect(suiteResponse.status()).toBe(201);
    const suite=await suiteResponse.json();
    const queued=await (await request.post("/api/quality/suites/"+suite.id+"/run")).json();
    expect(queued[0].browserEngine).toBe("chromium");
    await expect.poll(async()=>(await (await request.get("/api/runs/"+queued[0].id)).json()).status,{timeout:60000}).toBe("passed");
    const schedule=await (await request.post("/api/quality/schedules",{data:{name:"Periodic smoke",suiteId:suite.id,everyMinutes:1}})).json();
    expect(schedule.enabled).toBe(true);
    const persisted=await (await request.patch("/api/quality/schedules/"+schedule.id,{data:{enabled:false}})).json();expect(persisted.enabled).toBe(false);
});
test("locator recovery proposes only unique compatible visible selectors",async({page})=>{
    await page.setContent('<label for="renamed">Customer Name</label><input id="renamed">');
    const suggestions=await suggestLocators(page,{screenId:"EXAMPLE",url:"/customer.html",fields:{customerName:{type:"textbox",locator:"#customerName"}}},"customerName",new LocatorResolver());
    expect(suggestions).toContainEqual(expect.objectContaining({type:"label",value:"Customer Name"}));
    await page.setContent('<label for="a">Customer Name</label><input id="a"><label for="b">Customer Name</label><input id="b">');
    expect(await suggestLocators(page,{screenId:"EXAMPLE",url:"/customer.html",fields:{customerName:{type:"textbox",locator:"#customerName"}}},"customerName",new LocatorResolver())).toHaveLength(0);
});
test("quality dashboard and direct MCP quality execution",async({page,request})=>{
    const assistant=new AutomationAssistant("http://127.0.0.1:4181","test-token");
    const result=await assistant.respond({prompt:"Run API contract test",browserMode:"headless",website:"local"});
    expect(result.tool).toBe("quality_check");expect(result.qualityJobId).toBeTruthy();
    await page.goto("/");
    await page.getByRole("button",{name:"Performance Testing",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Performance Testing",exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Run load test"}).click();
    await expect(page.locator("#performance-history")).toContainText("performance");
    await page.getByRole("button",{name:"Database Testing",exact:true}).click();
    await expect(page.locator("#db-cards")).toContainText("DB001");
    await expect.poll(async()=>(await (await request.get("/api/quality/jobs/"+result.qualityJobId)).json()).status,{timeout:60000}).toBe("passed");
});

test("browser matrix executes real Chromium, Firefox and WebKit contexts", async ({request}) => {
    test.setTimeout(150000);
    const response=await request.post("/api/quality/suites",{data:{name:"Cross browser smoke",website:"local",scenarioIds:["TC001"],browserEngines:["chromium","firefox","webkit"],browserMode:"headless"}});
    expect(response.status()).toBe(201);
    const suite=await response.json();
    const queued=await (await request.post("/api/quality/suites/"+suite.id+"/run")).json();
    expect(queued.map((run:{browserEngine:string})=>run.browserEngine)).toEqual(["chromium","firefox","webkit"]);
    for(const run of queued)await expect.poll(async()=>(await (await request.get("/api/runs/"+run.id)).json()).status,{timeout:60000}).toBe("passed");
});
