import { describe, expect, it } from 'vitest'
import type { Product } from '@/types'
import { loadFavorites, parseFavorites, saveFavorites, sortFavoritesFirst, toggleFavorite } from './favorites'

const product = (id: number): Product => ({
  id,
  name: `P${id}`,
  price: '1.00',
  category: 1,
  is_active: true,
})

describe('toggleFavorite', () => {
  it('adds a missing id', () => {
    expect(toggleFavorite([1], 2)).toEqual([1, 2])
  })
  it('removes an existing id without mutating the input', () => {
    const ids = [1, 2, 3]
    expect(toggleFavorite(ids, 2)).toEqual([1, 3])
    expect(ids).toEqual([1, 2, 3])
  })
})

describe('sortFavoritesFirst', () => {
  const products = [product(1), product(2), product(3), product(4)]
  it('puts favourites first and preserves order within groups', () => {
    expect(sortFavoritesFirst(products, [4, 2]).map((p) => p.id)).toEqual([2, 4, 1, 3])
  })
  it('returns the list unchanged when there are no favourites', () => {
    expect(sortFavoritesFirst(products, [])).toBe(products)
  })
  it('ignores favourite ids that are not in the list', () => {
    expect(sortFavoritesFirst(products, [99]).map((p) => p.id)).toEqual([1, 2, 3, 4])
  })
})

describe('parseFavorites', () => {
  it('handles null, invalid JSON and wrong shapes', () => {
    expect(parseFavorites(null)).toEqual([])
    expect(parseFavorites('{oops')).toEqual([])
    expect(parseFavorites('{"a":1}')).toEqual([])
  })
  it('keeps only integer ids', () => {
    expect(parseFavorites('[1,"2",3.5,4,null]')).toEqual([1, 4])
  })
})

describe('storage helpers', () => {
  it('round-trips through a storage object', () => {
    const data: Record<string, string> = {}
    const storage = {
      getItem: (k: string) => data[k] ?? null,
      setItem: (k: string, v: string) => { data[k] = v },
    }
    saveFavorites([5, 7], storage)
    expect(loadFavorites(storage)).toEqual([5, 7])
  })
  it('does not throw when storage fails', () => {
    const broken = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('quota') } }
    expect(() => saveFavorites([1], broken)).not.toThrow()
    expect(loadFavorites(broken)).toEqual([])
  })
})
