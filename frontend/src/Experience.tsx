import { useState } from "react";

export function Recipients({ accounts, ids, change }: {
  accounts: { id: string; name: string }[]; ids: string[]; change: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const candidates = accounts.filter((a) => !ids.includes(a.id) && a.name.toLowerCase().includes(query.trim().toLowerCase()));
  return <fieldset><legend>Кто может смотреть</legend><div className="tools">
    {accounts.filter((a) => ids.includes(a.id)).map((a) => <button key={a.id} type="button" aria-label={"Убрать " + a.name} onClick={() => change(ids.filter(id => id !== a.id))}>{a.name} ×</button>)}
    {ids.map(id => <input type="hidden" key={id} name="invites" value={id} />)}
  </div><input type="search" aria-label="Найти пользователя" placeholder="Найти пользователя по имени" value={query} onChange={e => setQuery(e.target.value)} />
    <div className="recipient-options">{candidates.map(a => <button key={a.id} type="button" onClick={() => { change([...ids, a.id]); setQuery(""); }}>{a.name}</button>)}
    {!candidates.length && <small>Нет подходящих пользователей</small>}</div></fieldset>;
}
export function Highlight({ text, query }: { text: string; query: string }) {
  const index = text.toLowerCase().indexOf(query.toLowerCase());
  if (!query || index < 0) return <>{text}</>;
  return <>{text.slice(0,index)}<mark>{text.slice(index,index + query.length)}</mark>{text.slice(index + query.length)}</>;
}
export function dayLabel(time: number) {
  const day = new Date(time), today = new Date(), yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (day.toDateString() === today.toDateString()) return "Сегодня";
  if (day.toDateString() === yesterday.toDateString()) return "Вчера";
  return "Ранее";
}
