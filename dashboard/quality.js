const qualityKinds = { contracts:"contract", performance:"performance", visual:"visual", accessibility:"accessibility" };
const qualitySelected = {};
let defectDraft;
let qualityReportRows=[];
let qualityBusy = false;
const qualityUrl = "/quality";
function qStatus(page, text) { const node=$(page+"-status"); if(node)node.textContent=text; }
function qChoices(node, rows, label, value) {
    const original=node.value;
    node.replaceChildren(...rows.map(row=>new Option(label(row), value(row))));
    if([...node.options].some(option=>option.value===original))node.value=original;
}
function qEmpty(container,text="Nothing recorded yet.") { container.replaceChildren(element("p",text,"hint")); }
function qRow(title,subtitle,actions=[],state) {
    const row=element("div","","quality-list-row"), words=element("div");
    words.append(element("strong",title),element("small",subtitle));
    row.append(words);
    const controls=element("div","","buttons");
    if(state)controls.append(statusBadge(state));
    controls.append(...actions);row.append(controls);return row;
}
function qualityMetric(name,value) {
    const node=element("article","","quality-stat");node.append(element("small",name),element("strong",typeof value==="number"?new Intl.NumberFormat(undefined,{maximumFractionDigits:3}).format(value):String(value)));return node;
}
function reviewQualityJob(page,job) {
    qualitySelected[page]=job.id;
    const details=$(page+"-details");details.hidden=false;details.replaceChildren();
    const head=element("div","","card-heading");const title=element("div");title.append(element("h2",job.input.kind+" check"),element("p",job.result?.summary||job.error||job.status));head.append(title,statusBadge(job.status));details.append(head);
    if(job.result){
        const metrics=element("div","","quality-metrics");
        for(const [key,value] of Object.entries(job.result.metrics))metrics.append(qualityMetric(key.replace(/([A-Z])/g," $1"),value));
        details.append(metrics);
        if(job.result.details?.length)details.append(element("pre",JSON.stringify(job.result.details,null,2),"quality-pre"));
        if(job.result.artifacts?.length){
            const artifacts=element("div","","quality-artifacts");
            for(const filename of job.result.artifacts){const url="/api/quality/jobs/"+job.id+"/artifacts/"+filename;
                const block=element("div");const link=element("a",filename);link.href=url;link.target="_blank";link.rel="noopener";block.append(link);
                if(filename.endsWith(".png")){const image=element("img");image.src=url;image.alt=filename;image.loading="lazy";block.append(image);}artifacts.append(block);}
            details.append(artifacts);
        }
    }
}
async function qualityHistory(page){
    const jobs=(await api(qualityUrl+"/jobs")).filter(job=>job.input.kind===qualityKinds[page]);
    if(activePage!==page)return;
    const container=$(page+"-history");container.replaceChildren();
    if(!jobs.length){qEmpty(container);return;}
    for(const job of jobs.slice(0,50))container.append(qRow(job.input.kind+" · "+(job.input.target||job.input.engine),dateText(job.createdAt)+" · "+(job.result?.summary||job.error||job.status),[button("Inspect",()=>reviewQualityJob(page,job))],job.status));
    const selectedJob=jobs.find(job=>job.id===qualitySelected[page]);
    if(selectedJob)reviewQualityJob(page,selectedJob);
}
async function startQuality(page,input) {
    qStatus(page,"Queuing quality check…");
    try{const job=await api(qualityUrl+"/jobs","POST",input);qualitySelected[page]=job.id;qStatus(page,"Queued. Results update automatically.");await qualityHistory(page);}
    catch(error){qStatus(page,error.message);}
}
async function qualityOverview(){
    const jobs=await api(qualityUrl+"/jobs");
    if(activePage!=="dashboard")return;
    const node=$("quality-overview");node.replaceChildren(...[
        qualityMetric("Quality checks",jobs.length),qualityMetric("Passed",jobs.filter(j=>j.status==="passed").length),
        qualityMetric("Failed",jobs.filter(j=>j.status==="failed").length),qualityMetric("In progress",jobs.filter(j=>["queued","running"].includes(j.status)).length)
    ]);
}
function refillSuiteCases(){
    const target=$("suite-target").value,rows=catalog.filter(row=>row.website===target);
    $("suite-mode").disabled=rows.every(row=>row.executionType!=="ui");
    for(const box of document.querySelectorAll('[name="suite-engine"]'))box.disabled=rows.every(row=>row.executionType!=="ui");
    const node=$("suite-cases");node.replaceChildren();
    for(const item of rows){const label=element("label");const box=element("input");box.type="checkbox";box.value=item.scenarioId;box.name="suite-case";label.append(box,document.createTextNode(item.scenarioId+" — "+item.name));node.append(label);}
}
async function suiteList(){
    const suites=await api(qualityUrl+"/suites");if(activePage!=="suites")return;
    const list=$("suites-list");list.replaceChildren();
    for(const suite of suites)list.append(qRow(suite.name,suite.website+" · "+suite.scenarioIds.join(", ")+" · "+suite.browserEngines.join(" / "),[button("Run suite",async()=>{try{const queued=await api(qualityUrl+"/suites/"+suite.id+"/run","POST");qStatus("suites",queued.length+" run(s) queued.");await refresh();}catch(e){qStatus("suites",e.message);}})]));
    if(!suites.length)qEmpty(list);
}
async function generatorList(){
    const drafts=await api(qualityUrl+"/drafts");if(activePage!=="generator")return;
    const list=$("generator-list");list.replaceChildren();
    for(const draft of drafts){const item=element("div","","quality-draft");item.append(qRow(draft.scenario.name,draft.requirement,draft.approvedId?[button("Open test cases",()=>setPage("cases"))]:[button("Approve & save",async()=>{try{await api(qualityUrl+"/drafts/"+draft.id+"/approve","POST");await loadWorkspace();await generatorList();qStatus("generator","Scenario approved and saved to the catalog.");}catch(e){qStatus("generator",e.message);}})],draft.approvedId?"passed":undefined));item.append(element("pre",JSON.stringify(draft.scenario.steps,null,2),"quality-pre"));list.append(item);}
    if(!drafts.length)qEmpty(list);
}
function databaseModule(){
    const rows=catalog.filter(row=>row.website==="sqlserver");
    const cards=$("db-cards");cards.replaceChildren();
    for(const row of rows){const card=element("div","","quality-tile");card.append(element("small",row.scenarioId),element("h3",row.name),button("Execute",async()=>{try{const run=await api("/runs","POST",{mode:"quick",scenarioId:row.scenarioId,website:"sqlserver"});selected=run.id;qStatus("database","Run queued. Open Test Results for SQL evidence.");await refresh();databaseModule();}catch(e){qStatus("database",e.message);}}));cards.append(card);}
    const history=$("db-history");history.replaceChildren();
    const dbRuns=runs.filter(run=>run.website==="sqlserver").slice(0,15);
    for(const run of dbRuns)history.append(qRow(run.scenarios.join(", "),dateText(run.createdAt),[button("View result",()=>openRun(run.id))],run.status));
    if(!dbRuns.length)qEmpty(history);
}
async function knowledgeList(){
    const rows=await api(qualityUrl+"/knowledge");if(activePage!=="knowledge")return;
    const list=$("knowledge-list");list.replaceChildren();
    for(const row of rows)list.append(qRow(row.title,row.category+" · "+row.text,[button("Delete",async()=>{if(!window.confirm("Remove this knowledge entry?"))return;try{await api(qualityUrl+"/knowledge/"+row.id,"DELETE");await knowledgeList();}catch(e){qStatus("knowledge",e.message);}})]));
    if(!rows.length)qEmpty(list);
}
async function scheduleList(){
    const [suites,schedules]=await Promise.all([api(qualityUrl+"/suites"),api(qualityUrl+"/schedules")]);if(activePage!=="schedules")return;
    qChoices($("schedule-suite"),suites,row=>row.name,row=>row.id);
    const list=$("schedule-list");list.replaceChildren();
    for(const row of schedules)list.append(qRow(row.name,"Every "+row.everyMinutes+" min · Next "+dateText(row.nextAt)+(row.error?" · "+row.error:"")+(row.lastRunIds?.length?" · Last "+row.lastRunIds.map(x=>x.slice(0,8)).join(", "):""),[button(row.enabled?"Pause":"Enable",async()=>{try{await api(qualityUrl+"/schedules/"+row.id,"PATCH",{enabled:!row.enabled});await scheduleList();}catch(e){qStatus("schedules",e.message);}})],row.enabled?"passed":"skipped"));
    if(!schedules.length)qEmpty(list);
}
async function defectModule(){
    qChoices($("defect-run"),runs.filter(run=>run.status==="failed"),run=>run.scenarios.join(", ")+" · "+run.id.slice(0,8),run=>run.id);
    const response=await api(qualityUrl+"/jira");if(activePage!=="defects")return;
    $("jira-state").textContent=response.configured?"Jira configured. Creating an issue requires an administrator and explicit confirmation.":"Configure Jira URL, project, email and API token in the server environment.";
    $("defect-jira").hidden=!response.configured||account?.role!=="admin";
    const list=$("jira-list");list.replaceChildren();
    for(const item of response.issues)list.append(qRow(item.key,item.runId,[button("Open issue",()=>window.open(item.url,"_blank","noopener"))]));
    if(!response.issues.length)qEmpty(list);
}
async function qualityPage(page){
    if(!account)return;
    try{
        if(page==="dashboard")await qualityOverview();
        else if(page==="reports")await qualityReports();
        else if(qualityKinds[page])await qualityHistory(page);
        else if(page==="generator"){qChoices($("generator-base"),catalog.filter(row=>row.website==="local"&&row.executionType==="ui"&&row.scenarioId!=="TC020"),row=>row.scenarioId+" · "+row.name,row=>row.scenarioId);await generatorList();}
        else if(page==="suites"){qChoices($("suite-target"),sites,row=>row.name,row=>row.id);refillSuiteCases();await suiteList();}
        else if(page==="database")databaseModule();
        else if(page==="knowledge")await knowledgeList();
        else if(page==="schedules")await scheduleList();
        else if(page==="defects")await defectModule();
    }catch(error){qStatus(page,error.message);}
}
function qSubmit(id,page,action){
    $(id).onsubmit=async event=>{event.preventDefault();const submit=event.submitter;if(submit)submit.disabled=true;try{await action();}catch(error){qStatus(page,error.message);}finally{if(submit)submit.disabled=false;}};
}
qSubmit("generator-form","generator",async()=>{qStatus("generator","Generating a validated draft with the local model…");await api(qualityUrl+"/drafts","POST",{baseId:$("generator-base").value,requirement:$("generator-requirement").value});await generatorList();qStatus("generator","Draft generated. Review the steps and approve to register.");});
$("suite-target").onchange=refillSuiteCases;
qSubmit("suites-form","suites",async()=>{const checked=name=>[...document.querySelectorAll('[name="'+name+'"]:checked')].map(node=>node.value);await api(qualityUrl+"/suites","POST",{name:$("suite-name").value,website:$("suite-target").value,scenarioIds:checked("suite-case"),browserEngines:checked("suite-engine").length?checked("suite-engine"):["chromium"],browserMode:$("suite-mode").disabled?"headless":$("suite-mode").value});await suiteList();qStatus("suites","Saved suite.");});
qSubmit("contracts-form","contracts",async()=>{const raw=$("contract-schema").value.trim();await startQuality("contracts",{kind:"contract",target:$("contract-target").value,expectedStatus:Number($("contract-status").value),...(raw?{schema:JSON.parse(raw)}:{})});});
qSubmit("performance-form","performance",()=>startQuality("performance",{kind:"performance",engine:$("performance-engine").value,requests:Number($("performance-requests").value),concurrency:Number($("performance-concurrency").value),maxP95:Number($("performance-threshold").value)}));
const visualInput=baseline=>({kind:"visual",target:$("visual-target").value,browser:$("visual-browser").value,threshold:Number($("visual-threshold").value),baseline});
qSubmit("visual-form","visual",()=>startQuality("visual",visualInput(false)));
$("visual-baseline").onclick=async()=>{if(window.confirm("Capture or replace the baseline for this target and browser?"))await startQuality("visual",visualInput(true));};
qSubmit("accessibility-form","accessibility",()=>startQuality("accessibility",{kind:"accessibility",target:$("accessibility-target").value,browser:$("accessibility-browser").value}));
qSubmit("knowledge-form","knowledge",async()=>{await api(qualityUrl+"/knowledge","POST",{title:$("knowledge-title").value,text:$("knowledge-text").value,category:$("knowledge-category").value});$("knowledge-form").reset();await knowledgeList();qStatus("knowledge","Knowledge entry saved.");});
qSubmit("retrieve-form","knowledge",async()=>{const rows=await api(qualityUrl+"/retrieve","POST",{query:$("knowledge-query").value});const container=$("retrieve-results");container.replaceChildren();for(const row of rows)container.append(qRow(row.title,row.category+" · "+row.source+" · "+row.text));if(!rows.length)qEmpty(container,"No matching context.");});
qSubmit("schedule-form","schedules",async()=>{await api(qualityUrl+"/schedules","POST",{name:$("schedule-name").value,suiteId:$("schedule-suite").value,everyMinutes:Number($("schedule-every").value)});await scheduleList();qStatus("schedules","Schedule enabled.");});
qSubmit("defects-form","defects",async()=>{defectDraft=await api(qualityUrl+"/defects/"+$("defect-run").value);$("defect-body").textContent=defectDraft.summary+"\n\n"+defectDraft.description;$("defect-preview").hidden=false;});
$("defect-copy").onclick=async()=>{try{await navigator.clipboard.writeText($("defect-body").textContent);qStatus("defects","Copied reviewed defect.");}catch(e){qStatus("defects",e.message);}};
$("defect-jira").onclick=async()=>{if(!defectDraft||!window.confirm("Create a Jira issue containing the displayed failure evidence?"))return;$("defect-jira").disabled=true;try{const issue=await api("/admin/quality/jira","POST",{runId:defectDraft.runId,confirmed:true});qStatus("defects","Jira issue "+issue.key+" created.");await defectModule();}catch(e){qStatus("defects",e.message);}finally{$("defect-jira").disabled=false;}};
for(const control of document.querySelectorAll("[data-quality-refresh]"))control.onclick=()=>qualityPage(control.dataset.qualityRefresh);
setInterval(async()=>{if(!account||qualityBusy)return;qualityBusy=true;try{if(qualityKinds[activePage])await qualityHistory(activePage);else if(activePage==="dashboard")await qualityOverview();else if(activePage==="reports")await qualityReports();else if(activePage==="database")databaseModule();}catch(e){qStatus(activePage,e.message);}finally{qualityBusy=false;}},3500);

