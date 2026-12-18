import { describe, expect, it } from 'vitest';

import { t } from '@/data/test-i18n';

import { KNOWLEDGE_CHOICES, knowledgeProfile, levelChoice, levelTitle, taskLabel } from './knowledge';

describe('levelChoice', () => {
  it("shows the PWA's four levels as three", () => {
    expect((['none', 'basic', 'intermediate', 'advanced'] as const).map(levelChoice)).toEqual(['none', 'basic', 'advanced', 'advanced']);
    expect(levelChoice(null)).toBe('basic');
  });
});

describe('knowledgeProfile', () => {
  it('explains more for beginners and shows detail to the experienced', () => {
    expect(knowledgeProfile('none')).toEqual({ level: 'none', explain: true, plainNames: true, detailed: false, technical: false });
    expect(knowledgeProfile('intermediate')).toEqual({
      level: 'intermediate',
      explain: false,
      plainNames: false,
      detailed: true,
      technical: false,
    });
    expect(knowledgeProfile('advanced').technical).toBe(true);
  });

  it('treats an unset level as basic', () => {
    expect(knowledgeProfile(null).level).toBe('basic');
  });

  it('uses everyday task names for guided levels', () => {
    const oil = {
      code: 'transmission_fluid',
      name: 'Aceite de transmisión',
      plainName: 'Aceite de la caja',
      description: '',
      sortOrder: 1,
      generalDistanceKm: null,
      generalMonths: null,
    };
    expect(taskLabel(oil, oil.code, knowledgeProfile('basic'))).toBe('Aceite de la caja');
    expect(taskLabel(oil, oil.code, knowledgeProfile('advanced'))).toBe('Aceite de transmisión');
    expect(taskLabel(undefined, 'mystery', knowledgeProfile('basic'))).toBe('mystery');
  });
});

describe('copy', () => {
  it('names every level, and says so when it is unset', () => {
    expect(KNOWLEDGE_CHOICES.map((l) => levelTitle(l, t))).toEqual(['Casi nada', 'Lo básico', 'Bastante']);
    expect(levelTitle('intermediate', t)).toBe('Bastante');
    expect(levelTitle(null, t)).toBe('Sin definir');
  });
});
