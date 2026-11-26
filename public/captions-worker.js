import { pipeline, env } from "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js";

env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;

self.onmessage = async ({ data: samples }) => {
  try {
    const recognize = await pipeline("automatic-speech-recognition", "Xenova/whisper-tiny");
    const result = await recognize(samples, {
      language: "russian", task: "transcribe", return_timestamps: true,
      chunk_length_s: 30, stride_length_s: 5,
    });
    self.postMessage({ chunks: result.chunks });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
