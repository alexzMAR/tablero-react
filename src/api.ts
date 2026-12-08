import type { BoardState } from "./types";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(body.error || "No se pudo completar la solicitud.", response.status);
  }
  return body as T;
}

export async function authenticate(
  mode: "login" | "register",
  email: string,
  password: string,
): Promise<{ token: string; email: string }> {
  return request(`/api/auth/${mode}`, {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function getBoard(token: string): Promise<BoardState> {
  const result = await request<{ board: BoardState }>("/api/board", {
    headers: { Authorization: `Bearer ${token}` },
  });
  return result.board;
}

export async function saveBoard(token: string, board: BoardState): Promise<void> {
  await request("/api/board", {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ board }),
  });
}
