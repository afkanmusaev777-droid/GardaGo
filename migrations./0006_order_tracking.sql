CREATE TABLE IF NOT EXISTS order_status_history (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL REFERENCES orders(id), status TEXT NOT NULL, actor TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS idx_hist_order ON order_status_history(order_id);
ALTER TABLE orders ADD COLUMN track_token TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_track ON orders(track_token) WHERE track_token IS NOT NULL;
INSERT INTO order_status_history (order_id, status, actor) SELECT id, status, 'migration' FROM orders;
