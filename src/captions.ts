export type Cue = { time: number; end: number; text: string };

function seconds(stamp: string) {
  return stamp.replace(",", ".").split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

export function readCaptions(source: string): Cue[] {
  const cues: Cue[] = [];
  for (const block of source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim().split(/\n[ \t]*\n/)) {
    const lines = block.split("\n");
    if (/^(WEBVTT|NOTE|STYLE|REGION)(\s|$)/.test(lines[0])) continue;
    const index = lines[0].includes("-->") ? 0 : 1;
    const timing = lines[index]?.match(/^((?:\d{2,}:)?\d{2}:\d{2}[.,]\d{3})\s+-->\s+((?:\d{2,}:)?\d{2}:\d{2}[.,]\d{3})(?:\s|$)/);
    const text = lines.slice(index + 1).join("\n").trim();
    if (!timing || !text || seconds(timing[2]) <= seconds(timing[1])) {
      throw Error("Проверьте таймкоды и текст в файле субтитров.");
    }
    cues.push({ time: seconds(timing[1]), end: seconds(timing[2]), text });
  }
  if (!cues.length) throw Error("В файле нет субтитров.");
  return cues.sort((a, b) => a.time - b.time);
}

export function writeVtt(cues: Cue[]) {
  function stamp(value: number) {
    const ms = Math.round(value * 1000);
    return [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
      .map((n) => String(n).padStart(2, "0")).join(":") + "." + String(ms % 1000).padStart(3, "0");
  }
  return "WEBVTT\n\n" + cues.map((cue) => stamp(cue.time) + " --> " + stamp(cue.end) + "\n" + cue.text + "\n").join("\n");
}
