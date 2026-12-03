import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from '@/App';
import { ConfigErrorPage } from '@/features/system/ErrorPages';
import { EnvError, getEnv, type Env } from '@/lib/env';
import { applyTheme } from '@/ui/theme';

// Before the first render, so there is no light flash in dark mode.
applyTheme();

const root = createRoot(document.getElementById('root') as HTMLElement);

let env: Env | null = null;
let issues: string[] = [];
try {
  env = getEnv();
} catch (error) {
  if (!(error instanceof EnvError)) throw error;
  issues = error.issues;
}

root.render(
  <StrictMode>{env ? <App env={env} /> : <ConfigErrorPage issues={issues} />}</StrictMode>,
);
