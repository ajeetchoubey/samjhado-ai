const RATE = 16000;
// Convert only the user's own short recording; refuse longer audio before allocation.
export async function toWav(blob: Blob) {
  const ctx = new AudioContext();
  try {
    const data = await ctx.decodeAudioData(await blob.arrayBuffer());
    if (data.duration < 0.25 || data.duration > 16)
      throw Error("Record for 0.25 to 15 seconds.");
    const frames = Math.min(RATE * 15, Math.floor(data.duration * RATE));
    const offline = new OfflineAudioContext(1, frames, RATE);
    const source = offline.createBufferSource();
    source.buffer = data;
    source.connect(offline.destination);
    source.start();
    const samples = (await offline.startRendering()).getChannelData(0);
    const out = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(out);
    const ascii = (offset: number, s: string) =>
      Array.from(s).forEach((c, i) =>
        view.setUint8(offset + i, c.charCodeAt(0)),
      );
    ascii(0, "RIFF");
    view.setUint32(4, out.byteLength - 8, true);
    ascii(8, "WAVEfmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, RATE, true);
    view.setUint32(28, RATE * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    ascii(36, "data");
    view.setUint32(40, samples.length * 2, true);
    samples.forEach((n, i) =>
      view.setInt16(
        44 + i * 2,
        Math.round(Math.max(-1, Math.min(1, n)) * 32767),
        true,
      ),
    );
    return new Blob([out], { type: "audio/wav" });
  } finally {
    await ctx.close();
  }
}
