// The keys on one sheet of paper: what the Controls page prints and saves as a PDF. The sheet is laid out for paper
// alone. On screen it is not shown, and in print the app's window is not (design/base.css), so the page Electron
// prints is this sheet. It lists the keys as they are now, by group; an action without a key has no line.
import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import styles from './KeySheet.module.css';
import { useAppData } from '../../AppData.ts';
import { actionName } from '../../texts/actions.ts';
import { keyName, modifierName } from '../../texts/keys.ts';
import { shownText } from '../../texts/pack-text.ts';
import { useTexts } from '../../texts/index.tsx';
import { useKeyboardLayout } from '../../useKeyboardLayout.ts';
import { keySheet } from '../../../shared/key-sheet.ts';
import type { KeyRowView } from '../../../shared/types.ts';

export function KeySheet({ rows }: { rows: readonly KeyRowView[] }) {
  const t = useTexts();
  const { language, pack } = useAppData();
  const layout = useKeyboardLayout();
  const sheet = useMemo(() => keySheet(rows), [rows]);
  const installed = pack.value?.installed ?? null;

  return createPortal(
    <section className={styles.sheet}>
      <header className={styles.head}>
        <h1 className={styles.title}>{t.controls.sheet.title}</h1>
        <p className={styles.facts}>
          {installed !== null && <span>{t.sidebar.packVersion(installed.version)}</span>}
          <span>{t.controls.sheet.listed(sheet.listed)}</span>
        </p>
      </header>
      <div className={styles.columns}>
        {sheet.groups.map((group) => {
          const groupName = shownText(group.name, language);
          return (
            <section key={group.id} className={styles.group}>
              <h2 className={styles.groupName} lang={groupName.lang}>
                {groupName.text}
              </h2>
              <ul className={styles.keys}>
                {group.keys.map((key) => {
                  const label = shownText(key.label, language);
                  const modifier = modifierName(key.binding.modifier, language);
                  return (
                    <li key={key.name} className={styles.key}>
                      <span className={styles.action} lang={label.lang}>
                        {label.text || (actionName(key.name, language) ?? key.name)}
                      </span>
                      <span className={styles.caps}>
                        {modifier !== null && (
                          <>
                            <kbd className={styles.cap}>{modifier}</kbd>
                            <span className={styles.plus}>+</span>
                          </>
                        )}
                        <kbd className={styles.cap}>
                          {keyName(key.binding.key, language, layout)}
                        </kbd>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      {sheet.leftOut > 0 && (
        <p className={styles.foot}>{t.controls.sheet.leftOut(sheet.leftOut)}</p>
      )}
    </section>,
    document.body,
  );
}
