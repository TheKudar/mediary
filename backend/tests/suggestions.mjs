import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {randomUUID} from "node:crypto";

const api = (process.env.MEDIARY_URL || "http://127.0.0.1:8098") + "/api";
const registration = await fetch(api + "/auth/register", {
  method: "POST",
  headers: {"Content-Type":"application/json"},
  body: JSON.stringify({name:"Author",email:randomUUID()+"@example.test",password:randomUUID()})
});
assert.equal(registration.status, 200);
const cookie = registration.headers.getSetCookie()[0].split(";")[0];
const data = new FormData();
data.append("file", new Blob([await readFile(new URL("../../public/catalog/palace.mp4", import.meta.url))],
  {type:"video/mp4"}), "clip.mp4");
const upload = await fetch(api+"/media",{method:"POST", headers:{Cookie:cookie},body:data});
assert.equal(upload.status,200);
const {id} = await upload.json();
const media = api + "/media/" + id;
assert.equal((await fetch(media)).status,404);
assert.equal((await fetch(media+"/suggestions",{method:"POST"})).status,401);
const transcript = "WEBVTT\n\n00:00:00.000 --> 00:00:12.000\nАвтор объясняет, как вырастить томаты в теплице. Рассаду нужно регулярно поливать и проветривать теплицу, чтобы растения не перегревались.";
assert.equal((await fetch(media+"/captions",{method:"PUT",headers:{Cookie:cookie,"Content-Type":"text/vtt"},body:transcript})).status,204);
const result = await fetch(media+"/suggestions",{method:"POST",headers:{Cookie:cookie}});
assert.equal(result.status,200);
const suggestions = await result.json();
assert(suggestions.description.length && suggestions.topics.length && suggestions.tags.length);
assert(/[А-Яа-яЁё]/.test(suggestions.description));
assert(suggestions.topics.some(topic => /[А-Яа-яЁё]/.test(topic)));
assert(suggestions.tags.some(tag => /[А-Яа-яЁё]/.test(tag)));
console.log(suggestions);
assert.equal((await fetch(media)).status,404);
const clip = {id,title:"Томаты",category:"Сад",privacy:"Публичное",invites:[],
  description:"Описание автора",topics:["Выращивание томатов"],tags:["теплица"]};
const doc = {clips:[clip],groups:[],posts:[],visits:[],likes:[],dislikes:[],saved:[],follows:[],
  folderList:[],comments:[],interests:[],brand:{}};
async function save(version) {
  const response = await fetch(api+"/library",{method:"PUT",headers:{Cookie:cookie,"Content-Type":"application/json"},
    body:JSON.stringify({version,name:"Author",doc})});
  assert.equal(response.status,200);
}
await save(0);
try {
  const state = await (await fetch(api+"/state")).json();
  const published = state.model.clips.find(item => item.id === id);
  for (const field of ["description","topics","tags"]) assert.deepEqual(published[field],clip[field]);
} finally {
  doc.clips = [];
  await save(1);
}
