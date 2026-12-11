export async function onRequestPost({ request, env }) {
  if (!env.DB) return Response.json({error:"Database is not configured"}, {status:503});
  let b;
  try { b = await request.json(); } catch { return Response.json({error:"Invalid JSON"}, {status:400}); }
  const {customerName, phone, address, items, total, paymentMethod} = b || {};
  if (!customerName || !phone || !address || !Array.isArray(items) || !items.length ||
      !Number.isInteger(total) || total < 0 || !["cash","card"].includes(paymentMethod)) {
    return Response.json({error:"Please complete all order fields"}, {status:400});
  }
  const r = await env.DB.prepare(
    "INSERT INTO orders (customer_name,phone,address,items_json,total,payment_method) VALUES (?,?,?,?,?,?)"
  ).bind(customerName,phone,address,JSON.stringify(items),total,paymentMethod).run();
  return Response.json({ok:true,orderId:r.meta.last_row_id},{status:201});
}
export async function onRequestGet({env}) {
  if (!env.DB) return Response.json({error:"Database is not configured"},{status:503});
  const {results} = await env.DB.prepare(
    "SELECT id,customer_name,phone,address,items_json,total,payment_method,status,created_at FROM orders ORDER BY id DESC LIMIT 100"
  ).all();
  return Response.json({orders:results});
}
