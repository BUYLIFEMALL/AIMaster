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
createRoot(document.getElementById('root')!).render(<StrictMode><ResearchFailureNotice jobId={jobId} /></StrictMode>);
