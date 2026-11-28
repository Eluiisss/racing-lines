/**
 * Minimal RIFF/WAVE I/O. Writes 16-bit PCM (what every clip ships as); reads 16/24/32-bit PCM and
 * 32-bit float, including WAVE_FORMAT_EXTENSIBLE (Remotion/ffmpeg renders), into Float64 channels.
 */
import fs from "node:fs";
import path from "node:path";

/** Writes channels (Float64Array[] in ±1) as 16-bit PCM. Rounds to nearest, clamps at full scale. */
export const writeWav = (file, channels, sampleRate = 48000) => {
  const numCh = channels.length;
  const n = channels[0].length;
  const dataBytes = n * numCh * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(numCh, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * numCh * 2, 28);
  buf.writeUInt16LE(numCh * 2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(dataBytes, 40);
  let o = 44;
  let clipped = 0;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < numCh; c++) {
      let v = Math.round(channels[c][i] * 32767);
      if (v > 32767) {
        v = 32767;
        clipped++;
      } else if (v < -32768) {
        v = -32768;
        clipped++;
      }
      buf.writeInt16LE(v, o);
      o += 2;
    }
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  return { bytes: buf.length, clipped };
};

/** Reads a WAV into { sampleRate, channels: Float64Array[], bits, format }. */
export const readWav = (file) => {
  const buf = fs.readFileSync(file);
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error(`${file}: not a RIFF/WAVE file`);
  }
  let pos = 12;
  let fmt = null;
  let data = null;
  while (pos + 8 <= buf.length) {
    const id = buf.toString("ascii", pos, pos + 4);
    let size = buf.readUInt32LE(pos + 4);
    const body = pos + 8;
    if (id === "data" && (size === 0 || size === 0xffffffff || body + size > buf.length)) {
      size = buf.length - body; // streamed/unfinished header
    }
    if (id === "fmt ") {
      let format = buf.readUInt16LE(body);
      const numCh = buf.readUInt16LE(body + 2);
      const sampleRate = buf.readUInt32LE(body + 4);
      const bits = buf.readUInt16LE(body + 14);
      if (format === 0xfffe && size >= 40) format = buf.readUInt16LE(body + 24); // extensible sub-format
      fmt = { format, numCh, sampleRate, bits };
    } else if (id === "data") {
      data = { start: body, size };
    }
    pos = body + size + (size % 2);
  }
  if (!fmt || !data) throw new Error(`${file}: missing fmt/data chunk`);
  const { format, numCh, sampleRate, bits } = fmt;
  const bytesPer = bits / 8;
  const frames = Math.floor(data.size / (bytesPer * numCh));
  const channels = Array.from({ length: numCh }, () => new Float64Array(frames));
  let o = data.start;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < numCh; c++) {
      let v;
      if (format === 3 && bits === 32) v = buf.readFloatLE(o);
      else if (format === 3 && bits === 64) v = buf.readDoubleLE(o);
      else if (bits === 16) v = buf.readInt16LE(o) / 32768;
      else if (bits === 24) v = buf.readIntLE(o, 3) / 8388608;
      else if (bits === 32) v = buf.readInt32LE(o) / 2147483648;
      else if (bits === 8) v = (buf.readUInt8(o) - 128) / 128;
      else throw new Error(`${file}: unsupported ${bits}-bit format ${format}`);
      channels[c][i] = v;
      o += bytesPer;
    }
  }
  return { sampleRate, channels, bits, format };
};
