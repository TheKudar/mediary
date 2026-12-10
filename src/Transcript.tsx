import { useMemo, useState } from "react";
import { Search, TextQuote } from "lucide-react";

type Cue = { start: number; end: number; text: string };

function seconds(stamp: string) {
  return stamp.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
}

function readCues(vtt: string): Cue[] {
  return vtt.replace(/\r/g, "").split(/\n\s*\n/).flatMap(block => {
    const match = block.match(/^(\d+:\d{2}:\d{2}\.\d{3}) --> (\d+:\d{2}:\d{2}\.\d{3})[^\n]*\n([\s\S]+)/m);
    if (!match) return [];
    const text = match[3].trim().replace(/\s+/g, " ").replace(/&lt;/g, "<").replace(/&amp;/g, "&");
    return [{ start: seconds(match[1]), end: seconds(match[2]), text }];
  });
}

function normalize(text: string) {
  return text.toLocaleLowerCase("ru").replace(/ё/g, "е");
}

export default function Transcript({ vtt, current, seek }: {
  vtt: string; current: number; seek: (time: number) => void;
}) {
  const [query, setQuery] = useState("");
  const cues = useMemo(() => readCues(vtt), [vtt]);
  const needle = normalize(query.trim().replace(/\s+/g, " "));
  const rows = useMemo(() => {
    const script = normalize(cues.map(cue => cue.text).join(" "));
    let offset = 0;
    return cues.flatMap(cue => {
      const begin = offset;
      offset += cue.text.length + 1;
      if (!needle) return [{ cue, parts: [cue.text] }];
      const parts: string[] = [];
      let cursor = begin;
      let at = script.indexOf(needle, begin);
      while (at >= begin && at < offset - 1) {
        parts.push(cue.text.slice(cursor - begin, at - begin), script.slice(at, at + needle.length));
        cursor = at + needle.length;
        at = script.indexOf(needle, cursor);
      }
      if (!parts.length) return [];
      parts.push(cue.text.slice(cursor - begin));
      return [{ cue, parts }];
    });
  }, [cues, needle]);
  return <section className="transcript" aria-label="Расшифровка видео">
    <header><TextQuote size={22} aria-hidden="true" /><h2>Расшифровка</h2>
      <span>Автосубтитры</span></header>
    <div className="transcript-search"><Search size={17} aria-hidden="true" />
      <input type="search" aria-label="Найти в расшифровке" placeholder="Найти фразу в видео" value={query} onChange={e => setQuery(e.target.value)} />
    </div>
    <div className="transcript-list">
      {rows.map(({cue, parts}) => <button type="button" key={cue.start + cue.text}
        aria-current={current >= cue.start && current < cue.end ? "time" : undefined}
        onClick={() => seek(cue.start)}>
        <time>{Math.floor(cue.start / 60)}:{String(Math.floor(cue.start % 60)).padStart(2, "0")}</time>
        <span>{parts.map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : part)}</span>
      </button>)}
      {!rows.length && <p role="status">Фраза не найдена</p>}
    </div>
  </section>;
}
