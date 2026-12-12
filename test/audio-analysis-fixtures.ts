export function wave(options: { rate?: number; seconds?: number; channels?: number; bits?: 16 | 24 | 32;
  float?: boolean; sample?: (frame: number, channel: number, rate: number) => number } = {}) {
  const rate = options.rate ?? 8000, channels = options.channels ?? 1, bits = options.bits ?? 16;
  const frames = Math.round(rate * (options.seconds ?? 2)), align = channels * bits / 8;
  const bytes = Buffer.alloc(44 + frames * align);
  bytes.write('RIFF'); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(options.float ? 3 : 1, 20);
  bytes.writeUInt16LE(channels, 22); bytes.writeUInt32LE(rate, 24); bytes.writeUInt32LE(rate * align, 28);
  bytes.writeUInt16LE(align, 32); bytes.writeUInt16LE(bits, 34); bytes.write('data', 36);
  bytes.writeUInt32LE(frames * align, 40);
  for (let frame = 0; frame < frames; frame++) for (let ch = 0; ch < channels; ch++) {
    const value = options.sample?.(frame, ch, rate) ?? 0.5 * Math.sin(2 * Math.PI * 1000 * frame / rate);
    const offset = 44 + (frame * channels + ch) * bits / 8;
    if (options.float) bytes.writeFloatLE(value, offset);
    else bytes.writeIntLE(Math.max(-(2 ** (bits - 1)), Math.min(2 ** (bits - 1) - 1, Math.round(value * 2 ** (bits - 1)))), offset, bits / 8);
  }
  return bytes;
}
