/// <reference lib="webworker" />
import { readFile } from "node:fs/promises";

/** Lower the module's declared linear-memory maximum to 64 MiB before compilation. */
export async function compileBoundedQpdf(url: string): Promise<WebAssembly.Module> {
  const source = new Uint8Array(await readFile(new URL(url)));
  if (
    source.length < 8 ||
    !Buffer.from(source.subarray(0, 8)).equals(Buffer.from([0, 97, 115, 109, 1, 0, 0, 0]))
  )
    throw new Error("Invalid WASM module");
  let position = 8;
  function readNumber(): number {
    let value = 0;
    for (let shift = 0; shift < 35; shift += 7) {
      if (position >= source.length) throw new Error("Invalid WASM encoding");
      const byte = source[position++]!;
      value += (byte & 127) * 2 ** shift;
      if (!(byte & 128)) return value;
    }
    throw new Error("Invalid WASM encoding");
  }
  while (position < source.length) {
    const section = source[position++]!;
    const length = readNumber();
    const end = position + length;
    if (end > source.length) throw new Error("Invalid WASM section");
    if (section === 5) {
      if (readNumber() !== 1 || readNumber() !== 1 || readNumber() > 1024)
        throw new Error("Unsupported WASM memory");
      const start = position;
      const maximum = readNumber();
      const width = position - start;
      if (position !== end || maximum < 1024 || width < 2)
        throw new Error("Unsupported WASM memory");
      let value = 1024;
      for (let index = 0; index < width; index++) {
        source[start + index] = (value & 127) | (index < width - 1 ? 128 : 0);
        value = Math.floor(value / 128);
      }
      if (value) throw new Error("Unsupported WASM encoding");
      const module = await WebAssembly.compile(source);
      if (
        WebAssembly.Module.imports(module).some((entry) => entry.kind === "memory") ||
        WebAssembly.Module.exports(module).filter((entry) => entry.kind === "memory").length !== 1
      )
        throw new Error("Unsupported WASM memory");
      return module;
    }
    position = end;
  }
  throw new Error("WASM memory section missing");
}
