import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { KeywordActions } from '@/components/keywords/KeywordActions';
import { JobListSidebar } from '@/components/keywords/JobListSidebar';
const s = new URLSearchParams(location.search).get('s');
if (s === 'setfail') Storage.prototype.setItem = () => { throw new Error('blocked'); };
if (s === 'getterfail') Object.defineProperty(window, 'sessionStorage', { configurable: true, get() { throw new Error('denied'); } });
createRoot(document.getElementById('root')!).render(<StrictMode>
  <div id="a"><KeywordActions keywordId="kw-1" /></div>
  <div id="b"><JobListSidebar keywordId="kw-1" jobs={[]} /></div>
</StrictMode>);
