import http from 'k6/http';
import { check } from 'k6';
export const options = {
  scenarios: { bounded: { executor: 'shared-iterations', vus: Number(__ENV.MF_K6_VUS), iterations: Number(__ENV.MF_K6_REQUESTS), maxDuration: '90s' } },
  thresholds: { http_req_failed: ['rate==0'], http_req_duration: ['p(95)<' + __ENV.MF_K6_P95], checks: ['rate==1'] }
};
export default function () {
  const response = http.get(__ENV.MF_K6_URL, { redirects: 0, timeout: '5s' });
  check(response, { 'HTTP 200': r => r.status === 200, 'healthy': r => r.status === 200 && r.json('status') === 'ok' });
}
export function handleSummary(data) { return { [__ENV.MF_K6_SUMMARY]: JSON.stringify(data) }; }
