// The Asistente's decisions as plain functions: what it suggests, whether a
// question is about a price, and the thread it shows.
import type { TFunction } from 'i18next';

import type { ChatMessage } from '@/data/chat/messages';
import type { Estimate } from '@/data/estimate/queries';
import type { EstimateResponse, EstimateResult, UsdRange } from '@/data/estimate/schemas';
import { formatNumber, isoDate } from '@/lib/format';
import { plainText } from '@/lib/text';
import { SHORT_TASKS, type DueItem, type DueStatus } from '@/reminders/due';

/** A question: a price (`estimates`, for a Maintenance task or in words) or anything else (`chat`). */
export interface Question {
  kind: 'estimate' | 'chat';
  text: string;
  taskCode?: string;
}

/** The shortest question both Edge Functions take, and the longest. */
const MIN = 3;
export const QUESTION_MAX = 1000;
/** `estimates` takes less than the chat: a long story goes to the chat. */
const ESTIMATE_MAX = 200;

export function canAsk(text: string) {
  const length = text.trim().length;
  return length >= MIN && length <= QUESTION_MAX;
}

const PRICE = /(cu[aá]nto\s+(me\s+)?(cuesta|cuestan|vale|valen|sale|salen|cobran|cobraría|cobrarían|pago|debería)|qu[eé]\s+precio|precios?\s+(de|del|para)|cotiza|presupuesto|costo\s+(de|del))/i;

/** What was typed, sent where it can be answered: a question about a price gets a range, the rest an answer in words. */
export function questionFrom(text: string): Question {
  const clean = text.trim();
  return { kind: PRICE.test(clean) && clean.length <= ESTIMATE_MAX ? 'estimate' : 'chat', text: clean };
}

export interface Suggestion {
  id: 'price' | 'urgent' | 'oil' | 'trip';
  question: Question;
  taskCode: string | null;
  status: DueStatus | null;
}

type ShortTask = (typeof SHORT_TASKS)[number];
const short = (code: string | null): code is ShortTask => SHORT_TASKS.includes(code as ShortTask);

/**
 * Three questions from what this car has coming up: the price of the most
 * urgent thing, whether the next one can wait, and the one fact a Shop
 * always asks for.
 */
export function suggestions(items: readonly DueItem[], model: string, t: TFunction): Suggestion[] {
  const due = items.filter((i) => short(i.taskCode) && (i.status === 'overdue' || i.status === 'soon'));
  const rest = items.filter((i) => short(i.taskCode) && i.status !== 'overdue' && i.status !== 'soon');
  const [first, second] = [...due, ...rest];
  const out: Suggestion[] = [];
  const priced = first && short(first.taskCode) ? first.taskCode : 'engine_oil';
  out.push({ id: 'price', taskCode: priced, status: first?.status ?? null, question: { kind: 'estimate', taskCode: priced, text: t('assistant.suggest.price', { task: t(`taskShort.${priced}.the`) }) } });
  if (second && short(second.taskCode) && second.status !== 'ok') {
    out.push({ id: 'urgent', taskCode: second.taskCode, status: second.status, question: { kind: 'chat', text: t('assistant.suggest.urgent', { task: t(`taskShort.${second.taskCode}.the`) }) } });
  } else {
    out.push({ id: 'trip', taskCode: null, status: null, question: { kind: 'chat', text: t('assistant.suggest.trip') } });
  }
  out.push({ id: 'oil', taskCode: null, status: null, question: { kind: 'chat', text: t('assistant.suggest.oil', { model }) } });
  return out;
}

/** One question and its answer, whichever function gave it. */
export interface Exchange {
  id: string;
  at: string;
  question: string;
  answer: { kind: 'chat'; text: string; sources: ChatMessage['sources'] } | { kind: 'estimate'; estimate: Pick<EstimateResponse, 'city' | 'country' | 'query' | 'result'> };
}

/** An answer's words, without the links the AI left in them. */
export const chatAnswer = (reply: Pick<ChatMessage, 'content' | 'sources'>): Exchange['answer'] => ({ kind: 'chat', text: plainText(reply.content), sources: reply.sources.slice(0, 3) });

/** What was asked before about this car, oldest first: the chat's pairs and the Estimates, by when they were asked. */
export function pastExchanges(messages: readonly ChatMessage[], estimates: readonly Estimate[], vehicleId: string, before: string): Exchange[] {
  const chats = messages.flatMap((question, i): Exchange[] => {
    const reply = messages[i + 1];
    if (question.role !== 'user' || reply?.role !== 'assistant' || question.vehicleId !== vehicleId) return [];
    return [{ id: question.id, at: question.createdAt, question: question.content, answer: chatAnswer(reply) }];
  });
  const priced = estimates
    .filter((e) => e.vehicleId === vehicleId)
    .map((e): Exchange => ({ id: `${e.id}-${e.createdAt}`, at: e.createdAt, question: e.query, answer: { kind: 'estimate', estimate: e } }));
  return [...chats, ...priced].filter((e) => Date.parse(e.at) < Date.parse(before)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** The free plan's questions a month (docs/PLAN.md → Seibi One). */
export const MONTHLY_QUESTIONS = 15;

/** How many questions were asked this month, about any car. */
export function askedThisMonth(messages: readonly ChatMessage[], estimates: readonly Estimate[], today = isoDate()): number {
  const month = today.slice(0, 7);
  const inMonth = (at: string) => isoDate(new Date(at)).slice(0, 7) === month;
  return messages.filter((m) => m.role === 'user' && inMonth(m.createdAt)).length + estimates.filter((e) => inMonth(e.createdAt)).length;
}

/** «$35–80»: one sign and a short dash, for the card's large number. */
export function rangeText(range: UsdRange): string | null {
  if (!range) return null;
  const [min, max] = [Math.round(range.min), Math.round(range.max)];
  return min === max ? `$${formatNumber(min)}` : `$${formatNumber(min)}–${formatNumber(max)}`;
}

export interface PriceBar {
  id: 'independent' | 'dealership';
  range: string;
  /** Where its stretch starts on the shared scale, and how long it is, 0 to 1. */
  from: number;
  length: number;
}

/** The whole range, and each place's stretch of it on one scale that starts at zero, so the two can be compared by eye. */
export function priceBars(result: Pick<EstimateResult, 'total_independent' | 'total_dealership'>): { whole: string | null; bars: PriceBar[] } {
  const entries = [
    { id: 'independent', range: result.total_independent },
    { id: 'dealership', range: result.total_dealership },
  ].flatMap((e) => (e.range ? [{ id: e.id as PriceBar['id'], range: e.range }] : []));
  if (entries.length === 0) return { whole: null, bars: [] };
  const min = Math.min(...entries.map((e) => e.range.min));
  const max = Math.max(...entries.map((e) => e.range.max));
  // A little past the highest price, so its stretch does not touch the end.
  const scale = max * 1.15 || 1;
  return {
    whole: rangeText({ min, max }),
    bars: entries.map(({ id, range }) => {
      const length = Math.max(0.06, (range.max - range.min) / scale);
      return { id, range: rangeText(range)!, from: Math.min(1 - length, range.min / scale), length };
    }),
  };
}

/** How long each waiting line stays before the next. */
export const WAITING_STEP_MS = 4500;
export type WaitingStep = 0 | 1 | 2;

/** Which of the three waiting lines shows after `elapsed` ms; the last one stays. */
export function waitingStep(elapsed: number): WaitingStep {
  return Math.min(Math.floor(elapsed / WAITING_STEP_MS), 2) as WaitingStep;
}
