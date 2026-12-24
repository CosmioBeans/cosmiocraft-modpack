// The app's root: the data every page shares (AppData.ts), the texts in the chosen language, and the shell.
import { useState } from 'react';
import { getAppInfo, getPackStatus, getSettings } from './api.ts';
import { AppDataContext } from './AppData.ts';
import { Shell } from './shell/Shell.tsx';
import { TEXTS, TextsProvider } from './texts/index.tsx';
import { useRequest } from './useRequest.ts';
import { matchLanguage, type Settings } from '../shared/types.ts';

/** What every page needs before it can show anything: the app's facts and the saved settings. */
const loadStart = () => Promise.all([getAppInfo(), getSettings()]);

/**
 * Loads the app's data, then shows the shell in the player's language: the saved one, else the computer's. A start
 * that fails says so in the language the browser reports, since no setting has been read.
 */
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
