import pg from "pg";
import webpush from "web-push";
import { setTimeout as sleep } from "node:timers/promises";

const db = new pg.Pool({ max: 3 });
db.on("error", () => console.warn("Push storage connection interrupted"));
const keys = webpush.generateVAPIDKeys();
await db.query(
  "insert into push_identity(public_key, private_key) values($1,$2) on conflict do nothing",
  [keys.publicKey, keys.privateKey],
);
const {
  rows: [identity],
} = await db.query("select public_key,private_key from push_identity");
webpush.setVapidDetails(process.env.VAPID_SUBJECT, identity.public_key, identity.private_key);

async function deliver(row) {
  const { endpoint, p256dh, auth, notice_id, device_id } = row;
  const job = [notice_id, device_id];
  try {
    const url = new URL(endpoint);
    if (
      url.protocol !== "https:" ||
      url.port ||
      url.username ||
      url.password ||
      !/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(
        url.hostname,
      )
    ) {
      throw Object.assign(new Error("Unsupported endpoint"), { statusCode: 400 });
    }
    const route = row.video
      ? "video=" + row.video
      : row.kind === "live"
        ? "live=" + row.actor
        : "channel=" + row.actor;
    const payload = JSON.stringify({
      id: notice_id,
      message: row.message,
      route,
      silent: !row.sound,
    });
    await webpush.sendNotification({ endpoint, keys: { p256dh, auth } }, payload, {
      TTL: row.kind === "live" ? 120 : 3600,
      timeout: 8000,
    });
  } catch (error) {
    if ([404, 410].includes(error.statusCode)) {
      await db.query("delete from push_device where id=$1", [device_id]);
      return;
    }
    console.warn("Push attempt failed", error.statusCode || "transport");
    if (row.attempts < 5 && error.statusCode !== 400) {
      await db.query(
        "update push_job set due=now()+($3 * interval '1 second') where notice_id=$1 and device_id=$2",
        [...job, 5 ** row.attempts],
      );
      return;
    }
  }
  await db.query("delete from push_job where notice_id=$1 and device_id=$2", job);
}

console.log("Web Push ready");
for (;;) {
  try {
    const { rows } = await db.query(`
      with jobs as (
        select * from push_job where due<=now() order by due limit 12 for update skip locked
      ), claimed as (
        update push_job p set attempts=p.attempts+1,due=now()+interval '45 seconds'
        from jobs j where p.notice_id=j.notice_id and p.device_id=j.device_id returning p.*
      )
      select c.*,d.endpoint,d.p256dh,d.auth,n.kind,n.actor,n.video,n.message,
             coalesce((s.preferences->>'sound')::boolean,true) as sound,
             (n.read_at is null and n.recipient=d.recipient and
              coalesce((s.preferences->>n.kind)::boolean,true) and
              n.created>now()-case when n.kind='live' then interval '2 minutes' else interval '1 hour' end) as valid
      from claimed c join notice n on n.id=c.notice_id join push_device d on d.id=c.device_id
      left join notice_settings s on s.recipient=n.recipient`);
    if (!rows.length) await sleep(1500);
    await Promise.all(
      rows.map((row) =>
        row.valid
          ? deliver(row)
          : db.query("delete from push_job where notice_id=$1 and device_id=$2", [
              row.notice_id,
              row.device_id,
            ]),
      ),
    );
  } catch {
    console.warn("Push queue temporarily unavailable");
    await sleep(5000);
  }
}
