// Node runtime (not edge): buffered body so Content-Length is preserved.
export default async function handler(req, res) {
  try {
    const host = req.headers.host;
    const r = await fetch(`https://${host}/the-second-reading-special/data/cover.b64`);
    if (!r.ok) { res.statusCode = 404; return res.end("Not found"); }
    const bytes = Buffer.from((await r.text()).trim(), "base64");
    res.statusCode = 200;
    res.setHeader("Content-Type", "image/jpeg");
    res.setHeader("Content-Length", String(bytes.length));
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.setHeader("CDN-Cache-Control", "no-store");
    if (req.method === "HEAD") return res.end();
    return res.end(bytes);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader("Content-Length", "0");
    return res.end();
  }
}
