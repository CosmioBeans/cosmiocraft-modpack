import { useState } from 'react';
import { getAppInfo, getPackStatus, getSettings } from './api.ts';
import { AppDataContext } from './AppData.ts';
import { Shell } from './shell/Shell.tsx';
import { TEXTS, TextsProvider } from './texts/index.tsx';
import { useRequest } from './useRequest.ts';
import { matchLanguage, type Settings } from '../shared/types.ts';

const loadStart = () => Promise.all([getAppInfo(), getSettings()]);

export function App() {
  const start = useRequest(loadStart);
  const pack = useRequest(getPackStatus);
  const [settings, setSettings] = useState<Settings | null>(null);

  if (start.value === undefined) {
    if (start.status !== 'failed') return null;
    const language = matchLanguage(navigator.languages);
    return (
      <p role="alert" lang={language}>
        {TEXTS[language].startFailed}
      </p>
    );
  }

  const [info, savedSettings] = start.value;
  const current = settings ?? savedSettings;
  const language = current.language ?? info.systemLanguage;
  return (
    <AppDataContext
      value={{ info, settings: current, updateSettings: setSettings, language, pack }}
    >
      <TextsProvider language={language}>
        <Shell />
      </TextsProvider>
    </AppDataContext>
  );
}
