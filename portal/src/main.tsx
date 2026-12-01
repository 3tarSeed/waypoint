import { createRoot } from 'react-dom/client';
import { MemoryListingRepo } from '../../shared/listings/memoryRepo';
import { App } from './App';
import { DemoAuth } from './auth';
import { HttpListingRepo } from '../../shared/listings/httpRepo';
import './theme.css';

// Walkthrough: point at the demo memory API on the same computer (port 8787). Without it, listings live only in this tab.
const api = `${window.location.protocol}//${window.location.hostname}:8787`;
const repo = import.meta.env.VITE_MEMORY_ONLY ? new MemoryListingRepo() : new HttpListingRepo(api);
createRoot(document.getElementById('root')!).render(<App repo={repo} auth={new DemoAuth()} />);
