import "dotenv/config";
import bcrypt from "bcryptjs";
import cors from "cors";
import express from "express";
import jwt from "jsonwebtoken";
import pg from "pg";

const { Pool } = pg;
const app = express();
const port = Number(process.env.PORT || 3001);
const jwtSecret = process.env.JWT_SECRET;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const columnIds = ["todo", "doing", "done"];
const priorities = ["alta", "media", "baja"];

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL es obligatorio.");
if (!jwtSecret || jwtSecret.length < 32) throw new Error("JWT_SECRET debe tener al menos 32 caracteres.");

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "256kb" }));

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

function createToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, jwtSecret, { expiresIn: "7d" });
}

function requireAuth(req, res, next) {
  const header = req.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Debes iniciar sesión." });
  try {
    req.user = jwt.verify(token, jwtSecret);
    return next();
  } catch {
    return res.status(401).json({ error: "La sesión no es válida o expiró." });
  }
}

function isValidBoard(board) {
  if (!board || typeof board !== "object" || !board.tasks || typeof board.tasks !== "object" || !board.columns) {
    return false;
  }
  const ids = new Set();
  for (const columnId of columnIds) {
    const column = board.columns[columnId];
    if (!Array.isArray(column)) return false;
    for (const id of column) {
      if (typeof id !== "string" || !board.tasks[id] || ids.has(id)) return false;
      ids.add(id);
    }
  }
  const taskIds = Object.keys(board.tasks);
  if (taskIds.length !== ids.size) return false;
  return taskIds.every((id) => {
    const task = board.tasks[id];
    return task && task.id === id && typeof task.title === "string" && task.title.trim().length > 0 &&
      task.title.length <= 80 && typeof task.description === "string" && task.description.length <= 300 &&
      priorities.includes(task.priority) &&
      (task.due === "" || (
        typeof task.due === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(task.due) &&
        !Number.isNaN(new Date(`${task.due}T00:00:00.000Z`).getTime()) &&
        new Date(`${task.due}T00:00:00.000Z`).toISOString().slice(0, 10) === task.due
      ));
  });
}

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.post("/api/auth/register", asyncRoute(async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = req.body.password;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ error: "Ingresa un correo electrónico válido." });
  }
  if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    return res.status(400).json({ error: "La contraseña debe tener entre 8 y 72 caracteres." });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const hash = await bcrypt.hash(password, 12);
    const result = await client.query(
      "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email",
      [email, hash],
    );
    const user = result.rows[0];
    await client.query("INSERT INTO boards (user_id) VALUES ($1)", [user.id]);
    await client.query("COMMIT");
    return res.status(201).json({ token: createToken(user), email: user.email });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") return res.status(409).json({ error: "Ya existe una cuenta con ese correo." });
    throw error;
  } finally {
    client.release();
  }
}));

app.post("/api/auth/login", asyncRoute(async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = req.body.password;
  if (typeof password !== "string" || !email) {
    return res.status(400).json({ error: "Correo y contraseña son obligatorios." });
  }
  const result = await pool.query("SELECT id, email, password_hash FROM users WHERE email = $1", [email]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: "Correo o contraseña incorrectos." });
  }
  return res.json({ token: createToken(user), email: user.email });
}));

app.get("/api/board", requireAuth, asyncRoute(async (req, res) => {
  const boardResult = await pool.query("SELECT id FROM boards WHERE user_id = $1", [req.user.sub]);
  if (!boardResult.rowCount) return res.status(404).json({ error: "No se encontró el tablero de esta cuenta." });
  const rows = await pool.query(
    "SELECT id, title, description, priority, to_char(due_date, 'YYYY-MM-DD') AS due_date, column_id, position FROM tasks WHERE board_id = $1 ORDER BY column_id, position",
    [boardResult.rows[0].id],
  );
  const board = { tasks: {}, columns: { todo: [], doing: [], done: [] } };
  for (const row of rows.rows) {
    board.tasks[row.id] = {
      id: row.id,
      title: row.title,
      description: row.description,
      priority: row.priority,
      due: row.due_date || "",
    };
    board.columns[row.column_id].push(row.id);
  }
  return res.json({ board });
}));

app.put("/api/board", requireAuth, asyncRoute(async (req, res) => {
  const board = req.body.board;
  if (!isValidBoard(board)) return res.status(400).json({ error: "El formato del tablero o sus tareas no es válido." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query("SELECT id FROM boards WHERE user_id = $1 FOR UPDATE", [req.user.sub]);
    if (!result.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "No se encontró el tablero de esta cuenta." });
    }
    const boardId = result.rows[0].id;
    await client.query("DELETE FROM tasks WHERE board_id = $1", [boardId]);
    for (const columnId of columnIds) {
      for (const [position, id] of board.columns[columnId].entries()) {
        const task = board.tasks[id];
        await client.query(
          "INSERT INTO tasks (id, board_id, title, description, priority, due_date, column_id, position) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
          [task.id, boardId, task.title.trim(), task.description, task.priority, task.due || null, columnId, position],
        );
      }
    }
    await client.query("COMMIT");
    return res.json({ saved: true });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}));

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: "Ocurrió un error interno. Inténtalo de nuevo más tarde." });
});

app.listen(port, () => console.log(`API lista en http://localhost:${port}`));
