// `npm run icons`: draws the app's icons into build/, where electron-builder makes each system's icon from them.
// It runs in Electron, because Electron's own Chromium draws them. The cube is the one in src/renderer/shell/Logo.tsx:
// Windows and Linux show it on its own; a Mac shows it on a tile of the app's dark stone, the shape every Mac app
// icon has.
import { app, BrowserWindow } from 'electron';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const SIZE = 1024;
const out = fileURLToPath(new URL('../build/', import.meta.url));

/**
 * The cube on Logo's 24-unit grid, scaled by `scale` and moved by `shift` pixels. Its outline goes under the faces,
 * so no background shows through where two faces meet.
 */
function cube(scale: number, shift: number): string {
  return `<g transform="translate(${shift} ${shift}) scale(${scale})">
    <path d="M12 2 21 7v10l-9 5-9-5V7z" fill="#3fcb7e"/>
    <path d="M12 2 21 7 12 12 3 7z" fill="#6fe0a0"/>
    <path d="M3 7l9 5v10l-9-5z" fill="#3fcb7e"/>
    <path d="M21 7l-9 5v10l9-5z" fill="#24834f"/>
  </g>`;
}

function svg(body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${body}</svg>`;
}

const icons = {
  // The cube 880 pixels tall, in the middle.
  'icon.png': svg(cube(44, SIZE / 2 - 12 * 44)),
  // Apple's tile: 824 pixels with rounded corners, in the middle. The cube 520 pixels tall on it.
  'icon-mac.png': svg(
    `<rect x="100" y="100" width="824" height="824" rx="185" fill="#171614"/>${cube(26, SIZE / 2 - 12 * 26)}`,
  ),
};

/** Draws an SVG into a PNG of SIZE pixels, with a clear background. */
const DRAW = `async (source) => {
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ${SIZE};
  canvas.getContext('2d').drawImage(image, 0, 0, ${SIZE}, ${SIZE});
  return canvas.toDataURL('image/png');
}`;

async function draw(): Promise<void> {
  const page = new BrowserWindow({ show: false });
  await page.loadURL('about:blank');
  await mkdir(out, { recursive: true });
  for (const [name, source] of Object.entries(icons)) {
    const url = (await page.webContents.executeJavaScript(
      `(${DRAW})(${JSON.stringify(source)})`,
    )) as string;
    await writeFile(`${out}${name}`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    console.warn(`build/${name}`);
  }
}

// Not a top-level await: Electron is only ready once this file has finished loading.
app
  .whenReady()
  .then(draw)
  .then(
    () => {
      app.exit(0);
    },
    (error: unknown) => {
      console.error(error);
      app.exit(1);
    },
  );
