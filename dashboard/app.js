const $ = id => document.getElementById(id);
const pages = { dashboard: 'Dashboard', quick: 'Quick Test', assistant: 'AI Assistant', cases: 'Test Cases', results: 'Test Results', reports: 'Reports', admin: 'Administration' };
const statusColors = { passed: '#16855f', failed: '#c7444c', running: '#315cdb', queued: '#d39b3a' };
let account;
let selected;
let reportRunId;
let activePage = 'dashboard';
let sites = [];
let catalog = [];
let runs = [];
let refreshing = false;
let signup = false;
let selectedSkill;
let assistantBusy = false;
let assistantRequestId = 0;
let preferredAiMode = "headless";
let preferredManualMode = "headless";

function siteName(id) {
    return sites.find(site => site.id === (id || 'local'))?.name || ({local:'MetaFlow local demo',toolshop:'Toolshop','automation-exercise':'Automation Exercise',sqlserver:'MetaFlow SQL Server DB Testing'})[id || 'local'] || id;
}
function element(tag, text = '', cls) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
}
function button(text, work, cls = 'secondary') {
    const node = element('button', text, cls);
    node.type = 'button';
    node.onclick = work;
    return node;
}
function statusBadge(status) { return element('span', status || 'Not run', 'status ' + (status || '')); }
function statusCell(status) { const cell = element('td'); cell.append(statusBadge(status)); return cell; }
function actionCell(...buttons) { const cell = element('td'); cell.append(...buttons); return cell; }
function emptyRow(table, columns, message) {
    const row = element('tr');
    const cell = element('td', message, 'empty-cell');
    cell.colSpan = columns;
    row.append(cell);
    table.append(row);
}
function dateText(date) { return date ? new Date(date).toLocaleString() : '—'; }
function dateKey(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function dayLabel(key) { return new Date(key + 'T00:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'}); }
function runDay(run) { return dateKey(run.finishedAt || run.createdAt); }
function duration(run) {
    if (!run.finishedAt) return '—';
    const seconds = Math.max(0, Math.floor((Date.parse(run.finishedAt) - Date.parse(run.createdAt))/1000));
    return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds/60)}m ${seconds%60}s`;
}
function summarize(rows) {
    const counts = { total: rows.length, passed: 0, failed: 0, running: 0, queued: 0 };
    for (const run of rows) if (Object.hasOwn(counts, run.status) && run.status !== 'total') counts[run.status]++;
    const completed = counts.passed + counts.failed;
    return { ...counts, completed, rate: completed ? counts.passed / completed * 100 : null };
}
function rateText(rate) { return rate === null ? '—' : `${rate.toFixed(1)}%`; }
function filteredRuns(period, target) {
    const start = new Date();
    if (period !== 'all') start.setDate(start.getDate() - (Number(period) - 1));
    const first = dateKey(start);
    return runs.filter(run => (target === 'all' || (run.website || 'local') === target) && (period === 'all' || runDay(run) >= first));
}
function dailyGroups(rows, period, includeEmpty) {
    const groups = new Map();
    for (const run of rows) {
        const day = runDay(run);
        if (!groups.has(day)) groups.set(day, []);
        groups.get(day).push(run);
    }
    if (!includeEmpty) return [...groups.entries()].sort(([a],[b])=>b.localeCompare(a)).map(([day,items])=>({day,...summarize(items)}));
    const now = new Date(); now.setHours(0,0,0,0);
    const start = new Date(now);
    if (period === 'all') {
        const earliest = [...groups.keys()].sort()[0];
        if (earliest) start.setTime(new Date(earliest + 'T00:00:00').getTime());
        else start.setDate(start.getDate()-13);
    } else start.setDate(start.getDate()-(Number(period)-1));
    const days = [];
    for (let day = new Date(start); day <= now; day.setDate(day.getDate()+1)) {
        const key = dateKey(day);
        days.push({day:key,...summarize(groups.get(key) || [])});
    }
    return days;
}

async function api(path, method = 'GET', body) {
    const response = await fetch('/api' + path, {method,headers:{'Content-Type':'application/json'},...(body !== undefined ? {body:JSON.stringify(body)} : {})});
    if (!response.ok) {
        if (response.status === 401 && !path.startsWith('/auth/')) showLogin();
        const error = await response.json().catch(()=>({}));
        throw new Error(error.error || response.statusText);
    }
    return response.json();
}
function notify(error) {
    const message = error instanceof Error ? error.message : String(error);
    $('global-status').textContent = message;
    $('global-status').hidden = !message;
}
function setPage(page) {
    if (!pages[page] || (page === 'admin' && account?.role !== 'admin')) return;
    activePage = page;
    for (const key of Object.keys(pages)) $('page-' + key).hidden = key !== page;
    for (const link of $('navigation').querySelectorAll('[data-page]')) {
        const current = link.dataset.page === page;
        link.classList.toggle('active', current);
        if (current) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current');
    }
    $('breadcrumb').textContent = pages[page];
    notify('');
    renderCurrent();
    if (page === 'admin') loadUsers();
    if (typeof qualityPage === 'function') qualityPage(page);
    window.scrollTo({top:0,behavior:'auto'});
}
function renderCurrent() {
    if (activePage === 'dashboard') renderDashboard();
    if (activePage === 'quick') renderQuick();
    if (activePage === 'assistant') { renderSkills(); renderAssistantSummary(); }
    if (activePage === 'cases') renderCases();
    if (activePage === 'results') renderResults();
    if (activePage === 'reports') renderReports();
}
function fillTargets() {
    for (const id of ['website','ai-target','skill-target','dashboard-target','case-target','result-target','report-target']) {
        const select = $(id);
        const singleTarget = id === 'website' || id === 'ai-target';
        const previous = select.value || (singleTarget ? 'local' : 'all');
        select.replaceChildren();
        if (!singleTarget) select.append(new Option('All targets','all'));
        for (const site of sites) select.append(new Option(site.name,site.id));
        if ([...select.options].some(option=>option.value === previous)) select.value=previous;
    }
    loadScenarios();
    fillReportScenarios();
    updateAiBrowserMode();
}
function loadScenarios() {
    const website = $('website').value || 'local';
    const scenario = $('scenario');
    const previous = scenario.value;
    const sql = website === 'sqlserver';
    $('sql-info').hidden = !sql;
    const rows = catalog.filter(row=>row.website === website);
    scenario.replaceChildren(...rows.map(row=>new Option(row.scenarioId+' — '+row.name,row.scenarioId)));
    if (rows.some(row=>row.scenarioId===previous)) scenario.value=previous;
    updateManualBrowserMode();
}
function updateManualBrowserMode(){
    const scenario=catalog.find(row=>row.scenarioId===$('scenario').value);
    const disabled=$('website').value==='sqlserver'||scenario?.executionType==='api';
    $('browser-mode').disabled=disabled;
    $('browser-engine').disabled=disabled;
    $('browser-mode').value=disabled?'headless':preferredManualMode;
}
async function loadWorkspace() {
    const user = account;
    try {
        const [targets,cases,history] = await Promise.all([api('/websites'),api('/scenarios'),api('/runs')]);
        if (account !== user) return;
        sites=targets;catalog=cases;runs=history;
        fillTargets();
        setLastUpdated();
        renderCurrent();
    } catch(error) { if(account)notify(error); }
}
function setLastUpdated() { $('last-updated').textContent = 'Updated ' + new Date().toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}); }
async function refresh() {
    if (!account || refreshing) return;
    refreshing = true;
    const user = account;
    try {
        const history = await api('/runs');
        if (account !== user) return;
        const changed=JSON.stringify(runs)!==JSON.stringify(history);
        runs=history;
        setLastUpdated();
        if(changed)renderCurrent();
    } catch(error) { if(account)notify(error); }
    finally { refreshing=false; }
}

function drawTrend(days) {
    const canvas = $('trend-chart');
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = window.devicePixelRatio || 1;
    canvas.width=width*scale;canvas.height=height*scale;
    const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
    const pad={left:42,right:14,top:15,bottom:34};
    const chartWidth=width-pad.left-pad.right, chartHeight=height-pad.top-pad.bottom;
    const x=index=>pad.left + (days.length===1?chartWidth/2:index*chartWidth/Math.max(1,days.length-1));
    const y=value=>pad.top + chartHeight*(1-value/100);
    ctx.font='11px Segoe UI, Arial';ctx.textBaseline='middle';
    for(const value of [0,25,50,75,100]) {
        ctx.beginPath();ctx.moveTo(pad.left,y(value));ctx.lineTo(width-pad.right,y(value));ctx.strokeStyle='#e5eaf3';ctx.lineWidth=1;ctx.stroke();
        ctx.fillStyle='#8490a5';ctx.textAlign='right';ctx.fillText(value+'%',pad.left-9,y(value));
    }
    const ticks=Math.max(1,Math.ceil((days.length-1)/Math.max(1,Math.floor(chartWidth/65))));
    days.forEach((day,index)=>{
        if(index%ticks===0 || index===days.length-1){
            if(index!==0 && index!==days.length-1 && x(days.length-1)-x(index)<65)return;
            ctx.fillStyle='#8490a5';ctx.textAlign=index===0?'left':index===days.length-1?'right':'center';ctx.fillText(dayLabel(day.day),x(index),height-13);
        }
    });
    let previous=null;
    for(const [index,day] of days.entries()) {
        if(day.rate===null){previous=null;continue;}
        const point={x:x(index),y:y(day.rate)};
        if(previous){ctx.beginPath();ctx.moveTo(previous.x,previous.y);ctx.lineTo(point.x,point.y);ctx.strokeStyle='#315cdb';ctx.lineWidth=2.5;ctx.stroke();}
        ctx.beginPath();ctx.arc(point.x,point.y,4,0,Math.PI*2);ctx.fillStyle='#315cdb';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke();
        previous=point;
    }
    const completed=days.filter(day=>day.completed>0);
    $('trend-empty').hidden=completed.length>0;
    canvas.setAttribute('aria-label',completed.length?`Daily pass rate: ${completed.map(day=>`${dayLabel(day.day)} ${rateText(day.rate)} (${day.completed} completed runs)`).join('; ')}`:'No completed runs in this period');
    canvas.title=completed.map(day=>`${dayLabel(day.day)}: ${rateText(day.rate)} (${day.passed} passed, ${day.failed} failed)`).join('\n');
    $('trend-caption').textContent=completed.length?`${completed.length} day${completed.length===1?'':'s'} with completed runs. Pass rate = passed ÷ completed runs.`:'Pass rate = passed ÷ completed runs.';
}
function renderDashboard() {
    const period=$('dashboard-period').value, target=$('dashboard-target').value;
    const rows=filteredRuns(period,target);
    const summary=summarize(rows);
    $('total').textContent=summary.total;$('passed').textContent=summary.passed;$('failed').textContent=summary.failed;
    $('pass-rate').textContent=rateText(summary.rate);
    $('pass-rate-note').textContent=`${summary.completed} completed run${summary.completed===1?'':'s'}`;
    $('total-note').textContent=`${summary.running+summary.queued} in progress`;
    $('failed-note').textContent=summary.completed?`${(summary.failed/summary.completed*100).toFixed(1)}% of completed runs`:'Failed runs';
    $('donut-total').textContent=summary.total;
    const legend=$('status-legend');legend.replaceChildren();let offset=0;const stops=[];
    for(const status of ['passed','failed','running','queued']) {
        const value=summary[status];
        const item=element('div','','status-item');const dot=element('span','','legend-dot');dot.style.background=statusColors[status];
        item.append(dot,element('span',status[0].toUpperCase()+status.slice(1)),element('strong',String(value)));legend.append(item);
        if(value){const next=offset+value/summary.total*100;stops.push(`${statusColors[status]} ${offset}% ${next}%`);offset=next;}
    }
    $('status-donut').style.background=stops.length?`conic-gradient(${stops.join(',')})`:'#e6ebf3';
    $('status-donut').setAttribute('aria-label',`${summary.total} runs: ${summary.passed} passed, ${summary.failed} failed, ${summary.running} running, ${summary.queued} queued`);
    const targets=$('target-chart');targets.replaceChildren();
    for(const site of sites.filter(site=>target==='all'||site.id===target)) {
        const data=summarize(rows.filter(run=>(run.website||'local')===site.id));
        const row=element('div','','target-row'),label=element('div','','target-label'),track=element('div','','target-track');
        label.append(element('span',site.name),element('strong',data.completed?`${rateText(data.rate)} · ${data.completed} runs`:'No completed runs'));
        if(data.completed)for(const status of ['passed','failed']) { const bar=element('span');bar.style.width=(data[status]/data.completed*100)+'%';bar.style.background=statusColors[status];track.append(bar); }
        track.setAttribute('aria-label',`${site.name}: ${data.passed} passed and ${data.failed} failed`);track.title=track.getAttribute('aria-label');
        row.append(label,track);targets.append(row);
    }
    const recent=$('recent-runs');recent.replaceChildren();
    for(const run of rows.slice(0,5)){
        const row=element('tr'),cell=element('td');cell.append(element('div',run.id.slice(0,8),'table-main'),element('span',siteName(run.website),'table-sub'));
        row.append(cell,statusCell(run.status),element('td',new Date(run.createdAt).toLocaleDateString()),actionCell(button('View',()=>openRun(run.id),'text-button')));recent.append(row);
    }
    if(!rows.length)emptyRow(recent,4,'No runs in the selected period.');
    drawTrend(dailyGroups(rows,period,true));
}

function scenarioType(id){const type=catalog.find(row=>row.scenarioId===id)?.executionType;return type==='sql'?'API + SQL':type==='api'?'API':'UI';}
function renderCases(){
    const query=$('case-search').value.trim().toLowerCase(), target=$('case-target').value;
    const rows=catalog.filter(item=>(target==='all'||item.website===target)&&`${item.scenarioId} ${item.name} ${siteName(item.website)}`.toLowerCase().includes(query));
    const table=$('case-table');
    table.replaceChildren();
    $('case-count').textContent=rows.length;
    const latestReports=new Map();
    for(const run of runs) {
        for(const report of run.reports || []) {
            if(!latestReports.has(report.scenarioId)) latestReports.set(report.scenarioId, report);
        }
    }
    for(const item of rows){
        const row=element('tr');
        const previous=latestReports.get(item.scenarioId);
        row.append(element('td',item.scenarioId,'table-main'),element('td',item.name),element('td',siteName(item.website)),element('td',scenarioType(item.scenarioId)),statusCell(previous?.status),actionCell(button('Configure',()=>{setPage('quick');$('website').value=item.website;loadScenarios();$('scenario').value=item.scenarioId;})));
        table.append(row);
    }
    if(!rows.length)emptyRow(table,6,'No scenarios match these filters.');
}
function openRun(id){selected=id;setPage('results');$('details').scrollIntoView({behavior:'smooth',block:'start'});}
function renderQuick(){
    const summary=$('quick-run-summary'),run=runs.find(row=>row.id===selected);
    summary.hidden=!run;summary.replaceChildren();
    if(run){const info=element('div');info.append(element('strong',`Run ${run.id.slice(0,8)} · `),statusBadge(run.status),element('span',` · ${run.scenarios.join(', ')}`));summary.append(info,button('View test result',()=>openRun(run.id)));}
}
function renderResults(){
    const query=$('result-search').value.trim().toLowerCase(),target=$('result-target').value,status=$('result-status').value;
    const rows=runs.filter(run=>(target==='all'||(run.website||'local')===target)&&(status==='all'||run.status===status)&&`${run.id} ${siteName(run.website)} ${run.scenarios.join(' ')}`.toLowerCase().includes(query));
    const table=$('history');table.replaceChildren();$('result-count').textContent=rows.length;
    for(const run of rows){
        const row=element('tr'),cell=element('td');cell.append(element('div',run.id.slice(0,8),'table-main'),element('span',run.scenarios.join(', '),'table-sub'));
        const actions=actionCell(button('View',()=>openRun(run.id),'text-button'));
        if(['passed','failed'].includes(run.status))actions.append(button('Rerun',()=>rerun(run.id)));
        row.append(cell,element('td',siteName(run.website)),statusCell(run.status),element('td',dateText(run.createdAt)),actions);table.append(row);
    }
    if(!rows.length)emptyRow(table,5,'No runs match these filters.');
    renderDetails();
}
async function artifact(run,file){
    const response=await fetch('/api/runs/'+run.id+'/artifacts/'+encodeURIComponent(file));
    if(!response.ok)throw Error('Artifact unavailable');
    download(await response.blob(),file);
}
function download(blob,name){const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function downloadRun(run){download(new Blob([JSON.stringify(run,null,2)],{type:'application/json'}),`metaflow-run-${run.id}.json`);}
function renderDetails(){
    const details=$('details'),run=runs.find(row=>row.id===selected);
    details.replaceChildren();
    if(!run){details.append(element('h2','Run details'),element('p','Select a run to view step results, evidence and rerun comparison.'));return;}
    const top=element('div','','detail-top'),info=element('div');info.append(element('h2','Run '+run.id.slice(0,8)),element('p',`${siteName(run.website)} · ${run.scenarios.join(', ')} · ${run.website==='sqlserver'?'API + SQL verification':(run.browserEngine||'chromium')+' / '+(run.browserMode||'headless')}`));top.append(info,statusBadge(run.status));details.append(top);
    if(run.previousId){const previous=runs.find(row=>row.id===run.previousId);details.append(element('p',`Previous run ${run.previousId.slice(0,8)}${previous?' · '+previous.status:''} · Current: ${run.reports.filter(report=>report.status==='failed').length} failed scenarios`));}
    if(run.error)details.append(element('p',run.error,'error'));
    const actions=element('div','','detail-actions');actions.append(button('Download JSON',()=>downloadRun(run)));
    if(run.trace)actions.append(button('Download trace',()=>artifact(run,run.trace).catch(notify)));
    if(['passed','failed'].includes(run.status))actions.append(button('Rerun',()=>rerun(run.id)),button('Analyze with AI',()=>openAssistantAnalysis(run),'primary'));
    details.append(actions);
    if(!run.reports.length)details.append(element('p','Scenario evidence will appear when execution completes.'));
    for(const report of run.reports){
        const section=element('div','','scenario-report'),heading=element('h3');heading.append(element('span',report.scenarioId),statusBadge(report.status));section.append(heading);
        if(report.database)section.append(element('p','SQL Server database (SSMS): '+report.database,'database-name'));
        if(report.error)section.append(element('p',report.error,'error'));
        for(const step of report.steps){
            const row=element('div','','step'),description=element('div','','step-info'),result=element('div');
            description.append(element('strong',`${step.action} · ${step.field}`));if(step.message)description.append(element('p',step.message));for(const candidate of step.locatorSuggestions||[])description.append(element('p','Verified locator suggestion: '+candidate.type+' = '+candidate.value+'. '+candidate.evidence,'locator-hint'));
            result.append(statusBadge(step.status),element('p',step.durationMs+' ms','step-duration'));row.append(element('span',String(step.index),'step-num'),description,result);section.append(row);
        }
        const reportActions=element('div','','detail-actions');
        if(report.trace&&report.trace!==run.trace)reportActions.append(button('Download scenario trace',()=>artifact(run,report.trace).catch(notify)));
        if(report.screenshot)reportActions.append(button('Failure screenshot',()=>artifact(run,report.screenshot.split(/[\\/]/).pop()).catch(notify)));
        if(reportActions.children.length)section.append(reportActions);details.append(section);
    }
}

function fillReportScenarios(){
    const select=$('report-scenario'),previous=select.value,target=$('report-target').value||'all';
    select.replaceChildren(new Option('All scenarios','all'));
    for(const item of catalog.filter(row=>target==='all'||row.website===target))select.append(new Option(item.scenarioId+' · '+item.name,item.scenarioId));
    if([...select.options].some(option=>option.value===previous))select.value=previous;
}
function reportRows(){
    const status=$('report-status').value,scenario=$('report-scenario').value;
    return filteredRuns($('report-period').value,$('report-target').value).filter(run=>(status==='all'||run.status===status)&&(scenario==='all'||run.scenarios.includes(scenario)));
}
function reportThreshold(){return Number($('report-threshold').value);}
function reportScenario(){return $('report-scenario').value||'all';}
function timing(value){return ReportAnalytics.timing(value);}
function metricCard(label,value,note){
    const card=element('article','','metric-card');card.append(element('div',label,'metric-title'),element('strong',String(value)),element('small',note));return card;
}
function reportRunCell(run,scenario){const cell=element('td');cell.append(element('div',run.id.slice(0,8),'table-main'),element('span',scenario||siteName(run.website),'table-sub'));return cell;}
function evidenceCell(message){
    const cell=element('td');
    if(message.length>220){const details=element('details');details.append(element('summary',message.slice(0,150)+'…'),element('pre',message,'diagnostic-evidence'));cell.append(details);}
    else cell.append(element('div',message,'diagnostic-evidence'));
    return cell;
}
function baselineText(row){return row.baseline.count>=3?`${timing(row.baseline.median)} (${row.baseline.count})`:'Insufficient history';}
function observationText(row,threshold){return [row.duration>=threshold?'Above threshold':'',row.regression?`${(row.duration/row.baseline.median).toFixed(1)}× baseline`:''].filter(Boolean).join(' · ')||'Within threshold';}
function slowNextCheck(row){
    if(row.step.action==='SQL')return 'Inspect SQL query timing, execution plan and connection startup in SSMS. Separate PowerShell bridge overhead from database work.';
    if(row.step.requests?.length)return 'Compare the recorded HTTP durations with the full step time. Check the endpoint and network, then validate server logs.';
    if(row.run.browserMode==='headed')return 'Compare with the same headed-mode baseline. Inspect action waits and the trace; visible-mode delays are included.';
    return 'Inspect the Playwright trace for locator waits, navigation, async UI state or retries. Compare the same scenario and mode.';
}
function renderTransportTiming(analytics){
    const table=$('report-transport-timing');table.replaceChildren();
    const measurements=[...analytics.requests.map(row=>({...row,type:'HTTP request'})),...analytics.navigation.map(row=>({...row,type:'Navigation'}))].sort((a,b)=>b.durationMs-a.durationMs).slice(0,12);
    for(const item of measurements){
        const row=element('tr'),http=item.type==='HTTP request';
        const response=http?`HTTP ${item.status??'no response'} · expected ${item.expectedStatus??'—'}`:[item.httpStatus!==undefined?`HTTP ${item.httpStatus}`:'HTTP unavailable',ReportAnalytics.valid(item.responseStartMs)?`Response start ${timing(item.responseStartMs)}`:'',ReportAnalytics.valid(item.domContentLoadedMs)?`DOM ready ${timing(item.domContentLoadedMs)}`:''].filter(Boolean).join(' · ');
        row.append(reportRunCell(item.run,item.report.scenarioId),element('td',http?item.method+' '+item.path:'Initial page navigation'),element('td',timing(item.durationMs),'table-main'),element('td',response),element('td',http?'Check endpoint response and server/network logs.':'Compare response start and DOM readiness; inspect the navigation trace.','diagnostic-next'),actionCell(button('Diagnose',()=>openReportRun(item.run.id),'text-button')));table.append(row);
    }
    if(!measurements.length)emptyRow(table,6,'No HTTP request or navigation timing has been recorded in this selection.');
}
function openReportRun(id){reportRunId=id;renderReportDetail();$('report-detail').scrollIntoView({behavior:'smooth',block:'start'});}
function drawReportTiming(days){
    const canvas=$('report-timing-chart'),width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const scale=window.devicePixelRatio||1;canvas.width=width*scale;canvas.height=height*scale;
    const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
    const maximum=Math.max(1000,...days.map(day=>day.p95Scenario||0),...days.map(day=>day.avgScenario||0));
    const topValue=Math.ceil(maximum/1000)*1000;
    const left=58,right=15,top=14,bottom=34,plotWidth=width-left-right,plotHeight=height-top-bottom;
    const x=index=>left+(days.length===1?plotWidth/2:index*plotWidth/Math.max(1,days.length-1));
    const y=value=>top+plotHeight*(1-value/topValue);
    ctx.font='11px Segoe UI, Arial';ctx.textBaseline='middle';
    for(let i=0;i<=4;i++){const value=topValue*i/4;ctx.beginPath();ctx.moveTo(left,y(value));ctx.lineTo(width-right,y(value));ctx.strokeStyle='#e5eaf3';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#8490a5';ctx.textAlign='right';ctx.fillText((value/1000).toFixed(value%1000?1:0)+' s',left-8,y(value));}
    const interval=Math.max(1,Math.ceil((days.length-1)/Math.max(1,Math.floor(plotWidth/70))));
    days.forEach((day,index)=>{if(index%interval!==0&&index!==days.length-1)return;if(index!==0&&index!==days.length-1&&x(days.length-1)-x(index)<65)return;ctx.textAlign=index===0?'left':index===days.length-1?'right':'center';ctx.fillStyle='#8490a5';ctx.fillText(dayLabel(day.day),x(index),height-13);});
    for(const [key,color] of [['avgScenario','#315cdb'],['p95Scenario','#d39b3a']]){
        let previous=null;
        days.forEach((day,index)=>{if(!ReportAnalytics.valid(day[key])){previous=null;return;}const point={x:x(index),y:y(day[key])};if(previous){ctx.beginPath();ctx.moveTo(previous.x,previous.y);ctx.lineTo(point.x,point.y);ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke();}ctx.beginPath();ctx.arc(point.x,point.y,3.5,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();previous=point;});
    }
    const measured=days.filter(day=>ReportAnalytics.valid(day.avgScenario));
    $('report-timing-empty').hidden=measured.length>0;
    canvas.setAttribute('aria-label',measured.length?measured.map(day=>`${day.day}: average ${timing(day.avgScenario)}, P95 ${timing(day.p95Scenario)}`).join('; '):'No recorded scenario duration');
    canvas.title=measured.map(day=>`${day.day}: average ${timing(day.avgScenario)}, P95 ${timing(day.p95Scenario)}`).join('\n');
}
function renderFailureBreakdown(failures){
    const counts=new Map();for(const failure of failures)counts.set(failure.category,(counts.get(failure.category)||0)+1);
    const breakdown=$('failure-breakdown');breakdown.replaceChildren();$('failure-total').textContent=failures.length;
    for(const [category,count] of [...counts.entries()].sort((a,b)=>b[1]-a[1])){
        const row=element('div','','target-row'),label=element('div','','target-label'),track=element('div','','target-track'),bar=element('span');
        label.append(element('span',category),element('strong',`${count} · ${(count/failures.length*100).toFixed(0)}%`));bar.style.width=count/failures.length*100+'%';bar.style.background='#c7444c';track.append(bar);row.append(label,track);breakdown.append(row);
    }
    if(!failures.length)breakdown.append(element('p','No failed checks in this selection.','empty-cell'));
}
function renderReports(){
    const rows=reportRows(),summary=summarize(rows),period=$('report-period').selectedOptions[0]?.textContent||'All time';
    const threshold=reportThreshold(),scenario=reportScenario(),baselines=ReportAnalytics.buildBaselines(runs);
    const analytics=ReportAnalytics.collect(rows,runs,threshold,scenario,baselines);
    $('report-date-label').textContent=`${period} · ${$('report-target').selectedOptions[0]?.textContent || 'All targets'} · ${$('report-status').selectedOptions[0]?.textContent || 'All statuses'} · ${scenario==='all'?'All scenarios':scenario} · Slow threshold ${timing(threshold)}`;
    $('report-metrics').replaceChildren(
        metricCard('Total runs',summary.total,`${summary.completed} completed · ${summary.running+summary.queued} in progress`),
        metricCard('Run pass rate',rateText(summary.rate),`${summary.passed} passed · ${summary.failed} failed`),
        metricCard('Failed checks',analytics.failures.length,'Recorded step or execution failures'),
        metricCard('Average scenario time',timing(analytics.avgScenario),`P95: ${timing(analytics.p95Scenario)}`),
        metricCard('Slow step observations',analytics.slowSteps.length,`Threshold ${timing(threshold)} · P95 step ${timing(analytics.p95Step)}`),
        metricCard('Average HTTP request',timing(analytics.avgRequest),`${analytics.requests.length} recorded requests · P95 ${timing(analytics.p95Request)}`)
    );
    renderFailureBreakdown(analytics.failures);
    const targets=$('report-target-health');targets.replaceChildren();
    for(const site of sites.filter(site=>$('report-target').value==='all'||site.id===$('report-target').value)){
        const data=ReportAnalytics.collect(rows.filter(run=>(run.website||'local')===site.id),runs,threshold,scenario,baselines);
        const completed=data.scenarios.length,passed=data.scenarios.filter(entry=>entry.report.status==='passed').length;
        const row=element('tr');for(const value of [site.name,completed,rateText(completed?passed/completed*100:null),timing(data.avgScenario),timing(data.p95Scenario),data.slowSteps.length,data.failures.length])row.append(element('td',String(value)));targets.append(row);
    }
    if(!targets.children.length)emptyRow(targets,7,'No targets available.');
    const failures=$('report-failures');failures.replaceChildren();$('report-failure-count').textContent=analytics.failures.length;
    for(const failure of analytics.failures){const row=element('tr');row.append(reportRunCell(failure.run,failure.report?.scenarioId),element('td',failure.category),element('td',failure.step?failure.step.action+' · '+failure.step.field:'Scenario / run setup'),evidenceCell(failure.message),element('td',failure.next,'diagnostic-next'),actionCell(button('Diagnose',()=>openReportRun(failure.run.id),'text-button')));failures.append(row);}
    if(!analytics.failures.length)emptyRow(failures,6,'No failure evidence for the selected period and filters.');
    const slow=$('report-slow-steps');slow.replaceChildren();$('slow-count').textContent=analytics.slowSteps.length;
    const ranking=[...analytics.slowSteps].sort((a,b)=>b.duration-a.duration);
    for(const step of ranking){const row=element('tr'),observation=element('td');observation.append(element('span',observationText(step,threshold),'observation-tag'));row.append(reportRunCell(step.run,step.report.scenarioId),element('td',step.step.action+' · '+step.step.field),element('td',timing(step.duration),'table-main'),element('td',baselineText(step)),observation,element('td',slowNextCheck(step),'diagnostic-next'),actionCell(button('Diagnose',()=>openReportRun(step.run.id),'text-button')));slow.append(row);}
    if(!ranking.length)emptyRow(slow,7,'No measured steps exceed the threshold or comparable historical baseline.');
    renderTransportTiming(analytics);
    const daily=$('daily-report');daily.replaceChildren();
    const days=dailyGroups(rows,$('report-period').value,false).map(day=>{const data=ReportAnalytics.collect(rows.filter(run=>runDay(run)===day.day),runs,threshold,scenario,baselines);return {...day,avgScenario:data.avgScenario,p95Scenario:data.p95Scenario};});
    for(const day of days){const row=element('tr');for(const value of [day.day,day.total,day.passed,day.failed,day.running+day.queued,rateText(day.rate),timing(day.avgScenario),timing(day.p95Scenario)])row.append(element('td',String(value)));daily.append(row);}
    if(!rows.length)emptyRow(daily,8,'No execution data for this period.');
    const dayMap=new Map(days.map(day=>[day.day,day]));
    drawReportTiming(dailyGroups(rows,$('report-period').value,true).map(day=>dayMap.get(day.day)||{...day,avgScenario:null,p95Scenario:null}));
    const table=$('reports-table');table.replaceChildren();
    for(const run of rows){const data=ReportAnalytics.collect([run],runs,threshold,scenario,baselines),row=element('tr');row.append(reportRunCell(run,run.scenarios.join(', ')),element('td',siteName(run.website)),statusCell(run.status),element('td',timing(ReportAnalytics.elapsed(run.createdAt,run.startedAt))),element('td',duration(run)),element('td',String(data.failures.length)),element('td',String(data.slowSteps.length)),actionCell(button('Diagnose',()=>openReportRun(run.id),'text-button'),button('JSON',()=>downloadRun(run))));table.append(row);}
    if(!rows.length)emptyRow(table,8,'No runs available to report.');
    renderReportDetail();
}
function renderReportDetail(){
    const panel=$('report-detail'),run=reportRows().find(row=>row.id===reportRunId);panel.hidden=!run;panel.replaceChildren();if(!run)return;
    const threshold=reportThreshold(),analytics=ReportAnalytics.collect([run],runs,threshold);
    const header=element('div','','detail-top'),title=element('div');title.append(element('h2','Run diagnosis · '+run.id.slice(0,8)),element('p',`${siteName(run.website)} · ${run.scenarios.join(', ')} · ${run.website==='sqlserver'?'API + SQL':(run.browserEngine||'chromium')+' / '+(run.browserMode||'headless')}`));header.append(title,statusBadge(run.status));panel.append(header);
    const actions=element('div','','detail-actions');actions.append(button('Open test results',()=>openRun(run.id)),button('Download JSON',()=>downloadRun(run)));
    if(['passed','failed'].includes(run.status))actions.append(button('Analyze with AI',()=>openAssistantAnalysis(run,'Analyze this run for developers. Identify failures, measured slow steps, HTTP or navigation timings, SQL evidence and next checks. Distinguish observations from possible causes.'),'primary'));
    if(run.trace)actions.append(button('Download trace',()=>artifact(run,run.trace).catch(notify)));panel.append(actions);
    const metrics=element('div','','report-grid diagnostic-metrics');metrics.append(metricCard('Queue wait',timing(ReportAnalytics.elapsed(run.createdAt,run.startedAt)),'Time before execution began'),metricCard('Execution elapsed',timing(ReportAnalytics.elapsed(run.startedAt,run.finishedAt)),'Measured server run time'),metricCard('P95 measured step',timing(analytics.p95Step),`${analytics.steps.length} measured steps`));panel.append(metrics);
    if(run.error)panel.append(element('p',run.error,'error'));
    for(const report of run.reports){
        const section=element('div','','scenario-report'),heading=element('h3');heading.append(element('span',report.scenarioId+' · '+timing(report.durationMs)),statusBadge(report.status));section.append(heading);
        if(report.database)section.append(element('p','SQL Server database (SSMS): '+report.database,'database-name'));
        if(report.navigation){const nav=report.navigation;section.append(element('p',[`Navigation: ${timing(nav.durationMs)}`,nav.httpStatus!==undefined?`HTTP ${nav.httpStatus}`:'',ReportAnalytics.valid(nav.responseStartMs)?`Response start ${timing(nav.responseStartMs)}`:'',ReportAnalytics.valid(nav.domContentLoadedMs)?`DOM ready ${timing(nav.domContentLoadedMs)}`:'',ReportAnalytics.valid(nav.loadMs)?`Load event ${timing(nav.loadMs)}`:''].filter(Boolean).join(' · '),'info'));}
        if(report.error)section.append(element('p',report.error,'error'));
        for(const failure of analytics.failures.filter(item=>item.report===report&&!item.step)){section.append(element('p',failure.category+': '+failure.next,'info'));}
        for(const step of report.steps){
            const row=element('div','','step'),description=element('div','','step-info'),result=element('div');
            description.append(element('strong',step.action+' · '+step.field));if(step.message)description.append(element('p',step.message));for(const candidate of step.locatorSuggestions||[])description.append(element('p','Verified locator suggestion: '+candidate.type+' = '+candidate.value+'. '+candidate.evidence,'locator-hint'));
            const failed=analytics.failures.find(item=>item.report===report&&item.step===step);if(failed)description.append(element('p',failed.category+' — '+failed.next,'error'));
            const speed=analytics.steps.find(item=>item.report===report&&item.step===step);if(speed?.slow)description.append(element('span',observationText(speed,threshold)+' · Median '+baselineText(speed),'observation-tag'));
            for(const request of step.requests||[])description.append(element('p',`${request.method} ${request.path} · HTTP ${request.status??'no response'} (expected ${request.expectedStatus??'—'}) · ${timing(request.durationMs)}`,'request-line'));
            result.append(statusBadge(step.status),element('p',timing(step.durationMs),'step-duration'));row.append(element('span',String(step.index),'step-num'),description,result);section.append(row);
        }
        const artifacts=element('div','','detail-actions');if(report.trace&&report.trace!==run.trace)artifacts.append(button('Download scenario trace',()=>artifact(run,report.trace).catch(notify)));if(report.screenshot)artifacts.append(button('Failure screenshot',()=>artifact(run,report.screenshot.split(/[\\/]/).pop()).catch(notify)));if(artifacts.children.length)section.append(artifacts);panel.append(section);
    }
    if(!run.reports.length)panel.append(element('p','No scenario report recorded for this run. Inspect the run error or wait for execution to finish.'));
    panel.append(element('p','Historical records show the timings they collected. New executions also record browser navigation, individual HTTP requests and queue time. Automation timing can include wait conditions, local bridge overhead and headed-mode delay.','hint'));
}
function csvCell(value){const text=String(value??'');return '"'+(/^[=+\-@\t\r]/.test(text)?"'"+text:text).replace(/"/g,'""')+'"';}
function csvDownload(records,name){download(new Blob(['\uFEFF'+records.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),name+'-'+dateKey(new Date())+'.csv');}
function exportCsv(){
    const records=[['Run ID','Target','Scenarios','Status','Created','Started','Finished','Elapsed ms','Queue wait ms','Avg scenario ms','P95 scenario ms','Passed scenarios','Failed scenarios','Failed checks','Slow steps','P95 HTTP ms','SQL Server databases']];
    const baselines=ReportAnalytics.buildBaselines(runs);
    for(const run of reportRows()){const data=ReportAnalytics.collect([run],runs,reportThreshold(),reportScenario(),baselines);records.push([run.id,siteName(run.website),run.scenarios.join('; '),run.status,run.createdAt,run.startedAt,run.finishedAt,ReportAnalytics.elapsed(run.createdAt,run.finishedAt),ReportAnalytics.elapsed(run.createdAt,run.startedAt),data.avgScenario,data.p95Scenario,data.scenarios.filter(row=>row.report.status==='passed').length,data.scenarios.filter(row=>row.report.status==='failed').length,data.failures.length,data.slowSteps.length,data.p95Request,run.reports.map(report=>report.database).filter(Boolean).join('; ')]);}
    csvDownload(records,'metaflow-execution-report');
}
function exportStepCsv(){
    const records=[['Run ID','Target','Scenario','Scenario status','Browser mode','Step','Action','Field','Status','Duration ms','Historical median ms','Historical sample count','Speed observation','Failure category','Actual message','Developer next check','HTTP requests','SQL database']];
    const rows=reportRows(),data=ReportAnalytics.collect(rows,runs,reportThreshold(),reportScenario());
    for(const run of rows)for(const report of run.reports.filter(row=>reportScenario()==='all'||row.scenarioId===reportScenario()))for(const step of report.steps){const speed=data.steps.find(item=>item.run===run&&item.report===report&&item.step===step),failure=data.failures.find(item=>item.run===run&&item.report===report&&item.step===step);records.push([run.id,siteName(run.website),report.scenarioId,report.status,run.browserMode,step.index,step.action,step.field,step.status,step.durationMs,speed?.baseline.count>=3?speed.baseline.median:'',speed?.baseline.count,speed?observationText(speed,reportThreshold()):'',failure?.category,step.message,failure?.next,(step.requests||[]).map(request=>`${request.method} ${request.path} HTTP ${request.status??'no response'} expected ${request.expectedStatus??'—'} ${request.durationMs}ms`).join('; '),report.database]);}
    for(const entry of data.navigation){
        const {run,report}=entry;
        records.push([run.id,siteName(run.website),report.scenarioId,report.status,run.browserMode,'','navigate','Initial page','recorded',entry.durationMs,'','','','','Browser navigation timing','','HTTP '+(entry.httpStatus??'unavailable')+'; response start '+timing(entry.responseStartMs)+'; DOM ready '+timing(entry.domContentLoadedMs)+'; load '+timing(entry.loadMs),report.database]);
    }
    for(const failure of data.failures.filter(item=>!item.step))records.push([failure.run.id,siteName(failure.run.website),failure.report?.scenarioId,failure.report?.status||failure.run.status,failure.run.browserMode,'','setup / navigation','','failed','','','','',failure.category,failure.message,failure.next,'',failure.report?.database]);
    csvDownload(records,'metaflow-step-evidence');
}
async function rerun(id){try{const next=await api('/runs/'+id+'/rerun','POST');selected=next.id;await refresh();setPage('results');}catch(error){notify(error);}}
async function submit(mode){
    try{const result=await api('/runs','POST',{mode,scenarioId:$('scenario').value,browserMode:$('browser-mode').value,browserEngine:$('browser-engine').value,website:$('website').value});selected=result.id;$('notice').textContent='Run queued. Track the status below or open Test Results.';await refresh();}catch(error){$('notice').textContent=error.message;}
}
function availableSkills(){
    const individual=catalog.map(row=>({
        id:row.scenarioId, website:row.website, category:row.executionType, browser:row.executionType==='ui',
        title:row.name, prompt:`Run ${siteName(row.website)} scenario ${row.scenarioId}: ${row.name}`, mode:'quick', scenarioId:row.scenarioId
    }));
    const regression=sites.map(site=>({
        id:'full-'+site.id, website:site.id, category:'regression', browser:catalog.some(row=>row.website===site.id&&row.executionType==='ui'),
        title:site.name+' full regression', prompt:site.id==='sqlserver'?'Run all SQL Server tests':`Run the full regression for ${site.name}`, mode:'full'
    }));
    return [...individual,...regression];
}
const skillLabels={ui:'Browser / UI',api:'API',sql:'API + SQL',regression:'Regression'};
function renderSkills(){
    const target=$('skill-target').value||'all',category=$('skill-type').value,query=$('skill-search').value.toLowerCase().trim();
    const skills=availableSkills().filter(skill=>(target==='all'||skill.website===target)&&(category==='all'||skill.category===category)&&`${skill.id} ${skill.title} ${siteName(skill.website)} ${skillLabels[skill.category]}`.toLowerCase().includes(query));
    $('skill-count').textContent=String(skills.length);
    const list=$('skill-list');list.replaceChildren();
    for(const skill of skills){
        const card=element('article','','skill-card'+(selectedSkill?.id===skill.id?' selected':''));
        card.dataset.skill=skill.id;
        const heading=element('div','','skill-heading');
        heading.append(element('span',skill.mode==='full'?'FULL REGRESSION':skill.id,'skill-id'),element('span',skillLabels[skill.category],'skill-tag '+skill.category));
        const actions=element('div','','skill-actions');
        const use=button('Use prompt',()=>chooseSkill(skill));
        const run=button('Run',()=>{chooseSkill(skill);askAssistant(false,true);},'primary');
        run.setAttribute('aria-label','Run '+skill.id+' skill');
        use.disabled=run.disabled=assistantBusy;
        actions.append(use,run);
        card.append(heading,element('h3',skill.title),element('p',siteName(skill.website)),actions);
        list.append(card);
    }
    if(!skills.length)list.append(element('p','No skills match these filters.','empty-cell'));
    const selection=$('selected-skill');
    selection.hidden=!selectedSkill;selection.replaceChildren();
    if(selectedSkill)selection.append(element('strong',selectedSkill.title),element('span','Selected skill · '+skillLabels[selectedSkill.category]));
    $('ai-run-skill').disabled=!selectedSkill||assistantBusy;
}
function chooseSkill(skill){
    selectedSkill=skill;
    $('ai-target').value=skill.website;
    $('ai-prompt').value=skill.prompt;
    updateAiBrowserMode();
    renderSkills();
    $('ai-prompt').focus({preventScroll:true});
    if(window.innerWidth<=850)$('ai-prompt').scrollIntoView({block:'center',behavior:'smooth'});
}
function promptTarget(prompt){
    const mentioned=[/\btool\s*shop\b/i.test(prompt)?'toolshop':null,/\bautomation\s+exercise\b/i.test(prompt)?'automation-exercise':null,/\b(?:sql\s*server|sqlexpress|metaflowdb|ssms|database testing|db testing)\b/i.test(prompt)?'sqlserver':null].filter(Boolean);
    return mentioned.length===1?mentioned[0]:$('ai-target').value||'local';
}
function updateAiBrowserMode(){
    const prompt=$('ai-prompt').value.trim();
    const target=promptTarget(prompt);
    const scenario=catalog.find(row=>row.website===target&&new RegExp('\\b'+row.scenarioId+'\\b','i').test(prompt));
    const full=/\b(?:full regression|all (?:sql\s*server\s+)?(?:tests|scenarios|authentication tests)|every scenario|complete regression)\b/i.test(prompt);
    const analysis=/^\s*(?:analyze|explain|list|show)\b/i.test(prompt);
    const sql=target==='sqlserver'||(!/\b(?:tool\s*shop|automation\s+exercise)\b/i.test(prompt)&&target==='local'&&/\b(?:sign\s*up|sign\s*in|login|admin(?:istrator)? access|authentication)\b/i.test(prompt));
    const apiOnly=selectedSkill?!selectedSkill.browser:sql||(!full&&(scenario?.executionType==='api'||/\b(?:api|rest|http)\b/i.test(prompt)));
    const qualityHttp=/\b(?:performance|load test|stress test|k6|api contract|contract test|openapi)\b/i.test(prompt);
    const qualityBrowser=/\b(?:accessibility|axe|visual regression|visual test|screenshot comparison)\b/i.test(prompt);
    const disabled=apiOnly||analysis||qualityHttp||qualityBrowser;
    $('ai-browser-mode').disabled=disabled;
    $('ai-browser-engine').disabled=(disabled&&!qualityBrowser);
    $('ai-browser-mode').value=disabled?'headless':preferredAiMode;
    $('ai-mode-hint').textContent=qualityBrowser?'Quality scans run headless using the selected browser engine.':qualityHttp?'HTTP quality checks do not launch a browser.':analysis?'Analysis uses recorded evidence without a browser.':apiOnly?'This test uses API or SQL requests. Browser mode is disabled.':'Choose Headed to watch browser-based tests, or Headless to run in the background.';
}
function renderAssistantSummary(){
    const summary=$('ai-run-summary'),run=runs.find(row=>row.id===selected);
    summary.replaceChildren();
    if(!run){summary.append(element('p','Choose a skill or enter a request to start a test.'));return;}
    const block=element('div','','quick-summary'),info=element('div');
    info.append(element('strong',`Run ${run.id.slice(0,8)} · `),statusBadge(run.status),element('div',run.scenarios.join(', '),'table-sub'));
    block.append(info,button('View result',()=>openRun(run.id)));
    summary.append(block);
}
function openAssistantAnalysis(run,prompt='Analyze this run and explain any failed checks'){
    selected=run.id;selectedSkill=undefined;
    $('ai-target').value=run.website||'local';
    $('ai-prompt').value=prompt;
    setPage('assistant');updateAiBrowserMode();askAssistant(true);
}
async function askAssistant(analyzeOnly, direct=false){
    if(assistantBusy)return;
    const skill=direct?selectedSkill:undefined;
    if(direct&&!skill)return;
    const prompt=$('ai-prompt').value.trim()||(analyzeOnly?'Analyze the selected run and explain failures':'');
    if(!prompt){$('ai-status').textContent='Enter a request or select a testing skill.';return;}
    const user=account;
    const requestId=++assistantRequestId;
    assistantBusy=true;
    $('ai-send').disabled=$('ai-analyze').disabled=true;
    $('ai-status').textContent=direct?'Queuing selected skill through MCP…':'Thinking with the local LLM and MCP tools…';
    $('ai-result').hidden=true;
    renderSkills();
    try{
        const payload={prompt,browserMode:$('ai-browser-mode').value,browserEngine:$('ai-browser-engine').value,website:skill?.website||$('ai-target').value,...(analyzeOnly&&selected?{runId:selected}:{}),analyzeOnly};
        if(skill)payload.skill=skill.mode==='quick'?{mode:'quick',scenarioId:skill.scenarioId}:{mode:'full'};
        const result=await api('/assistant','POST',payload);
        if(requestId!==assistantRequestId||account!==user)return;
        $('ai-status').textContent=result.model+' · MCP: '+result.tool;
        $('ai-result').textContent=result.message;$('ai-result').hidden=false;
        if(result.website&&!analyzeOnly&&$('ai-prompt').value===prompt){$('ai-target').value=result.website;updateAiBrowserMode();}
        if(result.runId){selected=result.runId;await refresh();renderAssistantSummary();}
        if(result.qualityJobId&&result.qualityModule){qualitySelected[result.qualityModule]=result.qualityJobId;setPage(result.qualityModule);}
    }catch(error){if(requestId===assistantRequestId&&account===user)$('ai-status').textContent=error.message;}
    finally{
        if(requestId===assistantRequestId){
            assistantBusy=false;
            $('ai-send').disabled=$('ai-analyze').disabled=false;
            renderSkills();
        }
    }
}

function showLogin(){
    account=undefined;selected=undefined;reportRunId=undefined;selectedSkill=undefined;sites=[];catalog=[];runs=[];assistantBusy=false;assistantRequestId++;
    $('ai-send').disabled=$('ai-analyze').disabled=false;
    $('workspace').hidden=true;$('auth-panel').hidden=false;$('admin-nav').hidden=true;$('users').replaceChildren();
    $('ai-result').hidden=true;$('ai-result').textContent='';$('ai-prompt').value='';$('ai-status').textContent='';$('notice').textContent='';$('auth-password').value='';notify('');
}
function updateAccount(user){
    account=user;$('account-label').textContent=user.name;$('account-role').textContent=user.role;$('account-avatar').textContent=user.name?.[0]?.toUpperCase()||'M';$('admin-nav').hidden=user.role!=='admin';
    if(activePage==='admin'&&user.role!=='admin')setPage('dashboard');
}
async function showWorkspace(user){
    updateAccount(user);$('auth-panel').hidden=true;$('workspace').hidden=false;setPage('dashboard');await loadWorkspace();
}
async function refreshDashboard(){
    try{updateAccount(await api('/auth/me'));await refresh();}
    catch(error){if(account)showLogin();}
}
function setSignup(enabled){signup=enabled;$('auth-title').textContent=signup?'Create your MetaFlow account':'Sign in to MetaFlow';$('name-label').hidden=!signup;$('account-name').required=signup;$('account-password').minLength=signup?8:1;$('account-password').autocomplete=signup?'new-password':'current-password';$('auth-submit').textContent=signup?'Sign up':'Sign in';$('auth-toggle').textContent=signup?'Back to sign in':'Create account';$('auth-status').textContent='';}
async function loadUsers(){
    if(account?.role!=='admin')return;
    try{
        const users=await api('/admin/users');if(account?.role!=='admin')return;
        const table=$('users');table.replaceChildren();
        for(const user of users){const row=element('tr');row.append(element('td',user.name),element('td',user.email),element('td',user.role),element('td',dateText(user.createdAt)));const actions=element('td');
            if(user.id!==account.id){const role=user.role==='admin'?'user':'admin';actions.append(button(role==='admin'?'Make admin':'Make user',async()=>{try{await api('/admin/users/'+user.id+'/role','PATCH',{role});await loadUsers();}catch(error){$('admin-status').textContent=error.message;}}));}row.append(actions);table.append(row);}
        if(!users.length)emptyRow(table,5,'No registered accounts.');
    }catch(error){$('admin-status').textContent=error.message;}
}
$('navigation').addEventListener('click',event=>{const link=event.target.closest('[data-page]');if(link)setPage(link.dataset.page);});
for(const link of document.querySelectorAll('[data-go]'))link.onclick=()=>setPage(link.dataset.go);
for(const input of ['dashboard-period','dashboard-target'])$(input).onchange=renderDashboard;
for(const input of ['case-search','case-target'])$(input).oninput=renderCases;
for(const input of ['result-search','result-target','result-status'])$(input).oninput=renderResults;
for(const input of ['report-period','report-status','report-scenario','report-threshold'])$(input).onchange=renderReports;
$('report-target').onchange=()=>{fillReportScenarios();renderReports();};
for(const id of ['skill-search','skill-target','skill-type'])$(id).oninput=renderSkills;
$('ai-prompt').oninput=()=>{if(selectedSkill&&$('ai-prompt').value!==selectedSkill.prompt){selectedSkill=undefined;renderSkills();}updateAiBrowserMode();};
$('ai-target').onchange=()=>{if(selectedSkill&&selectedSkill.website!==$('ai-target').value){selectedSkill=undefined;renderSkills();}updateAiBrowserMode();};
$('ai-browser-mode').onchange=()=>{preferredAiMode=$('ai-browser-mode').value;};
$('run-form').onsubmit=event=>{event.preventDefault();submit('quick');};$('full').onclick=()=>submit('full');$('website').onchange=loadScenarios;$('scenario').onchange=updateManualBrowserMode;$('browser-mode').onchange=()=>{preferredManualMode=$('browser-mode').value;};
$('ai-send').onclick=()=>askAssistant(false);$('ai-run-skill').onclick=()=>askAssistant(false,true);$('ai-analyze').onclick=()=>askAssistant(true);$('refresh').onclick=refreshDashboard;$('refresh-results').onclick=refresh;$('refresh-users').onclick=loadUsers;
$('export-csv').onclick=exportCsv;$('export-steps').onclick=exportStepCsv;$('print-report').onclick=()=>window.print();
$('auth-toggle').onclick=()=>setSignup(!signup);
$('auth-form').onsubmit=async event=>{event.preventDefault();$('auth-submit').disabled=true;try{const user=await api('/auth/'+(signup?'signup':'login'),'POST',{name:$('account-name').value,email:$('account-email').value,password:$('account-password').value});$('account-password').value='';$('auth-status').textContent='';await showWorkspace(user);}catch(error){$('auth-status').textContent=error.message;}finally{$('auth-submit').disabled=false;}};
$('logout').onclick=async()=>{try{await api('/auth/logout','POST');showLogin();setSignup(false);}catch(error){notify(error);}};
window.addEventListener('resize',()=>{if(account&&activePage==='dashboard')renderDashboard();if(account&&activePage==='reports')renderReports();});
setInterval(()=>{if(account)refresh();},5000);
api('/auth/me').then(showWorkspace).catch(showLogin);
