import { useEffect, useReducer, useRef, useState } from "react";
import { ApiError, getBoard, saveBoard } from "./api";
import { AuthForm } from "./components/AuthForm";
import { Board } from "./components/Board";
import { TaskDialog, type Editing } from "./components/TaskDialog";
import { boardReducer, initialState } from "./store/boardReducer";
import type { Priority, Task } from "./types";

const TOKEN_KEY = "tablero-react:token";

export default function App() {
  const [state, dispatch] = useReducer(boardReducer, initialState);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [email, setEmail] = useState(() => localStorage.getItem("tablero-react:email") || "");
  const [boardReady, setBoardReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [apiError, setApiError] = useState("");
  const [query, setQuery] = useState("");
  const [priority, setPriority] = useState<"" | Priority>("");
  const [editing, setEditing] = useState<Editing>(null);
  const [theme, setTheme] = useState<"light" | "dark" | undefined>(undefined);
  const saveQueue = useRef(Promise.resolve());

  useEffect(() => {
    if (!token) {
      setBoardReady(false);
      setLoading(false);
      return;
    }
    let active = true;
    setBoardReady(false);
    setLoading(true);
    setApiError("");
    getBoard(token)
      .then((board) => {
        if (active) {
          dispatch({ type: "replace", state: board });
          setBoardReady(true);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem("tablero-react:email");
          setToken(null);
          setEmail("");
          setApiError("Tu sesión expiró. Inicia sesión nuevamente.");
        } else {
          setApiError(error instanceof Error ? error.message : "No se pudo cargar el tablero.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, loadAttempt]);

  useEffect(() => {
    if (!token || !boardReady) return;
    saveQueue.current = saveQueue.current.then(async () => {
      try {
        await saveBoard(token, state);
        setApiError("");
      } catch (error) {
        setApiError(error instanceof Error ? error.message : "No se pudo guardar el tablero.");
      }
    });
  }, [state, token, boardReady]);

  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme;
  }, [theme]);

  const q = query.trim().toLowerCase();
  const filtering = q !== "" || priority !== "";
  const matches = (t: Task) =>
    (!priority || t.priority === priority) && (`${t.title} ${t.description}`).toLowerCase().includes(q);

  const save = (data: Omit<Task, "id">, id?: string) => {
    if (id) dispatch({ type: "update", task: { id, ...data } });
    else dispatch({ type: "add", task: { id: crypto.randomUUID(), ...data } });
    setEditing(null);
  };

  const signOut = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem("tablero-react:email");
    setToken(null);
    setEmail("");
    setApiError("");
    setEditing(null);
  };

  const remove = (id: string) => {
    if (confirm("¿Eliminar esta tarea?")) dispatch({ type: "delete", id });
  };

  const toggleTheme = () => {
    const dark = theme ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    setTheme(dark ? "light" : "dark");
  };

  if (token && !boardReady) {
    return (
      <main className="loading-state">
        {loading && <p role="status">Cargando tablero...</p>}
        {apiError && (
          <>
            <p className="error" role="alert">{apiError}</p>
            <button onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Reintentar</button>
          </>
        )}
        <button onClick={signOut}>Cerrar sesión</button>
      </main>
    );
  }

  if (!token) {
    return (
      <>
        {apiError && <p className="auth-notice" role="alert">{apiError}</p>}
        <AuthForm
          onAuthenticated={(newToken, accountEmail) => {
            localStorage.setItem(TOKEN_KEY, newToken);
            localStorage.setItem("tablero-react:email", accountEmail);
            setBoardReady(false);
            setEmail(accountEmail);
            setToken(newToken);
          }}
        />
      </>
    );
  }

  return (
    <>
      <header>
        <h1>Tablero</h1>
        <div className="tools">
          <span className="account-email">{email}</span>
          <input className="f search" type="search" placeholder="Buscar tareas" aria-label="Buscar tareas" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select className="f search" aria-label="Filtrar por prioridad" value={priority} onChange={(e) => setPriority(e.target.value as "" | Priority)}>
            <option value="">Todas las prioridades</option>
            <option value="alta">alta</option>
            <option value="media">media</option>
            <option value="baja">baja</option>
          </select>
          <button onClick={toggleTheme}>Tema</button>
          <button className="primary" onClick={() => setEditing("new")}>Nueva tarea</button>
          <button onClick={signOut}>Cerrar sesión</button>
        </div>
      </header>
      {apiError && <p className="error-banner" role="alert">{apiError}</p>}
      {filtering && <p className="hint">Hay un filtro activo: el arrastre está desactivado.</p>}
      <Board state={state} dispatch={dispatch} filtering={filtering} matches={matches} onEdit={setEditing} onDelete={remove} />
      <TaskDialog editing={editing} onSave={save} onClose={() => setEditing(null)} />
    </>
  );
}
