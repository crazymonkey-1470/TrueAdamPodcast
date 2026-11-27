import { describe, expect, it } from 'vitest';
import { compactKey, guessKeys, normalize } from '../src/game/normalize';

describe('normalize', () => {
  it('lowercases, strips accents and punctuation', () => {
    expect(normalize("Rüppell's Vulture")).toBe('ruppells vulture');
    expect(normalize('Adélie  Penguin!')).toBe('adelie penguin');
    expect(normalize("Black-capped Chickadee")).toBe('black capped chickadee');
    expect(normalize("  'o'o  ")).toBe('oo');
  });
  it('drops leading a/an/the', () => {
    expect(normalize('The Snowy Owl')).toBe('snowy owl');
    expect(normalize('an emu')).toBe('emu');
    expect(normalize('a')).toBe('a');
    expect(normalize('theodore')).toBe('theodore');
  });
  it('treats grey and gray the same', () => {
    expect(normalize('Great Grey Owl')).toBe(normalize('great gray owl'));
    expect(normalize('Greylag Goose')).toBe('graylag goose');
  });
  it('compact keys ignore spaces and hyphens', () => {
    expect(compactKey(normalize('wood-pecker'))).toBe(compactKey(normalize('Woodpecker')));
  });
});

describe('guessKeys plurals', () => {
  const has = (g: string, k: string) => expect(guessKeys(g)).toContain(k);
  it('handles simple plurals', () => {
    has('owls', 'owl');
    has('snowy owls', 'snowyowl');
    has('kiwis', 'kiwi');
    has('finches', 'finch');
    has('thrushes', 'thrush');
    has('cassowaries', 'cassowary');
  });
  it('handles irregular plurals', () => {
    has('geese', 'goose');
    has('Canada geese', 'canadagoose');
  });
  it('handles first-word plurals', () => {
    has('birds of paradise', 'birdofparadise');
  });
  it('keeps singular -s words intact', () => {
    expect(guessKeys('ibis')[0]).toBe('ibis');
    expect(guessKeys('albatross')).not.toContain('albatros');
  });
  it('empty guess yields no keys', () => {
    expect(guessKeys('  !! ')).toEqual([]);
  });
});
