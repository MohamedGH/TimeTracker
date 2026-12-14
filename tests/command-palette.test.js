import { describe, expect, it } from 'vitest';
import {
  filterCommandPaletteItems,
  moveCommandPaletteSelection,
} from '../src/core/command-palette.js';

const items = [
  {
    id: 'timer',
    label: 'Ouvrir Chrono & Saisie',
    description: 'Lancer un chronomètre',
    keywords: 'timer démarrer',
    action: () => {},
  },
  {
    id: 'categories',
    label: 'Ouvrir les catégories',
    description: 'Organiser l’arborescence',
    keywords: 'classement dossiers',
    action: () => {},
  },
  {
    id: 'manual',
    label: 'Saisie manuelle',
    description: 'Créer une entrée sans chronomètre',
    keywords: 'historique durée',
    action: () => {},
  },
  {
    id: 'start-walk',
    label: 'Démarrer · Marche',
    description: 'Personnel / Santé',
    keywords: 'activité lancer chrono',
    action: () => {},
  },
];

describe('command palette search', () => {
  it('matches without case or accent sensitivity', () => {
    expect(filterCommandPaletteItems(items, 'DEMARRER marche').map(item => item.id))
      .toEqual(['start-walk']);
    expect(filterCommandPaletteItems(items, 'categories').map(item => item.id))
      .toEqual(['categories']);
  });

  it('requires every query token to match searchable fields', () => {
    expect(filterCommandPaletteItems(items, 'entrée chronomètre').map(item => item.id))
      .toEqual(['manual']);
    expect(filterCommandPaletteItems(items, 'catégories marche')).toEqual([]);
  });

  it('ranks exact and prefix label matches before broad keyword matches', () => {
    const ranked = filterCommandPaletteItems([
      { ...items[0], id: 'keyword', label: 'Accès rapide', keywords: 'catégories' },
      { ...items[1], id: 'label', label: 'Catégories' },
    ], 'catégories');
    expect(ranked.map(item => item.id)).toEqual(['label', 'keyword']);
  });

  it('respects the result limit and ignores malformed entries', () => {
    expect(filterCommandPaletteItems([...items, null, { label: 'Invalide' }], '', { limit: 2 }))
      .toHaveLength(2);
    expect(filterCommandPaletteItems(items, '', { limit: 0 })).toEqual([]);
  });
});

describe('command palette keyboard selection', () => {
  it('moves down and wraps from the final item to the first', () => {
    expect(moveCommandPaletteSelection(0, 1, 3)).toBe(1);
    expect(moveCommandPaletteSelection(2, 1, 3)).toBe(0);
  });

  it('moves up and wraps from the first item to the final one', () => {
    expect(moveCommandPaletteSelection(0, -1, 3)).toBe(2);
    expect(moveCommandPaletteSelection(2, -1, 3)).toBe(1);
  });

  it('safely handles empty lists and invalid indices', () => {
    expect(moveCommandPaletteSelection(0, 1, 0)).toBe(0);
    expect(moveCommandPaletteSelection(undefined, 1, 2)).toBe(1);
  });
});
