import { useNavigation } from './navigation.ts';
import type { Linked } from '../texts/en.ts';

/** A sentence whose links open other pages of the app. */
export function LinkedText({ parts }: { parts: Linked }) {
  const { open } = useNavigation();
  return (
    <>
      {parts.map((part, i) =>
        typeof part === 'string' ? (
          part
        ) : (
          <a
            key={i}
            href={`#${part.page}`}
            onClick={(event) => {
              event.preventDefault();
              open(part.page);
            }}
          >
            {part.text}
          </a>
        ),
      )}
    </>
  );
}
