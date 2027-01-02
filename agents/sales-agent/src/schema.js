// Same SQL as schema.sql, as a JS string: a dashboard settings change re-uploads the Worker and can break a .sql text module.
// A test checks that the two stay the same.
export default `-- Orbelis sales agent: leads, their chats, and replies waiting for Shakir.
-- The same file sets up Cloudflare D1 (wrangler d1 execute) and the local SQLite file.

CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,              -- the WhatsApp ID (phone digits with country code)
  phone TEXT NOT NULL,
  profile_name TEXT NOT NULL DEFAULT '',  -- the name on their WhatsApp profile
  name TEXT NOT NULL DEFAULT '',
  business TEXT NOT NULL DEFAULT '',
  business_type TEXT NOT NULL DEFAULT '',
  size TEXT NOT NULL DEFAULT '',
  need TEXT NOT NULL DEFAULT '',
  problem TEXT NOT NULL DEFAULT '',
  timeline TEXT NOT NULL DEFAULT '',
  budget TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  stage TEXT NOT NULL DEFAULT 'new',
  notes TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'whatsapp', -- whatsapp | manual | website
  next_step TEXT NOT NULL DEFAULT '',
  next_due TEXT,                           -- a date, YYYY-MM-DD
  needs_owner INTEGER NOT NULL DEFAULT 0,
  owner_reason TEXT NOT NULL DEFAULT '',
  ai_off INTEGER NOT NULL DEFAULT 0,       -- Shakir switched the assistant off for this chat
  ai_paused_until TEXT,                    -- set when Shakir replies in the chat
  last_in_at TEXT,                         -- last customer message (for the 24-hour rule)
  last_message_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id TEXT NOT NULL REFERENCES leads(id),
  wa_message_id TEXT UNIQUE,
  direction TEXT NOT NULL,          -- in | out
  sender TEXT NOT NULL,             -- customer | assistant | owner
  kind TEXT NOT NULL DEFAULT 'text',
  text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT '',  -- received | sending | sent | delivered | read | failed
  error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_by_lead ON messages(lead_id, id);

CREATE TABLE IF NOT EXISTS drafts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id TEXT NOT NULL REFERENCES leads(id),
  reply TEXT NOT NULL DEFAULT '',
  reasons TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending',  -- pending | sent | skipped | replaced
  created_at TEXT NOT NULL,
  decided_at TEXT
);
CREATE INDEX IF NOT EXISTS drafts_by_lead ON drafts(lead_id, status);

-- Shakir's to-dos, for a lead, a client or nothing in particular.
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id TEXT REFERENCES leads(id),
  client TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL,
  due_date TEXT,                    -- YYYY-MM-DD, or empty for no date
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  done_at TEXT
);
CREATE INDEX IF NOT EXISTS tasks_open ON tasks(done, due_date);

-- Money: quotes made in the quote maker, invoices made from accepted quotes, and payments received.
-- Amounts are whole units of the quote's currency (rupees or dirhams). Items are JSON.
CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number TEXT NOT NULL UNIQUE,      -- Q-2027-001
  lead_id TEXT REFERENCES leads(id),
  client_name TEXT NOT NULL DEFAULT '',
  client_business TEXT NOT NULL DEFAULT '',
  client_phone TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  intro TEXT NOT NULL DEFAULT '',
  items TEXT NOT NULL DEFAULT '[]',  -- [{title, desc, amount}] counted in the total
  extras TEXT NOT NULL DEFAULT '[]', -- [{title, desc, pre, amount, suf}] not in the total (domain, care plan)
  terms TEXT NOT NULL DEFAULT '',    -- one per line
  currency TEXT NOT NULL DEFAULT 'INR',
  valid_days INTEGER NOT NULL DEFAULT 14,
  advance_pct INTEGER NOT NULL DEFAULT 50,
  total INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft', -- draft | sent | accepted | declined
  quote_date TEXT NOT NULL,          -- YYYY-MM-DD
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS quotes_status ON quotes(status);

CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number TEXT NOT NULL UNIQUE,      -- INV-2027-001
  quote_id INTEGER REFERENCES quotes(id),
  lead_id TEXT REFERENCES leads(id),
  client_name TEXT NOT NULL DEFAULT '',
  client_business TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  total INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  issue_date TEXT NOT NULL,
  due_date TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER NOT NULL REFERENCES invoices(id),
  amount INTEGER NOT NULL,
  paid_on TEXT NOT NULL,             -- YYYY-MM-DD
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS payments_by_invoice ON payments(invoice_id);

-- Clients Orbelis already works for. Their money comes from invoices whose client name or business
-- matches, and their tasks from tasks.client.
CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT '',   -- '' (not recorded) | in_progress | live | paused | done
  website TEXT NOT NULL DEFAULT '',
  contact TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  next_step TEXT NOT NULL DEFAULT '',
  next_due TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Sign-in is by one-time code only (no passwords). Codes are stored hashed.
CREATE TABLE IF NOT EXISTS login_codes (
  id TEXT PRIMARY KEY,               -- random; kept in a short-lived cookie between the two steps
  code_hash TEXT NOT NULL,
  real INTEGER NOT NULL DEFAULT 0,   -- 0 when the address was not allowed or sending failed: nothing was sent and it can never succeed
  channel TEXT NOT NULL DEFAULT '',  -- email when a code was sent
  sent_to TEXT NOT NULL DEFAULT '',  -- the allowed address it went to (needed to send a new one)
  tries INTEGER NOT NULL DEFAULT 0,
  resends INTEGER NOT NULL DEFAULT 0, -- times "Send a new code" was used on this sign-in
  used INTEGER NOT NULL DEFAULT 0,
  ip TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

-- Signed-in sessions. The cookie holds a random id; only its keyed hash is kept here,
-- so signing out (or "Sign out everywhere") ends a session for real.
CREATE TABLE IF NOT EXISTS sessions (
  id_hash TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS login_attempts (
  ip TEXT NOT NULL,
  at TEXT NOT NULL
);

-- Settings the Worker makes for itself, such as the random key that signs sign-in sessions
-- when SESSION_SECRET is not set as a secret. Never shown anywhere.
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Website numbers for orbelis.co: daily totals only. No cookies, no visitor id, no IP address.
-- One row per day, site, kind (view | tap), page, where visitors came from and which button.
CREATE TABLE IF NOT EXISTS site_counts (
  day TEXT NOT NULL,
  host TEXT NOT NULL,                -- orbelis.co, or preview for test addresses
  kind TEXT NOT NULL,                -- view | tap
  path TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',   -- direct, internal, google, instagram, ... (site names only)
  label TEXT NOT NULL DEFAULT '',    -- for taps: which WhatsApp button
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, host, kind, path, source, label)
);

-- The Claude connector (OAuth 2.1 with PKCE). Only someone signed in to the inbox with an
-- emailed code can approve it. Codes and tokens are stored as keyed hashes, never as they are.
CREATE TABLE IF NOT EXISTS oauth_clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  redirect_uris TEXT NOT NULL,       -- JSON list
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS oauth_requests (
  id TEXT PRIMARY KEY,               -- one sign-in attempt waiting for Shakir's Allow
  client_id TEXT NOT NULL,
  redirect_uri TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT '',
  code_challenge TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS oauth_grants (
  hash TEXT PRIMARY KEY,             -- keyed hash of a code, access token or refresh token
  kind TEXT NOT NULL,                -- code | access | refresh
  client_id TEXT NOT NULL,
  redirect_uri TEXT NOT NULL DEFAULT '',
  code_challenge TEXT NOT NULL DEFAULT '',
  expires_at TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
`
