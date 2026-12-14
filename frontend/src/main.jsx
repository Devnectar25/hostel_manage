import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App.jsx';
import { Crash, reloadForUpdate } from './components/Crash.jsx';
import { queryClient } from './lib/api.js';
import { initNative } from './lib/native.js';
import { theme } from './lib/session.jsx';
import './index.css';

theme.apply();
// In the Android app: back button, status bar, pull to refresh and notifications.
initNative({ refresh: () => queryClient.refetchQueries({ type: 'active' }) });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme.apply);
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
// A screen's code from the previous version is gone after an update: reload once to get the new version.
window.addEventListener('vite:preloadError', (e) => { if (reloadForUpdate()) e.preventDefault(); });

createRoot(document.getElementById('root')).render(<StrictMode><QueryClientProvider client={queryClient}><Crash><BrowserRouter><App /></BrowserRouter></Crash></QueryClientProvider></StrictMode>);
