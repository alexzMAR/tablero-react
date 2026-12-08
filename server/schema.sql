CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS boards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Mi tablero',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT NOT NULL,
  board_id UUID NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  title VARCHAR(80) NOT NULL,
  description VARCHAR(300) NOT NULL DEFAULT '',
  priority TEXT NOT NULL CHECK (priority IN ('alta', 'media', 'baja')),
  due_date DATE,
  column_id TEXT NOT NULL CHECK (column_id IN ('todo', 'doing', 'done')),
  position INTEGER NOT NULL CHECK (position >= 0),
  PRIMARY KEY (board_id, id)
);

CREATE INDEX IF NOT EXISTS tasks_board_column_order_idx ON tasks(board_id, column_id, position);
