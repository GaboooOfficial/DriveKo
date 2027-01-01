// Every call to the backend goes through this file.

export type User = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
};

export type StoredFile = {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
};

type Session = { accessToken: string; expiresAt: string; user: User };

export const MAX_FILE_SIZE = 100 * 1024 * 1024; // Same limit as the backend.

export class ApiError extends Error {
  status: number;
  /** Messages for single form fields, such as { email: "..." }. */
  fields: Record<string, string>;

  constructor(
    status: number,
    message: string,
    fields: Record<string, string> = {},
  ) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "Something went wrong. Please try again.";
}

// ---- Session ----

// Kept in memory only. After a page refresh, the HttpOnly cookie is used to get a new one.
let accessToken: string | null = null;
let onUserChange: (user: User | null) => void = () => {};

/** Lets the app know when the user logs in, logs out or is logged out by the backend. */
export function watchUser(callback: (user: User | null) => void) {
  onUserChange = callback;
}

function setSession(session: Session | null) {
  accessToken = session?.accessToken ?? null;
  onUserChange(session?.user ?? null);
}

let refreshing: Promise<boolean> | null = null;

/** Gets a new access token. Returns false if the user has to log in again. */
export function refreshSession(): Promise<boolean> {
  // Each refresh token works once, so requests that fail together share one refresh,
  // and the lock makes other tabs wait for their turn.
  refreshing ??= navigator.locks
    .request("driveko-refresh", async () => {
      const response = await send("POST", "/api/auth/refresh");
      if (response.status === 401) {
        setSession(null);
        return false;
      }
      setSession(await read<Session>(response));
      return true;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

// ---- Requests ----

async function send(
  method: string,
  path: string,
  body?: unknown,
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  try {
    return await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      0,
      "Can't reach the server. Check your connection and try again.",
    );
  }
}

async function read<T>(response: Response): Promise<T> {
  if (!response.ok) throw await toApiError(response);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

async function toApiError(response: Response): Promise<ApiError> {
  // Errors from the backend are JSON. Errors from a server in between may not be.
  const problem = await response.json().catch(() => null);
  const fields: Record<string, string> = {};
  for (const [name, messages] of Object.entries<string[]>(
    problem?.errors ?? {},
  )) {
    fields[name.charAt(0).toLowerCase() + name.slice(1)] = messages[0];
  }

  let message: string = problem?.detail;
  if (!message && response.status === 429)
    message = "Too many tries. Wait a minute, then try again.";
  if (!message && Object.keys(fields).length > 0)
    message = Object.values(fields).join(" ");
  if (!message && response.status >= 500)
    message = "The server isn't responding. Please try again soon.";
  return new ApiError(
    response.status,
    message || "Something went wrong. Please try again.",
    fields,
  );
}

/** A request that needs a login. If the access token has expired, it gets a new one and tries again. */
async function authorized<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const usedToken = accessToken;
  let response = await send(method, path, body);
  if (response.status === 401) {
    // Another request may have refreshed the token already.
    const loggedIn =
      (accessToken && accessToken !== usedToken) || (await refreshSession());
    if (loggedIn) response = await send(method, path, body);
  }
  return read<T>(response);
}

// ---- Auth ----

export async function login(email: string, password: string) {
  setSession(
    await read<Session>(
      await send("POST", "/api/auth/login", { email, password }),
    ),
  );
}

export async function register(details: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}) {
  await read<User>(await send("POST", "/api/auth/register", details));
}

export async function logout() {
  await read<void>(await send("POST", "/api/auth/logout"));
  setSession(null);
}

export async function forgotPassword(email: string) {
  await read<unknown>(
    await send("POST", "/api/auth/forgot-password", { email }),
  );
}

export async function resetPassword(token: string, newPassword: string) {
  await read<void>(
    await send("POST", "/api/auth/reset-password", { token, newPassword }),
  );
  setSession(null); // The backend logs the user out everywhere after a reset.
}

// ---- Files ----

export const listFiles = () => authorized<StoredFile[]>("GET", "/api/files");

export const renameFile = (id: string, fileName: string) =>
  authorized<StoredFile>("PATCH", `/api/files/${id}`, { fileName });

export const deleteFile = (id: string) =>
  authorized<void>("DELETE", `/api/files/${id}`);

/** Gets a temporary R2 link that opens the file, or downloads it. */
export async function getFileUrl(
  id: string,
  download: boolean,
): Promise<string> {
  const { url } = await authorized<{ url: string }>(
    "GET",
    `/api/files/${id}/url?download=${download}`,
  );
  return url;
}

const viewUrls = new Map<string, { url: Promise<string>; madeAt: number }>();

/** A link that shows the file. It is reused for 8 minutes, because links stop working after 10. */
export function getViewUrl(id: string): Promise<string> {
  const saved = viewUrls.get(id);
  if (saved && Date.now() - saved.madeAt < 8 * 60 * 1000) return saved.url;
  const url = getFileUrl(id, false);
  viewUrls.set(id, { url, madeAt: Date.now() });
  url.catch(() => viewUrls.delete(id));
  return url;
}

export async function uploadFile(
  file: File,
  onProgress: (percent: number) => void,
): Promise<StoredFile> {
  const contentType = file.type || "application/octet-stream";
  const { uploadId, url } = await authorized<{ uploadId: string; url: string }>(
    "POST",
    "/api/files/upload-url",
    { contentType, sizeBytes: file.size },
  );
  await sendToR2(url, file, contentType, onProgress);
  return authorized<StoredFile>("POST", "/api/files", {
    uploadId,
    fileName: file.name,
  });
}

// fetch can't report upload progress, so this uses XMLHttpRequest.
function sendToR2(
  url: string,
  file: File,
  contentType: string,
  onProgress: (percent: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const fail = () =>
      reject(
        new ApiError(
          0,
          "The upload failed. Check your connection and try again.",
        ),
      );
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", contentType); // Must match the type the link was made for.
    request.upload.onprogress = (event) =>
      onProgress(Math.round((event.loaded / event.total) * 100));
    request.onload = () => (request.status === 200 ? resolve() : fail());
    request.onerror = fail;
    request.send(file);
  });
}
