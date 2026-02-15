const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "https://api.useai.dev";

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${path}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) ?? {}),
  };

  const token =
    typeof window !== "undefined" ? localStorage.getItem("useai_token") : null;
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const body = (await res.json()) as ApiResponse<T>;

  return body;
}
