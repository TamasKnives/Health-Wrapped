// Read the directory first so unrelated files (including routes) never need inflation.
const readView = async (blob: Blob) => new DataView(await blob.arrayBuffer());
export async function entries(file: File) {
  const head = await readView(file.slice(0, 4));
  if (head.getUint16(0) !== 0x504b) return null;

  // The ZIP footer is 22 bytes, followed by at most 65,535 bytes of comments.
  const tail = await readView(file.slice(Math.max(0, file.size - 65557)));
  let footerOffset = tail.byteLength - 22;
  while (footerOffset >= 0 && tail.getUint32(footerOffset, true) !== 0x06054b50) footerOffset--;
  if (footerOffset < 0) throw Error();

  // Large Takeout archives can use ZIP64 even when the daily CSVs are small.
  const large = 0xffffffff;
  function read64(view: DataView, start: number) {
    const n = Number(view.getBigUint64(start, true));
    if (!Number.isSafeInteger(n)) throw Error('size');
    return n;
  }
  let directoryOffset = tail.getUint32(footerOffset + 16, true);
  let directorySize = tail.getUint32(footerOffset + 12, true);
  if (tail.getUint16(footerOffset + 4, true) !== 0) throw Error('split');
  if (directoryOffset === large || directorySize === large) {
    const locatorOffset = file.size - tail.byteLength + footerOffset - 20;
    const locator = await readView(file.slice(locatorOffset, locatorOffset + 20));
    if (locator.getUint32(0, true) !== 0x07064b50 || locator.getUint32(16, true) !== 1)
      throw Error('split');
    const start = read64(locator, 8);
    const record = await readView(file.slice(start, start + 56));
    if (record.getUint32(0, true) !== 0x06064b50) throw Error('format');
    directorySize = read64(record, 40);
    directoryOffset = read64(record, 48);
  }
  if (directorySize > 64 * 1024 ** 2 || directoryOffset + directorySize > file.size)
    throw Error('size');
  const directory = await readView(file.slice(directoryOffset, directoryOffset + directorySize));

  const files = [];
  for (
    let position = 0;
    position + 46 <= directorySize && directory.getUint32(position, true) === 0x02014b50;
  ) {
    const read16 = (offset: number) => directory.getUint16(position + offset, true),
      read32 = (offset: number) => directory.getUint32(position + offset, true);
    const name = new TextDecoder().decode(
      new Uint8Array(directory.buffer, position + 46, read16(28)),
    );
    let size = read32(24),
      packed = read32(20),
      pos = read32(42);
    // ZIP64 only includes the fields whose ordinary values overflowed.
    if ([size, packed, pos].includes(large)) {
      let cursor = position + 46 + read16(28);
      const end = cursor + read16(30);
      while (cursor + 4 <= end) {
        const id = directory.getUint16(cursor, true),
          length = directory.getUint16(cursor + 2, true);
        cursor += 4;
        if (cursor + length > end) throw Error('format');
        if (id === 1) {
          const extra = new DataView(directory.buffer, cursor, length);
          let field = 0;
          const expand = (n: number) => (n === large ? read64(extra, 8 * field++) : n);
          size = expand(size);
          packed = expand(packed);
          pos = expand(pos);
          break;
        }
        cursor += length;
      }
    }
    if (pos + packed > file.size) throw Error('format');
    files.push({ name, size, packed, pos, method: read16(10), flag: read16(8), crc: read32(16) });
    position += 46 + read16(28) + read16(30) + read16(32);
  }
  return files;
}

export type ZipEntry = NonNullable<Awaited<ReturnType<typeof entries>>>[number];

export async function openEntry(file: File, entry: ZipEntry) {
  if (!entry || entry.flag & 1 || ![0, 8].includes(entry.method) || entry.size === 0xffffffff)
    throw Error();
  const header = await readView(file.slice(entry.pos, entry.pos + 30));
  // Skip the local header, file name and extra fields to reach the payload.
  const start = entry.pos + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  const raw = file.slice(start, start + entry.packed).stream();
  return {
    ...entry,
    stream: entry.method ? raw.pipeThrough(new DecompressionStream('deflate-raw')) : raw,
  };
}
