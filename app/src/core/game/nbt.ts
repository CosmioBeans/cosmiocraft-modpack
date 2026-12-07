// Minecraft's NBT: the binary format of servers.dat and other game files. This reads and writes the uncompressed
// form, big-endian, with Java's "modified UTF-8" strings. Every kind of value is read and written back as it was, so
// a file the app changes keeps everything it doesn't know about.

export type Tag =
  | { type: 'byte'; value: number }
  | { type: 'short'; value: number }
  | { type: 'int'; value: number }
  | { type: 'long'; value: bigint }
  | { type: 'float'; value: number }
  | { type: 'double'; value: number }
  | { type: 'byteArray'; value: Int8Array }
  | { type: 'string'; value: string }
  /** `of` is the type of every item; an empty list may name any type, or 'end'. */
  | { type: 'list'; of: TagType | 'end'; value: Tag[] }
  /** Kept in the order the file had. */
  | { type: 'compound'; value: Map<string, Tag> }
  | { type: 'intArray'; value: Int32Array }
  | { type: 'longArray'; value: BigInt64Array };

export type TagType = Tag['type'];

const IDS = [
  'end',
  'byte',
  'short',
  'int',
  'long',
  'float',
  'double',
  'byteArray',
  'string',
  'list',
  'compound',
  'intArray',
  'longArray',
] as const;

/** Minecraft's own limit on how deep lists and compounds may go. */
const MAX_DEPTH = 512;

export class NbtError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NbtError';
  }
}

/** Reads a file's root compound. Throws NbtError when the bytes aren't NBT. */
export function readNbt(bytes: Uint8Array): Map<string, Tag> {
  const reader = new Reader(bytes);
  try {
    if (reader.u8() !== 10) throw new NbtError('The file does not start with a compound');
    reader.string();
    return reader.compound(0);
  } catch (error) {
    if (error instanceof NbtError) throw error;
    // DataView refuses to read past the end.
    throw new NbtError(`The file ends too soon: ${String(error)}`);
  }
}

/** Writes a root compound with an empty name, the way the game writes servers.dat. */
export function writeNbt(root: Map<string, Tag>): Uint8Array {
  const writer = new Writer();
  writer.u8(10);
  writer.string('');
  writer.compound(root);
  return writer.bytes();
}

class Reader {
  private readonly data: Uint8Array;
  private readonly view: DataView;
  private at = 0;

  constructor(data: Uint8Array) {
    this.data = data;
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  }

  u8(): number {
    const v = this.view.getUint8(this.at);
    this.at += 1;
    return v;
  }

  /** An array's length, checked against what is left of the file. */
  private count(bytesEach: number): number {
    const n = this.view.getInt32(this.step(4));
    if (n < 0 || n * bytesEach > this.data.byteLength - this.at) {
      throw new NbtError(`An array of ${n} is wrong`);
    }
    return n;
  }

  string(): string {
    const n = this.view.getUint16(this.at);
    this.at += 2;
    if (n > this.data.byteLength - this.at) throw new NbtError('A string runs past the end');
    const text = decodeModifiedUtf8(this.data.subarray(this.at, this.at + n));
    this.at += n;
    return text;
  }

  compound(depth: number): Map<string, Tag> {
    if (depth > MAX_DEPTH) throw new NbtError('The file is nested too deep');
    const map = new Map<string, Tag>();
    for (;;) {
      const id = this.u8();
      if (id === 0) return map;
      const name = this.string();
      map.set(name, this.payload(typeOf(id), depth + 1));
    }
  }

  private payload(type: TagType, depth: number): Tag {
    const v = this.view;
    switch (type) {
      case 'byte':
        return { type, value: v.getInt8(this.step(1)) };
      case 'short':
        return { type, value: v.getInt16(this.step(2)) };
      case 'int':
        return { type, value: v.getInt32(this.step(4)) };
      case 'long':
        return { type, value: v.getBigInt64(this.step(8)) };
      case 'float':
        return { type, value: v.getFloat32(this.step(4)) };
      case 'double':
        return { type, value: v.getFloat64(this.step(8)) };
      case 'byteArray': {
        const n = this.count(1);
        const start = this.step(n);
        return { type, value: new Int8Array(this.data.slice(start, start + n).buffer) };
      }
      case 'string':
        return { type, value: this.string() };
      case 'list': {
        if (depth > MAX_DEPTH) throw new NbtError('The file is nested too deep');
        const id = this.u8();
        const of = id === 0 ? 'end' : typeOf(id);
        // Every item takes at least a byte, so a list can't have more items than the file has bytes left.
        const n = this.count(1);
        if (of === 'end' && n > 0) throw new NbtError('A list of nothing has items');
        const items: Tag[] = [];
        for (let i = 0; i < n; i++) items.push(this.payload(of as TagType, depth + 1));
        return { type, of, value: items };
      }
      case 'compound':
        return { type, value: this.compound(depth) };
      case 'intArray': {
        const count = this.count(4);
        const value = new Int32Array(count);
        for (let i = 0; i < count; i++) value[i] = v.getInt32(this.step(4));
        return { type, value };
      }
      case 'longArray': {
        const count = this.count(8);
        const value = new BigInt64Array(count);
        for (let i = 0; i < count; i++) value[i] = v.getBigInt64(this.step(8));
        return { type, value };
      }
    }
  }

