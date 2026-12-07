const BASE_URL = import.meta.env.VITE_API_URL;

let authToken = null;
let unauthorizedHandler = null;

export function setAuthToken(token) {
  authToken = token;
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export async function request(path, { method = "GET", body, signal } = {}) {
  const headers = {};
  const options = { method, signal, headers };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  const sentToken = authToken;
  if (sentToken) {
    headers.Authorization = `Bearer ${sentToken}`;
  }
  const response = await fetch(`${BASE_URL}${path}`, options);
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && sentToken && unauthorizedHandler) {
      unauthorizedHandler();
    }
    throw new ApiError(
      data.error ?? `Request failed with status ${response.status}`,
      response.status,
      data.details ?? [],
    );
  }
  const data = response.status === 204 ? null : await response.json();
  return { data, headers: response.headers };
}
