import type { Product } from '@/types'

const STORAGE_KEY = 'pos:favorites'

/** Returns a new id list with `id` added, or removed if it was already present. */
export function toggleFavorite(ids: number[], id: number): number[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
}

/** Moves favourite products to the front, keeping relative order inside both groups. */
export function sortFavoritesFirst(products: Product[], ids: number[]): Product[] {
  if (ids.length === 0) return products
  const favs = new Set(ids)
  return [...products.filter((p) => favs.has(p.id)), ...products.filter((p) => !favs.has(p.id))]
}

/** Parses stored favourites, ignoring corrupt data and non-integer entries. */
export function parseFavorites(raw: string | null): number[] {
  if (!raw) return []
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    return value.filter((x): x is number => Number.isInteger(x))
  } catch {
    return []
  }
}

export function loadFavorites(storage: Pick<Storage, 'getItem'> = localStorage): number[] {
  try {
    return parseFavorites(storage.getItem(STORAGE_KEY))
  } catch {
    return []
  }
}

export function saveFavorites(ids: number[], storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // storage may be unavailable (private mode / quota); favourites are a convenience only
  }
}
