import type { Task, TaskPayload } from "./types";

const API_URL = import.meta.env.VITE_API_URL || "/api";

export function getAccessToken(): string | null {
  return localStorage.getItem("access_token");
}

export function setTokens(access: string, refresh: string) {
  localStorage.setItem("access_token", access);
  localStorage.setItem("refresh_token", refresh);
}

export function clearTokens() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
}

async function refreshAccessToken(): Promise<string | null> {
  const refresh = localStorage.getItem("refresh_token");
  if (!refresh) return null;

  const res = await fetch(`${API_URL}/auth/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });

  if (!res.ok) {
    clearTokens();
    return null;
  }

  const data = await res.json();
  localStorage.setItem("access_token", data.access);
  return data.access;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let token = getAccessToken();

  const makeFetch = (authToken: string | null) =>
    fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...options.headers,
      },
    });

  let res = await makeFetch(token);

  if (res.status === 401 && token) {
    token = await refreshAccessToken();
    if (token) {
      res = await makeFetch(token);
    }
  }

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    const message = errData.detail || Object.values(errData).flat().join(" ");
    throw new Error(message || "Ошибка запроса");
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  login: (username: string, password: string) =>
    request<{ access: string; refresh: string }>("/auth/login/", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),

  register: (username: string, email: string, password: string) =>
    request("/auth/register/", {
      method: "POST",
      body: JSON.stringify({ username, email, password }),
    }),

  getTasks: () => request<Task[]>("/tasks/"),

  createTask: (payload: TaskPayload) =>
    request<Task>("/tasks/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateTask: (id: number, payload: Partial<TaskPayload>) =>
    request<Task>(`/tasks/${id}/`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteTask: (id: number) =>
    request<void>(`/tasks/${id}/`, {
      method: "DELETE",
    }),
};
