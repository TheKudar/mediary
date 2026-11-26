type Segment = { timestamp: [number, number | null]; text: string };

function timestamp(seconds: number) {
  const ms = Math.round(seconds * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return pad(Math.floor(ms / 3600000)) + ":" + pad(Math.floor(ms / 60000) % 60) +
    ":" + pad(Math.floor(ms / 1000) % 60) + "." + String(ms % 1000).padStart(3, "0");
}

export async function recognizeCaptions(file: Blob) {
  const decoder = new OfflineAudioContext(1, 1, 16000);
  const audio = await decoder.decodeAudioData(await file.arrayBuffer());
  const samples = new Float32Array(audio.length);
  for (let channel = 0; channel < audio.numberOfChannels; channel++) {
    const values = audio.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) samples[i] += values[i] / audio.numberOfChannels;
  }
  const worker = new Worker(import.meta.env.BASE_URL + "captions-worker.js", { type: "module" });
  try {
    const chunks = await new Promise<Segment[]>((resolve, reject) => {
      worker.onmessage = ({ data }) => data.error ? reject(Error(data.error)) : resolve(data.chunks);
      worker.onerror = reject;
      worker.postMessage(samples, [samples.buffer]);
    });
    const cues = chunks.flatMap(({ timestamp: [start, stop], text }) => {
      const end = Math.min(stop ?? audio.duration, audio.duration);
      if (!text.trim() || !(end > start)) return [];
      const line = text.trim().replace(/\s+/g, " ").replace(/&/g, "&amp;").replace(/</g, "&lt;");
      return [timestamp(start) + " --> " + timestamp(end) + "\n" + line];
    });
    return cues.length ? "WEBVTT\n\n" + cues.join("\n\n") + "\n" : "";
  } finally {
    worker.terminate();
  }
}
