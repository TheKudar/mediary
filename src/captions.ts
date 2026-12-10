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

const processing = new Map<string, Promise<string>>();
let queue = Promise.resolve();
function captionsFor(source: string, upload?: File): Promise<string> {
  const existing = processing.get(source);
  if (existing) return existing;
  const task = queue.then(async () => {
    const cache = await caches.open("mediary-auto-captions-v1");
    const cached = await cache.match(source);
    if (cached) return cached.text();
    let file: Blob;
    if (upload) file = upload;
    else {
      const response = await fetch(source);
      if (!response.ok) throw Error("Видео недоступно");
      file = await response.blob();
    }
    const text = await recognizeCaptions(file);
    await cache.put(source, new Response(text));
    return text;
  }).finally(() => processing.delete(source));
  queue = task.then(() => {}, () => {});
  processing.set(source, task);
  return task;
}

function isUploaded(source: string) {
  return /^\/api\/media\/\d+$/.test(source);
}

export async function loadCaptions(source: string, lang = "ru"): Promise<string | null> {
  if (!isUploaded(source)) return captionsFor(source);
  const response = await fetch(source + "/captions?lang=" + encodeURIComponent(lang), { cache: "no-store" });
  if (response.status === 204) return null;
  if (!response.ok) throw Error("Не удалось загрузить субтитры");
  return response.text();
}
