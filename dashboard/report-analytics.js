const ReportAnalytics = (() => {
    const valid = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
    const average = values => values.length ? values.reduce((sum,value)=>sum+value,0)/values.length : null;
    const percentile = (values,p) => {
        if (!values.length) return null;
        const sorted=[...values].sort((a,b)=>a-b);
        return sorted[Math.max(0,Math.ceil(p*sorted.length)-1)];
    };
    const median = values => {
        if (!values.length) return null;
        const sorted=[...values].sort((a,b)=>a-b), middle=Math.floor(sorted.length/2);
        return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;
    };
    function elapsed(start,end) {
        const value=Date.parse(end)-Date.parse(start);
        return valid(value)?value:null;
    }
    function timing(value) {
        return !valid(value)?'—':value<1000?`${Math.round(value)} ms`:`${(value/1000).toFixed(2)} s`;
    }
    function classify(message, action, hasNavigation=false) {
        const text=String(message||'');
        if (/timed?\s*out|timeout|deadline|exceeded.*time/i.test(text)) return { category:'Timeout', next:'Compare elapsed time with the action timeout. Inspect the locator, page readiness, request timing and network trace.' };
        if (/ECONN|ENOTFOUND|ERR_(?:CONNECTION|NAME|NETWORK|INTERNET|TIMED)|fetch failed|socket hang up|DNS|connection refused/i.test(text)) return { category:'Connectivity', next:'Check service availability, network connectivity and the failing request or navigation in the trace.' };
        if (/HTTP.*(?:expected|received)|unexpected.*status|status code/i.test(text)) return { category:'HTTP response', next:'Compare actual and expected status. Check the endpoint, authentication, request payload and server logs.' };
        if (action==='SQL'||/SQL Server|database.*(?:error|failed)|constraint|deadlock/i.test(text)) return { category:'Database check', next:'Inspect the SQL assertion and the isolated database in SSMS. Compare actual rows, roles and counts with expectations.' };
        if (/responseCode|JSON|catalog records missing|required keys/i.test(text)) return { category:'API contract', next:'Inspect the actual response body, documented response code and required fields. Compare against the assertion.' };
        if (/locator|selector|element|strict mode|visible|detached/i.test(text)) return { category:'UI interaction', next:'Inspect the screenshot or trace. Verify the locator resolves to the intended element and check loading or overlay state.' };
        if (/expect|assert|verification|did not match|mismatch|not found|wrong|missing|required|failed to verify/i.test(text)) return { category:'Assertion', next:'Compare the expected value with the actual UI, API or SQL evidence. Review the underlying test data and application state.' };
        if (hasNavigation) return { category:'Navigation', next:'Inspect the navigation status, page-load timing and trace. Check the website and redirects.' };
        return { category:'Execution / setup', next:'Review the recorded error, runtime configuration and available trace or server logs before reproducing the failure.' };
    }
    function buildBaselines(history) {
        const samples=new Map(), baselines=new Map();
        const ordered=[...history].sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt));
        for (const run of ordered) {
            for (const report of run.reports||[]) {
                for (const step of report.steps||[]) {
                    if (!valid(step.durationMs)||step.status==='skipped') continue;
                    const key=JSON.stringify([run.website||'local',run.browserMode||'headless',run.browserEngine||'chromium',report.scenarioId,step.index,step.action,step.field]);
                    const previous=samples.get(key)||[];
                    const sampleKey=JSON.stringify([run.id,report.runId||report.scenarioId,step.index]);
                    baselines.set(sampleKey,{median:median(previous),count:previous.length});
                    if(step.status==='passed')samples.set(key,[...previous,step.durationMs].slice(-20));
                }
            }
        }
        return baselines;
    }
    function collect(rows, history, threshold, scenarioId='all', sharedBaselines) {
        const baselines=sharedBaselines||buildBaselines(history);
        const scenarios=[],steps=[],failures=[],requests=[],navigation=[],queue=[];
        for (const run of rows) {
            const queueTime=elapsed(run.createdAt,run.startedAt);
            if(queueTime!==null)queue.push(queueTime);
            let failedEvidence=false;
            for (const report of run.reports||[]) {
                if(scenarioId!=='all'&&report.scenarioId!==scenarioId)continue;
                const duration=valid(report.durationMs)?report.durationMs:elapsed(report.startedAt,report.finishedAt);
                if (['passed','failed'].includes(report.status))scenarios.push({run,report,duration});
                if(report.navigation&&valid(report.navigation.durationMs))navigation.push({run,report,...report.navigation});
                let failedStep=false;
                for (const step of report.steps||[]) {
                    if(step.status!=='skipped'&&valid(step.durationMs)) {
                        const baseline=baselines.get(JSON.stringify([run.id,report.runId||report.scenarioId,step.index]))||{median:null,count:0};
                        const regression=baseline.count>=3 && baseline.median>0 && step.durationMs>=baseline.median*2 && step.durationMs-baseline.median>=500;
                        steps.push({run,report,step,duration:step.durationMs,baseline,regression,slow:step.durationMs>=threshold||regression});
                    }
                    for(const request of step.requests||[])if(valid(request.durationMs))requests.push({run,report,step,...request});
                    if(step.status==='failed') {
                        const message=step.message||report.error||'Failed step without a recorded message';
                        failures.push({run,report,step,message,...classify(message,step.action)});
                        failedStep=true;failedEvidence=true;
                    }
                }
                if(report.status==='failed'&&!failedStep){
                    const message=report.error||'Scenario failed before a failed step was recorded';
                    failures.push({run,report,message,...classify(message,'',Boolean(report.navigation))});failedEvidence=true;
                }
            }
            if(run.status==='failed'&&!failedEvidence&&(scenarioId==='all'||(run.error&&run.scenarios.includes(scenarioId)&&!run.reports.some(report=>report.scenarioId===scenarioId)))) {
                const message=run.error||'Run failed without a scenario-level failure record';
                failures.push({run,message,...classify(message,'')});
            }
        }
        const scenarioTimes=scenarios.map(row=>row.duration).filter(valid), stepTimes=steps.map(row=>row.duration),requestTimes=requests.map(row=>row.durationMs);
        return {scenarios,steps,failures,requests,navigation,queue,slowSteps:steps.filter(row=>row.slow),
            avgScenario:average(scenarioTimes),p95Scenario:percentile(scenarioTimes,.95),p95Step:percentile(stepTimes,.95),avgQueue:average(queue),avgRequest:average(requestTimes),p95Request:percentile(requestTimes,.95)};
    }
    return {valid,average,percentile,elapsed,timing,classify,collect,buildBaselines};
})();
