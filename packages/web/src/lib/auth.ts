export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("useai_token");
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("useai_token", token);
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("useai_token");
}

export function isAuthenticated(): boolean {
  return getToken() !== null;
}
