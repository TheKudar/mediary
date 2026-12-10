// Run against a disposable instance. Creates two accounts and removes the test video.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {randomUUID} from "node:crypto";

const base = process.env.MEDIARY_URL || "http://127.0.0.1:8098";
const suffix = randomUUID();
function client() {
  let cookie = "";
  return async (path, {method = "GET", body, status = 200, headers = {}} = {}) => {
    const options = {method, headers: {...headers, Cookie: cookie}};
    if (body instanceof FormData) options.body = body;
    else if (typeof body === "string") options.body = body;
    else if (body !== undefined) {
      options.headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }
    const origin = path.startsWith("/auth/") || path === "/logout" ? (process.env.MEDIARY_AUTH_URL || base) : base;
    const response = await fetch(origin + "/api" + path, options);
    const session = response.headers.getSetCookie().find(value => value.startsWith("SESSION="));
    if (session) cookie = session.split(";")[0];
    assert.equal(response.status, status, method + " " + path + " got " + response.status);
    return response;
  };
}
function library() {
  return {clips: [], groups: [], posts: [], visits: [], likes: [], dislikes: [], saved: [],
    follows: [], folderList: [], comments: [], interests: ["природа"], brand: {}};
}
const author = client(), viewer = client(), guest = client();
async function register(call, name) {
  const credentials = {email: name + suffix + "@example.test", password: randomUUID(), name};
  const result = await (await call("/auth/register", {method: "POST", body: credentials})).json();
  await call("/logout", {method:"POST"});
  await call("/auth/login", {method:"POST", body: credentials});
  return result.user;
}
const owner = await register(author, "Author");
const reader = await register(viewer, "Viewer");
assert.equal((await (await author("/state")).json()).user, owner);
const data = new FormData();
const bytes = await readFile(new URL("../../public/catalog/palace.mp4", import.meta.url));
data.append("file", new Blob([bytes], {type:"video/mp4"}), "clip.mp4");
const {id} = await (await author("/media", {method:"POST",body:data})).json();
const doc = library();
const clip = {id, title:"Лесное путешествие", category:"природа", tags:["лес"],
  privacy:"Приватное", invites:[]};
doc.clips.push(clip);
let version = 0;
async function save() {
  const updated = await (await author("/library", {method:"PUT", body:{name:"Author",doc,version}})).json();
  version = updated.version;
}
await save();
await author("/library", {method:"PUT",body:{name:"Author",doc,version:0},status:409});
await viewer("/media/" + id, {status:404});
assert(!(await (await guest("/search?q=" + encodeURIComponent("путешествие"))).json()).includes(id));
clip.privacy = "По приглашению";
clip.invites = [reader];
await save();
await viewer("/media/" + id, {headers:{Range:"bytes=0-15"},status:206});
await guest("/media/" + id + "/captions", {status:404});
const {key} = await (await viewer("/comments/" + id, {method:"POST",body:{text:"Комментарий"}})).json();
const snapshot = await (await author("/state")).json();
assert(snapshot.model.comments.some(comment => comment.key === key));
await viewer("/comments/" + id + "/" + key, {method:"DELETE"});
await viewer("/views/" + id, {method:"POST"});
const stats = await (await author("/stats?video=" + id)).json();
assert.equal(stats[0].views, 1);
clip.privacy = "Публичное";
await save();
assert((await (await guest("/search?q=" + encodeURIComponent("путешествия"))).json()).includes(id));
assert((await (await viewer("/recommendations")).json()).includes(id));
if (process.env.MEDIARY_VERIFY_TRANSLATION === "1") {
  const timing = "00:00:00.000 --> 00:00:02.000";
  await author("/media/" + id + "/captions", {method:"PUT",status:204,
    headers:{"Content-Type":"text/vtt"},body:"WEBVTT\n\n" + timing + "\nДоброе утро\n"});
  let track = "";
  for (let attempt=0; attempt<30 && !track; attempt++) {
    const response = await fetch(base + "/api/media/" + id + "/captions?lang=en");
    assert([200,204].includes(response.status));
    track = await response.text();
    if (!track) await new Promise(resolve => setTimeout(resolve, 2000));
  }
  assert(track.includes(timing) && /morning/i.test(track), "Expected translated English WebVTT with original timing");
  console.log("Passed: Russian WebVTT translated to English by the background worker.");
}
const personal = library();
personal.groups.push({id:randomUUID(),name:"Коллекция",kind:"collections",items:[id],visibility:"Приватный"});
personal.likes.push(reader + ":" + id);
personal.follows.push(reader + ":" + owner);
personal.visits.push({id,time:3,duration:9,date:Date.now()});
await viewer("/library", {method:"PUT",body:{name:"Viewer",version:0,doc:personal}});
await viewer("/live/" + owner + "/chat", {method:"POST",body:{message:"Привет"}});
assert((await (await guest("/live/" + owner + "/chat")).json()).some(message => message.message === "Привет"));
clip.privacy = "Приватное";
await save();
await viewer("/media/" + id, {status:404});
assert(!(await (await viewer("/recommendations")).json()).includes(id));
doc.clips = [];
await save();
await author("/media/" + id, {status:404});
console.log("Passed: authentication, session sharing, upload, version conflict, invitations, range playback, comments, views, search, recommendations, collections, likes, follows, history, chat, revocation and deletion.");
