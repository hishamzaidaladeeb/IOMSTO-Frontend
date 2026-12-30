/** Runtime configuration for the Backend API. API routes already include their /api prefix. */
const configuredTimeout = Number(import.meta.env.VITE_API_TIMEOUT_MS ?? 30000)

export const appConfig = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, '') ?? '',
  requestTimeoutMs: Number.isFinite(configuredTimeout) && configuredTimeout > 0 ? configuredTimeout : 30000,
} as const
