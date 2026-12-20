const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() ?? ''

export const apiBaseUrl =
  configuredApiBaseUrl
  || (import.meta.env.DEV ? '' : 'https://eoms-backend-2.onrender.com')
