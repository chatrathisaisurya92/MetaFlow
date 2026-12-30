import type { Express } from "express";
import { resolve, join } from "node:path";
import { z } from "zod";
import { generatedPlan, type QualityService, type QualityJob, type Schedule } from "./service.js";

const browser = z.enum(["chromium","firefox","webkit"]);
const website = z.enum(["local","toolshop","automation-exercise","sqlserver"]);
const audit = z.enum(["customer","orders","toolshop","exercise"]);
const checks = z.union([
    z.object({kind:z.enum(["visual","accessibility"]),target:audit,browser:browser.default("chromium"),baseline:z.boolean().optional(),threshold:z.number().min(0).max(100).default(1)}),
    z.object({kind:z.literal("performance"),engine:z.enum(["native","k6"]),requests:z.number().int().min(1).max(100),concurrency:z.number().int().min(1).max(5),maxP95:z.number().min(1).max(30000)}),
    z.object({kind:z.literal("contract"),target:z.enum(["health","toolshop","exercise"]),schema:z.record(z.string(),z.unknown()).optional(),expectedStatus:z.number().int().min(100).max(599).default(200)})
]);
const draftInput = z.object({baseId:z.string().min(1),requirement:z.string().trim().min(3).max(3000)});
export function qualityRoutes(app: Express, service: QualityService) {
    const root="/api/quality", store=service.store;
    app.get(root+"/jobs", (_req,res)=>res.json(store.list<QualityJob>("job")));
    app.get(root+"/jobs/:id", (req,res)=>{ const job=store.get<QualityJob>("job",String(req.params.id)); if(!job){res.status(404).json({error:"Quality job not found"});return;}res.json(job); });
    app.post(root+"/jobs", (req,res)=>res.status(202).json(service.start(checks.parse(req.body))));
    app.get(root+"/jobs/:id/artifacts/:file", (req,res)=>{
        const job=store.get<QualityJob>("job",String(req.params.id));
        if(!job?.result?.artifacts?.includes(String(req.params.file))){res.status(404).json({error:"Artifact not found"});return;}
        res.sendFile(resolve(join(service.checks.directory,job.id,String(req.params.file))));
    });
    app.get(root+"/suites", (_req,res)=>res.json(store.list("suite")));
    app.post(root+"/suites",(req,res)=>res.status(201).json(service.saveSuite(z.object({name:z.string().trim().min(1).max(100),website,scenarioIds:z.array(z.string()).min(1).max(30),browserEngines:z.array(browser).min(1).max(3),browserMode:z.enum(["headless","headed"]).default("headless")}).parse(req.body))));
    app.post(root+"/suites/:id/run",(req,res)=>res.status(202).json(service.runSuite(String(req.params.id))));
    app.get(root+"/schedules",(_req,res)=>res.json(store.list("schedule")));
    app.post(root+"/schedules",(req,res)=>res.status(201).json(service.addSchedule(z.object({name:z.string().trim().min(1).max(100),suiteId:z.string().uuid(),everyMinutes:z.number().int().min(1).max(10080)}).parse(req.body))));
    app.patch(root+"/schedules/:id",(req,res)=>{
        const schedule=store.get<Schedule>("schedule",String(req.params.id));if(!schedule){res.status(404).json({error:"Schedule not found"});return;}
        const {enabled}=z.object({enabled:z.boolean()}).parse(req.body);
        if(enabled&&!schedule.enabled&&store.list<Schedule>("schedule").filter(item=>item.enabled).length>=10){res.status(400).json({error:"Pause another schedule before enabling this one"});return;}
        schedule.enabled=enabled;
        if(enabled)schedule.nextAt=new Date(Date.now()+schedule.everyMinutes*60000).toISOString();
        res.json(store.save("schedule",schedule));
    });
    app.get(root+"/knowledge",(_req,res)=>res.json(store.list("knowledge")));
    app.post(root+"/knowledge",(req,res)=>res.status(201).json(store.create("knowledge",z.object({title:z.string().trim().min(1).max(120),text:z.string().trim().min(1).max(10000),category:z.enum(["requirement","defect","notes"])}).parse(req.body))));
    app.delete(root+"/knowledge/:id",(req,res)=>{store.delete("knowledge",String(req.params.id));res.json({ok:true});});
    app.post(root+"/retrieve",(req,res)=>res.json(service.retrieve(z.object({query:z.string().min(1).max(3000)}).parse(req.body).query)));
    app.get(root+"/drafts",(_req,res)=>res.json(store.list("draft")));
    app.post(root+"/drafts",async(req,res)=>{const input=draftInput.parse(req.body);res.status(201).json(await service.generate(input.baseId,input.requirement));});
    app.post(root+"/drafts/preview",(req,res)=>{const input=draftInput.extend({plan:generatedPlan}).parse(req.body);res.status(201).json(service.previewDraft(input.baseId,input.requirement,input.plan));});
    app.post(root+"/drafts/:id/approve",(req,res)=>res.json(service.approveDraft(String(req.params.id))));
    app.get(root+"/defects/:id",(req,res)=>res.json(service.defect(String(req.params.id))));
    app.get(root+"/jira",(_req,res)=>res.json({configured:Boolean(process.env.METAFLOW_JIRA_URL&&process.env.METAFLOW_JIRA_PROJECT&&process.env.METAFLOW_JIRA_EMAIL&&process.env.METAFLOW_JIRA_TOKEN),issues:store.list("jira")}));
    app.post("/api/admin/quality/jira",async(req,res)=>res.status(201).json(await service.jira(z.object({runId:z.string().uuid(),confirmed:z.literal(true)}).parse(req.body).runId)));
}