  /** Moves past `n` bytes and says where they started. */
  private step(n: number): number {
    const start = this.at;
    this.at += n;
    return start;
  }
}

class Writer {
  private buffer = new Uint8Array(1024);
  private view = new DataView(this.buffer.buffer);
  private at = 0;

  bytes(): Uint8Array {
    return this.buffer.slice(0, this.at);
  }

  private room(n: number): number {
    if (this.at + n > this.buffer.byteLength) {
      const bigger = new Uint8Array(Math.max(this.buffer.byteLength * 2, this.at + n));
      bigger.set(this.buffer);
      this.buffer = bigger;
      this.view = new DataView(bigger.buffer);
    }
    const start = this.at;
    this.at += n;
    return start;
  }

  u8(value: number): void {
    this.view.setUint8(this.room(1), value);
  }

  string(text: string): void {
    const encoded = encodeModifiedUtf8(text);
    if (encoded.byteLength > 0xffff) throw new NbtError('A string is too long for NBT');
    this.view.setUint16(this.room(2), encoded.byteLength);
    this.buffer.set(encoded, this.room(encoded.byteLength));
  }

  compound(map: Map<string, Tag>): void {
    for (const [name, tag] of map) {
      this.u8(IDS.indexOf(tag.type));
      this.string(name);
      this.payload(tag);
    }
    this.u8(0);
  }

  private payload(tag: Tag): void {
    switch (tag.type) {
      case 'byte':
        this.view.setInt8(this.room(1), tag.value);
        return;
      case 'short':
        this.view.setInt16(this.room(2), tag.value);
        return;
      case 'int':
        this.view.setInt32(this.room(4), tag.value);
        return;
      case 'long':
        this.view.setBigInt64(this.room(8), tag.value);
        return;
      case 'float':
        this.view.setFloat32(this.room(4), tag.value);
        return;
      case 'double':
        this.view.setFloat64(this.room(8), tag.value);
        return;
      case 'byteArray':
        this.view.setInt32(this.room(4), tag.value.length);
        this.buffer.set(
          new Uint8Array(tag.value.buffer, tag.value.byteOffset, tag.value.length),
          this.room(tag.value.length),
        );
        return;
      case 'string':
        this.string(tag.value);
        return;
      case 'list':
        for (const item of tag.value) {
          if (item.type !== tag.of) throw new NbtError(`A list of ${tag.of} holds a ${item.type}`);
        }
        this.u8(IDS.indexOf(tag.of));
        this.view.setInt32(this.room(4), tag.value.length);
        for (const item of tag.value) this.payload(item);
        return;
      case 'compound':
        this.compound(tag.value);
        return;
      case 'intArray':
        this.view.setInt32(this.room(4), tag.value.length);
        for (const n of tag.value) this.view.setInt32(this.room(4), n);
        return;
      case 'longArray':
        this.view.setInt32(this.room(4), tag.value.length);
        for (const n of tag.value) this.view.setBigInt64(this.room(8), n);
        return;
    }
  }
}

function typeOf(id: number): TagType {
  const type = IDS[id];
  if (type === undefined || type === 'end') throw new NbtError(`${id} is not a kind of NBT value`);
  return type;
}

/** Java's modified UTF-8: each UTF-16 unit on its own, and the character 0 in two bytes. */
export function encodeModifiedUtf8(text: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c >= 0x01 && c <= 0x7f) {
      out.push(c);
    } else if (c <= 0x7ff) {
      out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    } else {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
  }
  return Uint8Array.from(out);
}

export function decodeModifiedUtf8(bytes: Uint8Array): string {
  const units: number[] = [];
  for (let i = 0; i < bytes.length;) {
    const a = bytes[i] ?? 0;
    if ((a & 0x80) === 0) {
      units.push(a);
      i += 1;
    } else if ((a & 0xe0) === 0xc0 && i + 1 < bytes.length) {
      units.push(((a & 0x1f) << 6) | ((bytes[i + 1] ?? 0) & 0x3f));
      i += 2;
    } else if ((a & 0xf0) === 0xe0 && i + 2 < bytes.length) {
      units.push(
        ((a & 0x0f) << 12) | (((bytes[i + 1] ?? 0) & 0x3f) << 6) | ((bytes[i + 2] ?? 0) & 0x3f),
      );
      i += 3;
    } else {
      throw new NbtError('A string is not modified UTF-8');
    }
  }
  let text = '';
  for (let i = 0; i < units.length; i += 4096) {
    text += String.fromCharCode(...units.slice(i, i + 4096));
  }
  return text;
}
