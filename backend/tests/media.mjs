// Requires an MP4 with audible Russian speech and the processing workers.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";

const fixture = process.argv[2];
if (!fixture) throw Error("Usage: node backend/tests/media.mjs speech.mp4");
const api = (process.env.MEDIARY_URL || "http://127.0.0.1:8098") + "/api";
const register = await fetch(api + "/auth/register", {method:"POST", headers:{"Content-Type":"application/json"},
  body:JSON.stringify({name:"Media test", email:randomUUID()+"@example.test",password:randomUUID()})});
assert.equal(register.status, 200);
const {user} = await register.json();
const cookie = register.headers.getSetCookie()[0].split(";")[0];
async function call(path, options={}) {
  const response = await fetch(api + path, {...options,headers:{Cookie:cookie,...options.headers}});
  assert(response.ok, path + " HTTP " + response.status);
  return response;
}
if (process.env.MEDIARY_RTMP && process.env.MEDIARY_HLS) {
  const key = await (await call("/live/key")).text();
  const ffmpeg = spawn(process.env.FFMPEG || "ffmpeg", ["-nostdin","-v","error","-re","-stream_loop","-1","-i",fixture,
    "-c","copy","-f","flv",process.env.MEDIARY_RTMP + "/" + user + "?key=" + key], {stdio:"ignore"});
  try {
    let playlist = "";
    for (let i=0; i<20 && !playlist.startsWith("#EXTM3U"); i++) {
      await delay(1000);
      const response = await fetch(process.env.MEDIARY_HLS + "/" + user + "/index.m3u8");
      if (response.ok) playlist = await response.text();
    }
    assert(playlist.startsWith("#EXTM3U"));
    console.log("Passed: authenticated RTMP publishing and HLS playlist.");
  } finally { ffmpeg.kill(); }
}
const data = new FormData();
data.append("file",new Blob([await readFile(fixture)], {type:"video/mp4"}),"speech.mp4");
const {id} = await (await call("/media",{method:"POST",body:data})).json();
const clip = {id,title:"Тест речи",privacy:"Публичное",category:"Аудио",tags:[],invites:[]};
const doc = {clips:[clip], groups:[], posts:[], visits:[], likes:[],dislikes:[],saved:[],follows:[],
  folderList:[],comments:[],interests:[],brand:{}};
async function publish(version) {
  await call("/library",{method:"PUT", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({name:"Media test",version,doc})});
}
await publish(0);
try {
  let ready = false;
  for (let i=0; i<90 && !ready; i++) {
    await delay(2000);
    const [ru,en,video] = await Promise.all([
      call("/media/"+id+"/captions?lang=ru").then(r => r.text()),
      call("/media/"+id+"/captions?lang=en").then(r => r.text()),
      fetch(api+"/media/"+id+"?quality=480",{headers:{Range:"bytes=0-15"}})
    ]);
    ready = video.status===206 && ru.startsWith("WEBVTT") && en.startsWith("WEBVTT") &&
      ru.includes("-->") && /[а-я]/i.test(ru) && /[a-z]{2}/i.test(en.replace("WEBVTT",""));
    if (ready) assert.deepEqual(ru.split("\n").filter(s=>s.includes("-->")),en.split("\n").filter(s=>s.includes("-->")));
  }
  assert(ready, "No translated track or 480p rendition within three minutes");
  console.log("Passed: actual upload -> reduced rendition + Russian recognition + English translation with preserved cue times.");
} finally {
  doc.clips=[];
  await publish(1);
}
