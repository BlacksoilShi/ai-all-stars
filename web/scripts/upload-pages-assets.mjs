import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".ico": "image/x-icon",
};

function walkDir(dir, baseDir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      walkDir(full, baseDir, out);
    } else {
      const rel = "/" + relative(baseDir, full).replace(/\\/g, "/");
      if (rel === "/_headers" || rel === "/_redirects") continue;
      out.push({ full, rel });
    }
  }
  return out;
}

function cfHash(buf, rel) {
  const b64 = buf.toString("base64");
  const ext = extname(rel).slice(1).toLowerCase();
  return createHash("sha256").update(b64 + ext).digest("hex").slice(0, 32);
}

async function cfFetch(url, jwt, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${jwt}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(`Cloudflare API ${url} failed (${res.status}): ${JSON.stringify(json.errors || json)}`);
  }
  return json.result;
}

async function main() {
  const jwt = process.env.CF_PAGES_UPLOAD_JWT;
  if (!jwt) throw new Error("Missing CF_PAGES_UPLOAD_JWT");

  const distDir = resolve(process.cwd(), "dist");
  const files = walkDir(distDir, distDir);
  const manifest = {};
  const byHash = new Map();

  for (const f of files) {
    const buf = readFileSync(f.full);
    const key = cfHash(buf, f.rel);
    const ext = extname(f.rel).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    manifest[f.rel] = key;
    if (!byHash.has(key)) {
      byHash.set(key, {
        key,
        value: buf.toString("base64"),
        metadata: { contentType },
        base64: true,
      });
    }
  }

  const allHashes = Array.from(byHash.keys());
  const missing = await cfFetch(
    "https://api.cloudflare.com/client/v4/pages/assets/check-missing",
    jwt,
    { hashes: allHashes }
  );

  console.log(`Total files: ${files.length}, unique hashes: ${allHashes.length}, missing: ${missing.length}`);

  const MAX_BATCH_BYTES = 14 * 1024 * 1024;
  let batch = [];
  let batchBytes = 0;

  for (const key of missing) {
    const item = byHash.get(key);
    const size = item.value.length + 256;
    if (batch.length > 0 && (batchBytes + size > MAX_BATCH_BYTES || batch.length >= 200)) {
      await cfFetch("https://api.cloudflare.com/client/v4/pages/assets/upload", jwt, batch);
      console.log(`Uploaded batch of ${batch.length} assets (~${Math.round(batchBytes / 1024)} KB b64)`);
      batch = [];
      batchBytes = 0;
    }
    batch.push(item);
    batchBytes += size;
  }
  if (batch.length > 0) {
    await cfFetch("https://api.cloudflare.com/client/v4/pages/assets/upload", jwt, batch);
    console.log(`Uploaded final batch of ${batch.length} assets (~${Math.round(batchBytes / 1024)} KB b64)`);
  }

  await cfFetch("https://api.cloudflare.com/client/v4/pages/assets/upsert-hashes", jwt, {
    hashes: allHashes,
  });

  writeFileSync("/tmp/cf_pages_manifest.json", JSON.stringify(manifest));
  console.log("Wrote /tmp/cf_pages_manifest.json successfully.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