for(const shortcut of document.querySelectorAll("[data-quality-prompt]"))shortcut.onclick=()=>{$("ai-prompt").value=shortcut.dataset.qualityPrompt;$("ai-prompt").dispatchEvent(new Event("input"));};

async function qualityReports(){
    const jobs=await api(qualityUrl+"/jobs");if(activePage!=="reports")return;
    const period=$("report-period").value;
    const cutoff=period==="all"?0:Date.now()-Number(period)*86400000;
    qualityReportRows=jobs.filter(job=>Date.parse(job.finishedAt||job.createdAt)>=cutoff);
    const completed=qualityReportRows.filter(job=>["passed","failed"].includes(job.status));
    const p95=completed.filter(job=>job.input.kind==="performance"&&Number.isFinite(job.result?.metrics?.p95Ms)).map(job=>job.result.metrics.p95Ms);
    const passed=completed.filter(job=>job.status==="passed").length;
    $("quality-report-metrics").replaceChildren(qualityMetric("Quality checks",qualityReportRows.length),qualityMetric("Passed",passed),qualityMetric("Failed",completed.length-passed),qualityMetric("Pass rate",completed.length?((passed/completed.length)*100).toFixed(1)+"%":"—"),qualityMetric("Mean observed P95 (ms)",p95.length?p95.reduce((a,b)=>a+b,0)/p95.length:"—"));
    const table=$("quality-report-rows");table.replaceChildren();
    for(const job of qualityReportRows.slice(0,50)){const row=element("tr");const module=job.input.kind==="contract"?"contracts":job.input.kind;row.append(element("td",job.input.kind+" · "+(job.input.target||job.input.engine)),statusCell(job.status),element("td",job.result?.summary||job.error||job.status),element("td",job.finishedAt?dateText(job.finishedAt):"—"),actionCell(button("Inspect",()=>{qualitySelected[module]=job.id;setPage(module);})));table.append(row);}
    if(!qualityReportRows.length)emptyRow(table,5,"No quality checks for this period.");
}
$("quality-export").onclick=()=>{
    const quote=value=>'"'+String(value??"").replaceAll('"','""')+'"';
    const rows=[["ID","Type","Target / engine","Status","Summary","Created","Finished","Metrics"],...qualityReportRows.map(job=>[job.id,job.input.kind,job.input.target||job.input.engine,job.status,job.result?.summary||job.error,job.createdAt,job.finishedAt,JSON.stringify(job.result?.metrics||{})])];
    const url=URL.createObjectURL(new Blob([rows.map(row=>row.map(quote).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));const link=element("a");link.href=url;link.download="metaflow-quality-report.csv";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$("report-period").addEventListener("change",()=>qualityReports().catch(error=>notify(error)));
