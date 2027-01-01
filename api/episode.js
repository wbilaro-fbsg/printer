// Node runtime (not edge): buffered body so Content-Length is preserved for AVPlayer.
const EPISODES = {"exodus-9-14":{"total":6598365,"prefix":"exodus-9-14"},"exodus-3-8":{"total":7323693,"prefix":"exodus-3-8"},"genesis-47-50-exodus-1-2":{"total":6946605,"prefix":"genesis-47-50-exodus-1-2"},"genesis-42-46":{"total":6870875,"prefix":"genesis-42-46"},"genesis-37-41":{"total":6543195,"prefix":"genesis-37-41"},"genesis-32-36":{"total":6656685,"prefix":"genesis-32-36"},"genesis-27-31":{"total":6685101,"prefix":"genesis-27-31"},"genesis-22-26":{"total":6973869,"prefix":"genesis-22-26"},"genesis-17-21":{"total":7308478,"prefix":"genesis-17-21"},"genesis-12-16":{"total":6404432,"prefix":"genesis-12-16"},"genesis-7-11-job-1":{"total":6811106,"prefix":"genesis-7-11-job-1"},"genesis-1-6":{"total":6638180,"prefix":"genesis-1-6"},"preview":{"total":6586494,"prefix":"preview"}};
const CHUNK = 700000;
async function fetchChunk(origin, prefix, c) {
  const name = String(c).padStart(2, "0");
  const r = await fetch(`${origin}/the-second-reading-special/data/${prefix}-${name}.b64`);
  if (!r.ok) throw new Error(`chunk ${name}: ${r.status}`);
  return Buffer.from((await r.text()).trim(), "base64");
}
export default async function handler(req, res) {
  try {
    const host = req.headers.host;
    const url = new URL(req.url, `https://${host}`);
    const slug = url.searchParams.get("slug");
    const ep = EPISODES[slug];
    if (!ep) { res.statusCode = 404; return res.end("Not found"); }
    const TOTAL = ep.total;
    let start = 0, end = TOTAL - 1, partial = false;
    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
      if (m && (m[1] !== "" || m[2] !== "")) {
        if (m[1] === "") start = Math.max(0, TOTAL - parseInt(m[2], 10));
        else { start = parseInt(m[1], 10); if (m[2] !== "") end = Math.min(TOTAL - 1, parseInt(m[2], 10)); }
        if (start > end || start >= TOTAL) {
          res.statusCode = 416;
          res.setHeader("Content-Range", `bytes */${TOTAL}`);
          res.setHeader("Content-Length", "0");
          return res.end();
        }
        partial = true;
      }
    }
    const length = end - start + 1;
    res.statusCode = partial ? 206 : 200;
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Content-Length", String(length));
    res.setHeader("Accept-Ranges", "bytes");
    if (partial) res.setHeader("Content-Range", `bytes ${start}-${end}/${TOTAL}`);
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.setHeader("CDN-Cache-Control", "no-store");
    if (req.method === "HEAD") return res.end();
    const origin = `https://${host}`;
    const first = Math.floor(start / CHUNK), last = Math.floor(end / CHUNK);
    const idx = []; for (let c = first; c <= last; c++) idx.push(c);
    const parts = await Promise.all(idx.map(c => fetchChunk(origin, ep.prefix, c)));
    const out = Buffer.alloc(length);
    let offset = 0;
    parts.forEach((bytes, i) => {
      const cs = idx[i] * CHUNK;
      const from = Math.max(0, start - cs);
      const to = Math.min(bytes.length, end - cs + 1);
      bytes.copy(out, offset, from, to);
      offset += to - from;
    });
    return res.end(out);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader("Content-Length", "0");
    return res.end();
  }
}
