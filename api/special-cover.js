export const config = { runtime: "edge" };

export default async function handler(req) {
  const origin = new URL(req.url).origin;
  const res = await fetch(
    `${origin}/the-second-reading-special/data/cover.b64`
  );
  if (!res.ok) return new Response("Not found", { status: 404 });
  const bin = atob((await res.text()).trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(req.method === "HEAD" ? null : bytes, {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(bytes.length),
      "Cache-Control": "public, max-age=86400, immutable",
    },
  });
}
