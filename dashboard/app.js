const $ = id => document.getElementById(id);
const token = $('token');
token.value = sessionStorage.getItem('metaflow-token') || '';
let selected;
function siteName(id){return ({local:'MetaFlow local demo',toolshop:'Toolshop','automation-exercise':'Automation Exercise'})[id||'local']||id}
function element(tag,text,cls){const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node}
async function api(path,method='GET',body){const response=await fetch('/api'+path,{method,headers:{'Content-Type':'application/json',...(token.value?{Authorization:'Bearer '+token.value}:{})},...(body?{body:JSON.stringify(body)}:{})});if(!response.ok){const error=await response.json();throw new Error(error.error||response.statusText)}return response.json()}
function notify(error){$('notice').textContent=error instanceof Error?error.message:String(error)}
async function refresh(){try{const rows=await api('/runs');$('total').textContent=rows.length;$('passed').textContent=rows.filter(r=>r.status==='passed').length;$('failed').textContent=rows.filter(r=>r.status==='failed').length;const table=$('history');table.replaceChildren();for(const run of rows){const row=element('tr','');row.append(element('td',run.id.slice(0,8)+' • '+siteName(run.website)+' • '+run.scenarios.join(', ')),element('td',run.status,'status '+run.status),element('td',new Date(run.createdAt).toLocaleString()));const actions=element('td','');const view=element('button','View');view.onclick=()=>show(run.id).catch(notify);actions.append(view);if(['passed','failed'].includes(run.status)){const retry=element('button','Rerun','secondary');retry.onclick=async()=>{try{const next=await api('/runs/'+run.id+'/rerun','POST');selected=next.id;await refresh()}catch(error){notify(error)}};actions.append(retry)}row.append(actions);table.append(row)}if(selected)await show(selected)}catch(error){notify(error)}}
async function loadScenarios(){const website=$('website').value||'local';const scenario=$('scenario');const previous=scenario.value;const rows=await api('/scenarios?website='+encodeURIComponent(website));scenario.replaceChildren();for(const row of rows){const option=element('option',row.scenarioId+' — '+row.name);option.value=row.scenarioId;scenario.append(option)}if(rows.some(row=>row.scenarioId===previous))scenario.value=previous}
async function load(){try{const sites=await api('/websites');const website=$('website');const previous=website.value||'local';website.replaceChildren();for(const site of sites){const option=element('option',site.name);option.value=site.id;website.append(option)}website.value=previous;await loadScenarios();await refresh()}catch(error){notify(error)}}
async function artifact(run,file){const response=await fetch('/api/runs/'+run.id+'/artifacts/'+encodeURIComponent(file),{headers:token.value?{Authorization:'Bearer '+token.value}:{}});if(!response.ok)throw Error('Artifact unavailable');const blob=await response.blob();const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=file;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function show(id){selected=id;const run=await api('/runs/'+id);const details=$('details');details.replaceChildren(element('h2','Run '+run.id.slice(0,8)),element('p',run.status+' • '+siteName(run.website)+' • '+run.scenarios.join(', ')+' • '+(run.browserMode||'headless'),'status '+run.status));if(run.previousId){const prior=await api('/runs/'+run.previousId);details.append(element('p','Previous run: '+prior.status+' • '+prior.reports.filter(r=>r.status==='failed').length+' failed scenarios; current: '+run.reports.filter(r=>r.status==='failed').length))}if(run.error)details.append(element('p',run.error));if(run.trace){const trace=element('button','Download trace');trace.onclick=()=>artifact(run,run.trace).catch(notify);details.append(trace)}for(const report of run.reports){details.append(element('h3',report.scenarioId+' • '+report.status));for(const step of report.steps)details.append(element('div',step.index+'. '+step.action+' / '+step.field+' — '+step.status+' ('+step.durationMs+' ms) '+(step.message||''),'step'));if(report.trace&&report.trace!==run.trace){const t=element('button','Download scenario trace');t.onclick=()=>artifact(run,report.trace).catch(notify);details.append(t)}if(report.screenshot){const screenshot=element('button','Failure screenshot');screenshot.onclick=()=>artifact(run,report.screenshot.split(/[\\/]/).pop()).catch(notify);details.append(screenshot)}}}
async function submit(mode){try{const result=await api('/runs','POST',{mode,scenarioId:$('scenario').value,browserMode:$('browser-mode').value,website:$('website').value});selected=result.id;$('notice').textContent='Run queued';await refresh()}catch(error){notify(error)}}
$('run-form').onsubmit=e=>{e.preventDefault();submit('quick')};$('full').onclick=()=>submit('full');$('refresh').onclick=load;token.onchange=()=>{sessionStorage.setItem('metaflow-token',token.value);load()};load();setInterval(refresh,2500);
$('website').onchange=()=>loadScenarios().catch(notify);

async function askAssistant(analyzeOnly) {
    const prompt = $('ai-prompt').value.trim() || (analyzeOnly ? 'Analyze the selected run and explain failures' : '');
    if (!prompt) { $('ai-status').textContent = 'Enter a request first.'; return; }
    $('ai-send').disabled = $('ai-analyze').disabled = true;
    $('ai-status').textContent = 'Thinking with the local LLM and MCP tools…';
    $('ai-result').hidden = true;
    try {
        const result = await api('/assistant', 'POST', { prompt, browserMode: $('browser-mode').value, website: $('website').value, ...(analyzeOnly && selected ? { runId: selected } : {}), analyzeOnly });
        $('ai-status').textContent = result.model + ' • MCP: ' + result.tool;
        $('ai-result').textContent = result.message;
        $('ai-result').hidden = false;
        if (result.website && result.website !== $('website').value && !analyzeOnly) { $('website').value = result.website; await loadScenarios(); }
        if (result.runId) { selected = result.runId; await refresh(); }
    } catch (error) {
        $('ai-status').textContent = error instanceof Error ? error.message : String(error);
    } finally { $('ai-send').disabled = $('ai-analyze').disabled = false; }
}
$('ai-send').onclick = () => askAssistant(false);
$('ai-analyze').onclick = () => askAssistant(true);
