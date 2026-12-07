// Highlighting for log lines: network addresses, file paths, namespaced ids (blocks, items, entities, dimensions),
// player names, Java class names, quoted values, numbers and UUIDs. Returns text nodes and spans, never HTML.

const RULES = [
  // https://example.com/path
  ['url', String.raw`https?:\/\/[^\s"'<>]*[^\s"'<>.,;:)\]]`],
  // 192.168.1.20:25565, /203.0.113.7:51234, [2001:db8::1]:25565, *:25565
  ['addr', String.raw`\/?\b(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?\b|\[[0-9A-Fa-f]*:[0-9A-Fa-f:]+(?:%\w+)?\](?::\d{1,5})?|\*:\d{2,5}\b`],
  // C:\Servers\world, /opt/minecraft/server, ./config/x.toml, world/region/r.0.0.mca, crash-reports/
  ['path', String.raw`\b[A-Za-z]:\\[^\s"'<>|,;]+|(?<![\w.\/])\.{0,2}\/[\w.@+-]+(?:\/[\w.@+-]+)+\/?|\b(?:[\w.-]+\/)+[\w.-]*[\w-]\.[A-Za-z][A-Za-z0-9]{0,7}\b|\b(?:[\w-]+\/)+(?=[\s,;:)]|$)`],
  // 0b7c9a1e-0c1f-4a8e-9d1b-1f2e3d4c5b6a
  ['uuid', String.raw`\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b`],
  // java.lang.NullPointerException, net.minecraft.world.entity.Entity
  ['class', String.raw`\b(?:[a-z][a-z0-9_]*\.)+[A-Z][\w$]*`],
  // minecraft:the_nether, create:brass_ingot, aether:the_aether
  ['id', String.raw`\b[a-z_][a-z0-9_.-]*:[a-z0-9_]+(?:[\/.][a-z0-9_]+)*\b`],
  // Zombie['Zombie'/123, ...]: the entity's type
  ['entity', String.raw`\b[A-Z][A-Za-z]+(?=\[')`],
  // 'ServerLevel[world]', "a value": quotes that open after a non-letter, so "can't" and "it's" are left alone
  ['string', String.raw`(?<!\w)'[^'\s][^'\n]{0,78}'(?!\w)|"[^"\n]{1,160}"`],
  // 20, -3.5, 1.21.1, 2034ms, 40%, 512MB
  ['number', String.raw`(?<![\w.])-?\d+(?:\.\d+)*(?:ms|s|t|%|[KMGT]i?B|B)?(?![\w.])`],
];

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

let cachedNames = null;
let cachedPattern = null;

function pattern(players) {
  const names = players.filter((n) => /^[A-Za-z0-9_]{3,16}$/.test(n));
  const key = names.join('|');
  if (key === cachedNames) return cachedPattern;
  const rules = names.length
    ? [RULES[0], RULES[1], RULES[2], RULES[3], ['player', String.raw`(?<![\w])(?:${names.map(escape).join('|')})(?![\w])`], ...RULES.slice(4)]
    : RULES;
  cachedNames = key;
  cachedPattern = {
    kinds: rules.map(([kind]) => kind),
    re: new RegExp(rules.map(([, source]) => `(${source})`).join('|'), 'g'),
  };
  return cachedPattern;
}

/** The pieces of one log message: strings, and spans with a class for each highlighted token. */
export function highlight(text, players = []) {
  const { kinds, re } = pattern(players);
  const out = [];
  let at = 0;
  re.lastIndex = 0;
  for (const m of text.matchAll(re)) {
    if (m[0] === '') continue;
    const index = m.slice(1).findIndex((g) => g !== undefined);
    const kind = kinds[index];
    if (m.index > at) out.push(text.slice(at, m.index));
    out.push(token(kind, m[0]));
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

function token(kind, value) {
  if (kind === 'class') {
    // The package quiet, the class itself plain.
    const dot = value.search(/\.[A-Z]/);
    const span = document.createElement('span');
    span.className = 'hl-class';
    const pkg = document.createElement('span');
    pkg.className = 'hl-faint';
    pkg.textContent = value.slice(0, dot + 1);
    span.append(pkg, value.slice(dot + 1));
    return span;
  }
  const span = document.createElement('span');
  span.className = `hl-${kind}`;
  span.textContent = value;
  return span;
}
