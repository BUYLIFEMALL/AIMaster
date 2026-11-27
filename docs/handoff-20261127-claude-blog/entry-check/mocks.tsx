export const useRouter = () => ({ push: (u: string) => { (window as any).__push.push(u); }, refresh: () => {} });
export const usePathname = () => '/keywords/kw-1';
export default function Link(p: any) { return <a href={p.href}>{p.children}</a>; }
export async function runKeywordAnalysisAction() { return { jobId: 'job-1', researchFailures: { failed: 1, codes: { tier: 1 } } }; }
export async function deleteKeywordAction() {} export async function deleteJobAction() {}
export function ApiKeyRequiredModal() { return null; }
