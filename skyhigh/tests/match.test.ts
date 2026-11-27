import { describe, expect, it } from 'vitest';
import { buildIndex, matchGuess } from '../src/game/match';
import { compactKey, normalize } from '../src/game/normalize';
import type { Prompt } from '../src/game/types';

const a = (id: string, name: string, aliases: string[] = [], generic = false) => ({
  id, name, aliases, familiarity: 1000, score: 50, generic,
});

const owls: Prompt = {
  id: 'owl', text: 'Name an owl', difficulty: 'medium', categoryWords: ['owl'],
  answers: [
    a('barn', 'Barn Owl'), a('snowy', 'Snowy Owl'), a('elf', 'Elf Owl'),
    a('gg', 'Great Grey Owl'), a('tawny', 'Tawny Owl', ['brown owl']),
    a('morepork', 'Morepork', ['ruru']), a('screech', 'Screech Owl', [], true),
    a('sawwhet', 'Northern Saw-whet Owl', ['saw-whet owl']),
  ],
  rareAvisId: null, mostFamiliarId: null,
};
const known = new Set(['seamonkey', 'barnowl', 'tawnyfrogmouth', 'ruff', 'raven', 'bran'].map((k) => compactKey(normalize(k))));
const idx = buildIndex(owls);
const m = (g: string) => matchGuess(g, idx, known);

describe('exact matching', () => {
  it('matches names and aliases case/punctuation-insensitively', () => {
    expect(m('SNOWY OWL')).toMatchObject({ kind: 'exact', answer: { id: 'snowy' } });
    expect(m('the snowy owls')).toMatchObject({ kind: 'exact', answer: { id: 'snowy' } });
    expect(m('great gray owl')).toMatchObject({ kind: 'exact', answer: { id: 'gg' } });
    expect(m('saw whet owl')).toMatchObject({ kind: 'exact', answer: { id: 'sawwhet' } });
    expect(m('brown owl')).toMatchObject({ kind: 'exact', answer: { id: 'tawny' } });
  });
  it('rejects the category word itself', () => {
    expect(m('owl')).toEqual({ kind: 'too_general' });
    expect(m('Owls')).toEqual({ kind: 'too_general' });
  });
  it('accepts generic group names', () => {
    expect(m('screech owl')).toMatchObject({ kind: 'exact', answer: { id: 'screech' } });
  });
  it('validates length and emptiness', () => {
    expect(m('')).toEqual({ kind: 'invalid', reason: 'empty' });
    expect(m('x'.repeat(61))).toEqual({ kind: 'invalid', reason: 'too_long' });
  });
});

describe('typo tolerance', () => {
  it('allows 1 edit for short keys', () => {
    expect(m('moreprk')).toMatchObject({ kind: 'typo', answer: { id: 'morepork' } });
  });
  it('allows 2 edits for long keys', () => {
    expect(m('snowey owll')).toMatchObject({ kind: 'typo', answer: { id: 'snowy' } });
    expect(m('tawney owll')).toMatchObject({ kind: 'typo', answer: { id: 'tawny' } });
  });
  it('allows transpositions', () => {
    expect(m('snowy olw')).toMatchObject({ kind: 'typo', answer: { id: 'snowy' } });
  });
  it('rejects more than the allowed edits', () => {
    expect(m('snaky owel')).toMatchObject({ kind: 'invalid' });
    expect(m('rur')).toMatchObject({ kind: 'invalid' }); // too short to typo-match
  });
  it('never corrects a guess that is another known term (sea-monkey guard)', () => {
    expect(m('raven')).toMatchObject({ kind: 'invalid', reason: 'not_on_list' });
    expect(m('ruff')).toMatchObject({ kind: 'invalid', reason: 'not_on_list' }); // 1 edit from "ruru"
  });
  it('requires a unique closest answer', () => {
    // "elf owl" vs "elk owl" vs... build an ambiguous pair
    const p: Prompt = { ...owls, answers: [a('x', 'Abcdef Owl'), a('y', 'Abcdeg Owl')] };
    expect(matchGuess('abcdeh owl', buildIndex(p), new Set())).toMatchObject({ kind: 'invalid' });
    expect(matchGuess('abcdef owk', buildIndex(p), new Set())).toMatchObject({ kind: 'typo', answer: { id: 'x' } });
  });
  it('a near-miss of the category word is too general, not an answer', () => {
    expect(m('owel')).toEqual({ kind: 'too_general' });
  });
});
