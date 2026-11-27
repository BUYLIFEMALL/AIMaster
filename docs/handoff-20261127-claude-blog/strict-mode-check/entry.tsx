import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import ResearchFailureNotice, { stashResearchFailures, researchRunKey } from 'NOTICE';
const s = new URLSearchParams(location.search).get('s');
const f = { failed: 1, codes: { tier: 1 } };
let jobId = 'job-1';
if (s === 'A') stashResearchFailures(sessionStorage, 'job-1', f);
if (s === 'C') { stashResearchFailures(sessionStorage, 'job-1', f); Storage.prototype.removeItem = () => { throw new Error('blocked'); }; }
if (s === 'D') { stashResearchFailures(sessionStorage, 'job-1', f); jobId = 'job-2'; }
(window as any).__key = researchRunKey('job-1');
const root = createRoot(document.getElementById('root')!);
const show = (id: string) => root.render(<StrictMode><ResearchFailureNotice jobId={id} /></StrictMode>);
if (s === 'F') { stashResearchFailures(sessionStorage, 'job-1', f); Storage.prototype.getItem = () => { throw new Error('blocked'); }; }
if (s === 'E') { stashResearchFailures(sessionStorage, 'job-1', f); }
show(jobId);
// E: 같은 인스턴스에 job-1 → job-2 → job-1을 차례로 넣고, 단계마다 안내 개수를 기록한다.
(window as any).__swap = (id: string) => show(id);
