import { DurableObject } from "cloudflare:workers";

const headers = {
  "Access-Control-Allow-Origin": "*", // credentialless WebView requests, including file://
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, X-Rift-Client",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff"
};
function reply(data, status = 200) { return Response.json(data, { headers, status }); }
const unauthorized = () => reply({ error: "Invalid or expired pilot key" }, 401);
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
async function digest(key) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key))));
}
export async function accountRequest(req, env) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  const action = new URL(req.url).pathname.split("/").pop();
  if (req.method !== "POST" || !["signup","login","me","logout"].includes(action))
    return reply({ error: "Unknown account action" }, 404);
  if (req.headers.get("X-Rift-Client") !== "36" || req.body !== null && req.headers.get("Content-Length") !== "0")
    return reply({ error: "Use the game client without a request body" }, 400);
  const ip = req.headers.get("CF-Connecting-IP") || "local";
  if (!(await env.AUTH_LIMIT.limit({ key: ip })).success) return reply({error:"Try again in one minute"},429);
  const auth = req.headers.get("Authorization") || "";
  if (action !== "signup" && !/^Bearer [a-f0-9]{64}$/.test(auth)) return unauthorized();
  const stub = env.ACCOUNTS.get(env.ACCOUNTS.idFromName("pilots-v1"));
  return stub.fetch("https://accounts.internal/" + action, { method:"POST", headers:{ Authorization:auth } });
}

export class Accounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS pilots (id TEXT PRIMARY KEY, verifier TEXT UNIQUE NOT NULL, mirrored INTEGER NOT NULL DEFAULT 0, nonce TEXT, ciphertext TEXT)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS dirty ON pilots(mirrored)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, pilot TEXT NOT NULL, expires INTEGER NOT NULL)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS expiry ON sessions(expires)");
  }
  async fetch(req) {
    const action = new URL(req.url).pathname.slice(1);
    const now = Date.now();
    const signup = action === "signup";
    const key = signup ? random() : req.headers.get("Authorization").slice(7);
    const hash = await digest(key);
    this.sql.exec("DELETE FROM sessions WHERE expires<=?", now);
    if (action === "logout") {
      this.sql.exec("DELETE FROM sessions WHERE token=?", hash);
      return reply({ok:true});
    }
    if (action === "me") {
      const [row] = this.sql.exec("SELECT pilot AS id, expires FROM sessions WHERE token=? AND expires>?", hash, now);
      return row ? reply(row) : unauthorized();
    }
    if (!signup && action !== "login") return unauthorized();
    const id = signup ? crypto.randomUUID() : this.sql.exec("SELECT id FROM pilots WHERE verifier=?",hash).toArray()[0]?.id;
    if (!id) return unauthorized();
    const session = random(), token = await digest(session), expires = now + 12*3600000;
    this.ctx.storage.transactionSync(() => {
      if (signup) this.sql.exec("INSERT INTO pilots(id,verifier) VALUES(?,?)", id,hash);
      this.sql.exec("INSERT INTO sessions(token,pilot,expires) VALUES(?,?,?)", token,id,expires);
    });
    if (this.env.GITHUB_REGISTRY_TOKEN && this.env.REGISTRY_AES_KEY && !(await this.ctx.storage.getAlarm()))
      await this.ctx.storage.setAlarm(now+30000);
    return reply({id,session,expires,...(signup ? {key} : {})},signup?201:200);
  }
  async alarm() {
    if (!this.env.GITHUB_REGISTRY_TOKEN || !this.env.REGISTRY_AES_KEY) return;
    const batch = this.sql.exec("SELECT id,nonce,ciphertext FROM pilots WHERE mirrored=0 LIMIT 100").toArray();
    if (!batch.length) return;
    try {
      const encrypted = await encryptIds(batch, this.env.REGISTRY_AES_KEY);
      this.ctx.storage.transactionSync(() => {
        for (const row of encrypted) this.sql.exec("UPDATE pilots SET nonce=?,ciphertext=? WHERE id=?", row.nonce,row.ciphertext,row.id);
      });
      await mirror(encrypted, this.env.GITHUB_REGISTRY_TOKEN);
      this.ctx.storage.transactionSync(() => {
        for (const {id} of batch) this.sql.exec("UPDATE pilots SET mirrored=1 WHERE id=?", id);
      });
      if (this.sql.exec("SELECT 1 FROM pilots WHERE mirrored=0 LIMIT 1").toArray().length)
        await this.ctx.storage.setAlarm(Date.now()+30000);
    } catch {
      console.warn("Pilot registry sync failed. Check token, branch and file size.");
      await this.ctx.storage.setAlarm(Date.now()+900000);
    }
  }
}

// Only ciphertext and a per-record random nonce leave the account object.
// Cache each sealed record locally to make repeated writes idempotent.
async function encryptIds(batch, secret) {
  if (!/^[a-f0-9]{64}$/.test(secret)) throw Error("Invalid registry key");
  const raw = Uint8Array.from(secret.match(/../g), pair => parseInt(pair, 16));
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
  const encoder = new TextEncoder();
  const rows = [];
  for (const row of batch) {
    if (row.nonce && row.ciphertext) { rows.push(row); continue; }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = await crypto.subtle.encrypt({ name:"AES-GCM", iv,
      additionalData:encoder.encode("riftline-pilot-v1") }, key, encoder.encode(row.id));
    const nonce = hex(iv), ciphertext = hex(new Uint8Array(sealed));
    rows.push({id:row.id,nonce,ciphertext});
  }
  return rows;
}
async function mirror(batch, token) {
  const url = "https://api.github.com/repos/rishav-84ya/riftline-relay/contents/registry/pilots.sql";
  const branch = "riftline-pilot-registry";
  const options = {headers: {
    "User-Agent":"RiftlineRegistry/1.0", Accept:"application/vnd.github+json",
    Authorization:"Bearer "+token, "Content-Type":"application/json"
  }, redirect:"error"};
  const response = await fetch(url+"?ref="+branch,options);
  if (!response.ok) throw Error("read registry");
  const file = await response.json();
  if (file.encoding !== "base64" || !file.sha) throw Error("bad registry");
  const original = atob(file.content.replace(/\s/g,""));
  let sql = original;
  for (const {nonce,ciphertext} of batch) {
    if (!/^[0-9a-f]{24}$/.test(nonce) || !/^[0-9a-f]{104}$/.test(ciphertext)) throw Error("bad encrypted row");
    const stmt = "INSERT OR IGNORE INTO pilot_registry(nonce,ciphertext) VALUES ('"+nonce+"','"+ciphertext+"');";
    if (!sql.includes(stmt)) sql += "\n"+stmt;
  }
  if (sql === original) return;
  if (sql.length > 950000) throw Error("rotate registry");
  const result = await fetch(url, {...options,method:"PUT",body:JSON.stringify({
    message:"Sync encrypted pilot registry [skip ci]",branch,sha:file.sha,content:btoa(sql+"\n")
  })});
  if (!result.ok) throw Error("write registry");
}
