export const config = { runtime: "edge" };

const TOTAL = 9163074;
const CHUNK = 700000;
const CHUNKS = 14;

function decodeB64(text) {
  const bin = atob(text.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export default async function handler(req) {
  const origin = new URL(req.url).origin;
  let start = 0;
  let end = TOTAL - 1;
  let partial = false;
  const range = req.headers.get("range");
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (m && (m[1] !== "" || m[2] !== "")) {
      if (m[1] === "") {
        const suffix = parseInt(m[2], 10);
        start = Math.max(0, TOTAL - suffix);
      } else {
        start = parseInt(m[1], 10);
        if (m[2] !== "") end = Math.min(TOTAL - 1, parseInt(m[2], 10));
      }
      if (start > end || start >= TOTAL) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${TOTAL}` },
        });
      }
      partial = true;
    }
  }

  const headers = {
    "Content-Type": "audio/mpeg",
    "Content-Length": String(end - start + 1),
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=86400, immutable",
  };
  if (partial) headers["Content-Range"] = `bytes ${start}-${end}/${TOTAL}`;
  if (req.method === "HEAD") {
    return new Response(null, { status: partial ? 206 : 200, headers });
  }

  const firstChunk = Math.floor(start / CHUNK);
  const lastChunk = Math.floor(end / CHUNK);
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for (let c = firstChunk; c <= lastChunk; c++) {
          const name = String(c).padStart(2, "0");
          const res = await fetch(
            `${origin}/the-second-reading-special/data/episode-${name}.b64`
          );
          if (!res.ok) throw new Error(`chunk ${name}: ${res.status}`);
          const bytes = decodeB64(await res.text());
          const chunkStart = c * CHUNK;
          const from = Math.max(0, start - chunkStart);
          const to = Math.min(bytes.length, end - chunkStart + 1);
          controller.enqueue(bytes.subarray(from, to));
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });
  return new Response(stream, { status: partial ? 206 : 200, headers });
}
