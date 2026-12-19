export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
}

export function isOptionalString(value: unknown): boolean {
  return value === undefined || value === null || typeof value === 'string'
}

export function isOptionalInteger(value: unknown): boolean {
  return value === undefined || value === null || isInteger(value)
}

export function isPage<T>(
  value: unknown,
  isItem: (item: unknown) => item is T,
): value is { items?: T[] | null; page?: number; pageSize?: number; totalCount?: number; totalPages?: number; unreadCount?: number } {
  return isRecord(value)
    && (value.items === undefined || value.items === null || (Array.isArray(value.items) && value.items.every(isItem)))
    && isOptionalInteger(value.page)
    && isOptionalInteger(value.pageSize)
    && isOptionalInteger(value.totalCount)
    && isOptionalInteger(value.totalPages)
    && isOptionalInteger(value.unreadCount)
}
