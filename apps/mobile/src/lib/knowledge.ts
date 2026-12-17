// The Knowledge level (CONTEXT.md): how much the person knows about vehicle
// maintenance. It changes wording, explanations and how much a form shows;
// never the data or the Reminders. Ported from the PWA's lib/knowledge.ts;
// the copy lives in es.json under `knowledge`.
import type { TFunction } from 'i18next';

import type { MaintenanceTask } from '@/data/task/catalog';

import type { Database } from './database.types';

export type KnowledgeLevel = Database['public']['Enums']['knowledge_level'];

/**
 * What the app asks, from beginner to expert. Titles and descriptions:
 * `knowledge.levels.<choice>`. The database also has `intermediate`, from the
 * PWA's four levels; here it reads as «Bastante».
 */
export const KNOWLEDGE_CHOICES = ['none', 'basic', 'advanced'] as const satisfies readonly KnowledgeLevel[];

export type KnowledgeChoice = (typeof KNOWLEDGE_CHOICES)[number];

/** The choice a stored level shows as; «Lo básico» while there is none. */
export function levelChoice(level: KnowledgeLevel | null | undefined): KnowledgeChoice {
  if (!level) return 'basic';
  return level === 'intermediate' ? 'advanced' : level;
}

export function levelTitle(level: KnowledgeLevel | null | undefined, t: TFunction) {
  return level ? t(`knowledge.levels.${levelChoice(level)}.title`) : t('knowledge.unset');
}

export function levelDescription(level: KnowledgeLevel, t: TFunction) {
  return t(`knowledge.levels.${levelChoice(level)}.description`);
}

/** How the UI adapts to the Knowledge level. */
export function knowledgeProfile(level: KnowledgeLevel | null | undefined) {
  const l = level ?? 'basic';
  const guided = l === 'none' || l === 'basic';
  return {
    level: l,
    /** Show «¿Qué es esto?» explanations next to task names. */
    explain: guided,
    /** Prefer everyday names («Aceite de la caja») over technical ones. */
    plainNames: guided,
    /** Show part brand, part number, per-item cost, and schedule details. */
    detailed: l === 'intermediate' || l === 'advanced',
    /** Show severe-schedule notes and interval numbers everywhere. */
    technical: l === 'advanced',
  };
}

export type KnowledgeProfile = ReturnType<typeof knowledgeProfile>;

export function taskLabel(task: MaintenanceTask | undefined, code: string, k: KnowledgeProfile) {
  if (!task) return code;
  return k.plainNames ? task.plainName : task.name;
}
