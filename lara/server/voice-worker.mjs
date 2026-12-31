/**
 * The voice chat's speech engine, run as its own process by server/features/voice/voice.service.ts:
 * Whisper (speech → text) and Kokoro (text → speech), both on this machine's CPU. No audio or text
 * leaves the computer; only the model files are downloaded, once, into PREP_VOICE_CACHE.
 *
 * A separate process on purpose: Kokoro's phonemizer installs process-wide crash handlers that
 * would take the whole Next server down, and stopping the process gives back ~1.5 GB of memory.
 */
import { env, pipeline } from "@huggingface/transformers";
import { KokoroTTS } from "kokoro-js";

env.cacheDir = process.env.PREP_VOICE_CACHE;

const STT_MODEL = "onnx-community/whisper-small.en";
const TTS_MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
const VOICE = "af_heart";

// Download progress, added up over all files
const files = new Map();
let lastSent = 0;
function onProgress(p) {
  if (p.status !== "progress" || !p.total) return;
  files.set(`${p.name}/${p.file}`, [p.loaded, p.total]);
  if (Date.now() - lastSent < 300) return;
  lastSent = Date.now();
  let loaded = 0;
  let total = 0;
  for (const [l, t] of files.values()) {
    loaded += l;
    total += t;
  }
  process.send({ type: "progress", loaded, total });
}

const stt = pipeline("automatic-speech-recognition", STT_MODEL, { dtype: "q8", device: "cpu", progress_callback: onProgress });
// fp32 is ~3x faster than q8 on CPU for this model
const tts = KokoroTTS.from_pretrained(TTS_MODEL, { dtype: "fp32", device: "cpu", progress_callback: onProgress });

async function run(job) {
  if (job.type === "transcribe") {
    const { buffer, byteOffset, byteLength } = job.pcm;
    const int16 = new Int16Array(buffer.slice(byteOffset, byteOffset + byteLength));
    const audio = Float32Array.from(int16, (v) => v / 32768);
    // Whisper hears 30 s at a time: longer answers go through in overlapping chunks
    const long = audio.length > 29 * 16000 ? { chunk_length_s: 30, stride_length_s: 5 } : {};
    const out = await (await stt)(audio, long);
    return out.text;
  }
  const speech = await (await tts).generate(job.text, { voice: VOICE });
  return Buffer.from(speech.toWav());
}

// One job at a time: each already uses several CPU cores and blocks this process while it runs.
// So between jobs, wait until the result is really sent and let new messages in. What the student
// said goes before sentences still to be read aloud.
const jobs = [];
let ready = false;
let busy = false;

async function work() {
  if (!ready || busy) return;
  busy = true;
  while (jobs.length) {
    const i = Math.max(0, jobs.findIndex((j) => j.type === "transcribe"));
    const [job] = jobs.splice(i, 1);
    const result = await run(job).then(
      (value) => ({ value }),
      (e) => ({ error: e?.message ?? String(e) })
    );
    await new Promise((sent) => process.send({ type: "result", id: job.id, ...result }, sent));
    await new Promise((r) => setImmediate(r));
  }
  busy = false;
}

Promise.all([stt, tts]).then(
  () => {
    ready = true;
    process.send({ type: "ready" });
    void work();
  },
  (e) => {
    process.send({ type: "failed", message: e?.message ?? String(e) }, () => process.exit(1));
  }
);
process.on("message", (job) => {
  if (job.type === "cancel") {
    const i = jobs.findIndex((j) => j.id === job.id);
    if (i >= 0) jobs.splice(i, 1);
    return;
  }
  jobs.push(job);
  void work();
});
process.on("disconnect", () => process.exit(0));
