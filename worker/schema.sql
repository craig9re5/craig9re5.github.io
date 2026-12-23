-- Cloudflare D1 schema for privacy-friendly daily aggregated blog analytics
-- Stores zero cookies, zero raw IP addresses, and zero raw User-Agent strings.

CREATE TABLE IF NOT EXISTS daily_page_views (
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  uniques INTEGER NOT NULL DEFAULT 0,
  unlocks INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, path)
);

CREATE TABLE IF NOT EXISTS daily_referrers (
  day TEXT NOT NULL,
  domain TEXT NOT NULL,
  visits INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, domain)
);

CREATE TABLE IF NOT EXISTS daily_devices (
  day TEXT NOT NULL,
  device TEXT NOT NULL,
  visits INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, device)
);

-- Ephemeral salted hashes for same-day UV deduplication only (pruned automatically)
CREATE TABLE IF NOT EXISTS daily_visitor_hashes (
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  PRIMARY KEY (day, path, visitor_hash)
);

CREATE INDEX IF NOT EXISTS idx_daily_page_views_day ON daily_page_views(day);
CREATE INDEX IF NOT EXISTS idx_daily_referrers_day ON daily_referrers(day);
CREATE INDEX IF NOT EXISTS idx_daily_devices_day ON daily_devices(day);
