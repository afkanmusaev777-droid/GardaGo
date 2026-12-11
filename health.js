export async function onRequestGet() {
  return Response.json({ ok: true, app: "GardaGo", version: "1.0.0" });
}
