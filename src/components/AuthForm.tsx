import { useState } from "react";
import { ApiError, authenticate } from "../api";

interface Props {
  onAuthenticated: (token: string, email: string) => void;
}

export function AuthForm({ onAuthenticated }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await authenticate(mode, email, password);
      onAuthenticated(result.token, result.email);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "No se pudo conectar con el servidor.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <h1>Tablero</h1>
        <p>{mode === "login" ? "Inicia sesión para ver tus tareas." : "Crea tu cuenta para empezar."}</p>
        <label htmlFor="email">Correo electrónico</label>
        <input
          id="email"
          className="f"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />
        <label htmlFor="password">Contraseña</label>
        <input
          id="password"
          className="f"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          maxLength={72}
          minLength={8}
          required
        />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary auth-submit" type="submit" disabled={busy}>
          {busy ? "Conectando..." : mode === "login" ? "Iniciar sesión" : "Crear cuenta"}
        </button>
        <button
          className="auth-switch"
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setError("");
          }}
        >
          {mode === "login" ? "¿No tienes cuenta? Regístrate" : "¿Ya tienes cuenta? Inicia sesión"}
        </button>
      </form>
    </main>
  );
}
