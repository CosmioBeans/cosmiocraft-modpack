import { createContext, use } from 'react';
import type { Request } from './useRequest.ts';
import type { AppInfo, Language, PackStatus, Settings } from '../shared/types.ts';

/** What every screen may need: the app, the player's settings, and the pack's status. */
export interface AppData {
  info: AppInfo;
  settings: Settings;
  /** After the core has saved settings: the screens show the settings it answered with. */
  updateSettings: (settings: Settings) => void;
  /** The player's choice, or the computer's language. */
  language: Language;
  pack: Request<PackStatus>;
}

export const AppDataContext = createContext<AppData | null>(null);

/** The shared data, for any screen inside App, which loads it. */
export function useAppData(): AppData {
  const data = use(AppDataContext);
  if (data === null) throw new Error('useAppData outside App');
  return data;
}
