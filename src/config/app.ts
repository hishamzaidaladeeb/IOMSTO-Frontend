/** Central runtime configuration. The backend owns the actual URL and auth policy. */
export const appConfig = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '',
  apiVersion: import.meta.env.VITE_API_VERSION as string | undefined,
  requestTimeoutMs: Number(import.meta.env.VITE_API_TIMEOUT_MS ?? 30000),
} as const
