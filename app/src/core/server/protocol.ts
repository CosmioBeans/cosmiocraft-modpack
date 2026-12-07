// The parts of Minecraft's network protocol the server list uses (Java Edition 1.7 and later): a handshake asking
// for the status, a status request, and the JSON answer. Packets are a VarInt length, a VarInt id, then data.

/** A VarInt: 7 bits a byte, lowest first, the top bit set on every byte but the last. Up to 5 bytes. */
export function encodeVarInt(value: number): Buffer {
  const bytes: number[] = [];
  let v = value >>> 0;
  do {
    let byte = v & 0x7f;
    v >>>= 7;
    if (v !== 0) byte |= 0x80;
    bytes.push(byte);
  } while (v !== 0);
  return Buffer.from(bytes);
}

/** The VarInt at `offset`, or null if the buffer ends inside it. Throws if it is longer than 5 bytes. */
export function readVarInt(buffer: Buffer, offset = 0): { value: number; size: number } | null {
  let value = 0;
  for (let i = 0; i < 5; i++) {
    const byte = buffer[offset + i];
    if (byte === undefined) return null;
    value |= (byte & 0x7f) << (7 * i);
    if ((byte & 0x80) === 0) return { value: value | 0, size: i + 1 };
  }
  throw new RangeError('A VarInt longer than 5 bytes');
}

function encodeString(text: string): Buffer {
  const bytes = Buffer.from(text, 'utf8');
  return Buffer.concat([encodeVarInt(bytes.length), bytes]);
}

function packet(id: number, ...fields: Buffer[]): Buffer {
  const body = Buffer.concat([encodeVarInt(id), ...fields]);
  return Buffer.concat([encodeVarInt(body.length), body]);
}

/**
 * The handshake (next state 1, status) followed by the status request. The protocol version is -1, which by
 * convention means "only asking": every server answers it.
 */
export function statusRequest(host: string, port: number): Buffer {
  const portBytes = Buffer.alloc(2);
  portBytes.writeUInt16BE(port);
  const handshake = packet(0x00, encodeVarInt(-1), encodeString(host), portBytes, encodeVarInt(1));
  return Buffer.concat([handshake, packet(0x00)]);
}

/**
 * The JSON text of a status answer, or null if `buffer` doesn't hold all of it yet. Throws on anything that isn't
 * a status answer.
 */
export function readStatusAnswer(buffer: Buffer): string | null {
  const length = readVarInt(buffer);
  if (length === null) return null;
  if (length.value <= 0) throw new RangeError('An empty packet');
  const end = length.size + length.value;
  if (buffer.length < end) return null;
  const body = buffer.subarray(length.size, end);
  const id = readVarInt(body);
  if (id?.value !== 0x00) throw new RangeError('Not a status answer');
  const textLength = readVarInt(body, id.size);
  if (textLength === null) throw new RangeError('A status answer without its text');
  const start = id.size + textLength.size;
  if (textLength.value < 0 || start + textLength.value > body.length) {
    throw new RangeError('A status answer shorter than it says');
  }
  return body.subarray(start, start + textLength.value).toString('utf8');
}
