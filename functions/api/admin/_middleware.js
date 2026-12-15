import { isAdmin, json } from '../../_lib/auth.js';

export async function onRequest(ctx) {
  const path = new URL(ctx.request.url).pathname;
  if (path.endsWith('/login')) return ctx.next();
  if (!(await isAdmin(ctx.request, ctx.env))) return json({ error: 'unauthorized' }, 401);
  return ctx.next();
}
