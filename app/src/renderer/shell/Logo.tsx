import block from './brand/block.svg';
import wordmark from './brand/wordmark.svg';

// Both pictures are drawn by tools/draw-brand.py, with the game's menus and the installers' icons.

/** The CosmioCraft block: a grass block whose sides are the night sky. */
export function Logo({ size = 28 }: { size?: number }) {
  return <img src={block} width={size} height={size} alt="" draggable={false} />;
}

/** The pack's name in its own pixel letters, 106 by 15 pixels, `height` pixels tall. */
export function Wordmark({ label, height = 20 }: { label: string; height?: number }) {
  return (
    <img
      src={wordmark}
      width={Math.round((106 * height) / 15)}
      height={height}
      alt={label}
      draggable={false}
    />
  );
}
