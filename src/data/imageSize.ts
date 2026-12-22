import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Natural size of a WebP file under `public/` (e.g. "/images/help/tafsir.webp"), read at build time. */
export function webpSize(publicPath: string): { width: number; height: number } | undefined {
  let b: Buffer;
  try {
    b = readFileSync(join(process.cwd(), "public", publicPath));
  } catch {
    return undefined;
  }
  if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WEBP") return undefined;
  switch (b.toString("ascii", 12, 16)) {
    case "VP8X":
      return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    case "VP8 ":
      return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    case "VP8L": {
      const bits = b.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
  }
}
