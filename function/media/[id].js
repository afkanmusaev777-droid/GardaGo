// Публичная выдача загруженных фото. Адрес содержит случайный код, перебрать его нельзя.
const HEAD = {
  'Cache-Control': 'public, max-age=31536000, immutable',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; sandbox",
};

export async function onRequestGet({ request, env, params, waitUntil }) {
  const id = String(params.id || '');
  if (!/^[0-9a-f]{24}$/.test(id)) return new Response('Not found', { status: 404 });
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const key = new Request(new URL(request.url).origin + '/media/' + id);
  if (cache) { const hit = await cache.match(key); if (hit) return hit; }
  const row = await env.DB.prepare('SELECT content_type, data FROM media WHERE id = ?').bind(id).first();
  if (!row) return new Response('Not found', { status: 404 });
  const bin = atob(row.data), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const res = new Response(bytes, { headers: { ...HEAD, 'Content-Type': row.content_type } });
  if (cache && waitUntil) waitUntil(cache.put(key, res.clone()));
  return res;
}
