/** Bounded, dependency-free RIFF/WAVE decoder. No processes, playback or device I/O. */
export const MAX_AUDIO_BYTES = 128 * 1024 * 1024;
export const MAX_ANALYSIS_SECONDS = 600;

export interface WaveInfo {
  sampleRate: number; channels: number; bitsPerSample: number;
  encoding: 'pcm' | 'float'; frames: number; durationSeconds: number;
  dataOffset: number; dataBytes: number; blockAlign: number;
}

export function inspectWave(bytes: Buffer): WaveInfo {
  if (bytes.length > MAX_AUDIO_BYTES) throw new Error('WAV exceeds the 128 MiB limit.');
  if (bytes.length < 44 || bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE')
    throw new Error('Expected a RIFF/WAVE file. Export WAV in Songsterr; MP3 is not supported.');
  if (bytes.readUInt32LE(4) + 8 !== bytes.length) throw new Error('Truncated or inconsistent RIFF length.');
  let format: { tag: number; channels: number; rate: number; align: number; bits: number } | undefined;
  let data: { offset: number; size: number } | undefined;
  let offset = 12, chunks = 0;
  while (offset < bytes.length) {
    if (++chunks > 1024 || offset + 8 > bytes.length) throw new Error('Invalid WAV chunk table.');
    const name = bytes.toString('ascii', offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4), start = offset + 8;
    if (start + size + (size % 2) > bytes.length) throw new Error('Truncated WAV chunk.');
    if (name === 'fmt ') {
      if (format || size < 16) throw new Error('Invalid or duplicate WAV format.');
      let tag = bytes.readUInt16LE(start);
      const channels = bytes.readUInt16LE(start + 2), rate = bytes.readUInt32LE(start + 4);
      const align = bytes.readUInt16LE(start + 12), bits = bytes.readUInt16LE(start + 14);
      if (tag === 0xfffe) {
        if (size < 40 || bytes.readUInt16LE(start + 16) < 22 || bytes.readUInt16LE(start + 18) !== bits ||
          bytes.subarray(start + 28, start + 40).toString('hex') !== '00001000800000aa00389b71')
          throw new Error('Unsupported WAV extensible format.');
        tag = bytes.readUInt32LE(start + 24);
      }
      if (![1, 3].includes(tag) || !Number.isInteger(channels) || channels < 1 || channels > 2 ||
        rate < 8000 || rate > 192000 || ![16, 24, 32].includes(bits) || (tag === 3 && bits !== 32) ||
        align !== channels * bits / 8 || bytes.readUInt32LE(start + 8) !== rate * align)
        throw new Error('Supported WAV: mono/stereo PCM16/24/32 or float32, 8–192 kHz.');
      format = { tag, channels, rate, align, bits };
    } else if (name === 'data') {
      if (data) throw new Error('Multiple WAV data chunks are not supported.');
      data = { offset: start, size };
    }
    offset = start + size + (size % 2);
  }
  if (!format || !data || data.size === 0 || data.size % format.align) throw new Error('Missing or invalid WAV sample data.');
  const frames = data.size / format.align;
  return { sampleRate: format.rate, channels: format.channels, bitsPerSample: format.bits,
    encoding: format.tag === 3 ? 'float' : 'pcm', frames, durationSeconds: frames / format.rate,
    dataOffset: data.offset, dataBytes: data.size, blockAlign: format.align };
}

export function decodeFrames(bytes: Buffer, info: WaveInfo, first: number, count: number): Float32Array {
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(count) || first < 0 || count < 1 || first + count > info.frames)
    throw new Error('Invalid WAV sample range.');
  const samples = new Float32Array(count * info.channels), width = info.bitsPerSample / 8;
  for (let i = 0, offset = info.dataOffset + first * info.blockAlign; i < samples.length; i++, offset += width) {
    const value = info.encoding === 'float' ? bytes.readFloatLE(offset) :
      width === 2 ? bytes.readInt16LE(offset) / 32768 :
        width === 3 ? bytes.readIntLE(offset, 3) / 8388608 : bytes.readInt32LE(offset) / 2147483648;
    if (!Number.isFinite(value) || Math.abs(value) > 8) throw new Error('Invalid or out-of-range float WAV sample.');
    samples[i] = value;
  }
  return samples;
}
