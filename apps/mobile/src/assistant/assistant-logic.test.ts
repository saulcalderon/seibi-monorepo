import { describe, expect, it } from 'vitest';

import type { ChatMessage } from '@/data/chat/messages';
import type { Estimate } from '@/data/estimate/queries';
import { t } from '@/data/test-i18n';
import type { DueItem } from '@/reminders/due';

import { askedThisMonth, pastExchanges, priceBars, questionFrom, rangeText, suggestions, waitingStep } from './assistant-logic';

const item = (taskCode: string, status: DueItem['status']) => ({ id: taskCode, taskCode, status, manual: null, withFilter: false }) as DueItem;

describe('questionFrom', () => {
  it('sends a question about a price to the Estimates', () => {
    expect(questionFrom(' ¿Cuánto cuesta cambiar el alternador? ')).toEqual({ kind: 'estimate', text: '¿Cuánto cuesta cambiar el alternador?' });
    expect(questionFrom('precio de una batería').kind).toBe('estimate');
  });
  it('sends the rest to the chat, also «cuánto» when it is not money', () => {
    expect(questionFrom('¿Cuánto aceite lleva?').kind).toBe('chat');
    expect(questionFrom('Suena al frenar, ¿es grave?').kind).toBe('chat');
  });
});

describe('suggestions', () => {
  it('asks the price of the most urgent one and whether the next can wait', () => {
    expect(suggestions([item('engine_oil', 'overdue'), item('brake_pads_front', 'soon')], 'Yaris', t).map((s) => s.question.text)).toEqual([
      '¿Cuánto cuesta el cambio de aceite?',
      '¿Es urgente cambiar o revisar las pastillas delanteras?',
      '¿Qué aceite usa mi Yaris?',
    ]);
  });
  it('still has three with nothing due', () => {
    expect(suggestions([], 'Yaris', t).map((s) => s.id)).toEqual(['price', 'trip', 'oil']);
  });
});

const message = (id: string, role: 'user' | 'assistant', createdAt: string, vehicleId = 'v1'): ChatMessage => ({ id, role, createdAt, vehicleId, content: id, sources: [] });
const estimate = (id: string, createdAt: string, vehicleId = 'v1') => ({ id, createdAt, vehicleId, query: id, result: {} }) as Estimate;

describe('pastExchanges', () => {
  it('joins the chat and the Estimates of one car by time, up to when the screen opened', () => {
    const messages = [message('q1', 'user', '2026-12-01T10:00:00Z'), message('a1', 'assistant', '2026-12-01T10:00:05Z'), message('q2', 'user', '2026-12-09T10:00:00Z'), message('a2', 'assistant', '2026-12-09T10:00:05Z')];
    const list = pastExchanges(messages, [estimate('e1', '2026-12-03T10:00:00Z'), estimate('e2', '2026-12-04T10:00:00Z', 'v2')], 'v1', '2026-12-08T00:00:00Z');
    expect(list.map((e) => e.question)).toEqual(['q1', 'e1']);
  });
});

describe('askedThisMonth', () => {
  it('counts questions of both kinds, never answers', () => {
    const messages = [message('q', 'user', '2026-12-05T18:00:00Z'), message('a', 'assistant', '2026-12-05T18:00:00Z'), message('old', 'user', '2026-11-05T18:00:00Z')];
    expect(askedThisMonth(messages, [estimate('e', '2026-12-06T18:00:00Z')], '2026-12-17')).toBe(2);
  });
});

describe('prices', () => {
  it('writes a range with one sign', () => {
    expect(rangeText({ min: 35, max: 80 })).toBe('$35–80');
    expect(rangeText({ min: 40, max: 40.2 })).toBe('$40');
    expect(rangeText(null)).toBeNull();
  });
  it('puts both places on one scale', () => {
    const { whole, bars } = priceBars({ total_independent: { min: 35, max: 50 }, total_dealership: { min: 65, max: 80 } });
    expect(whole).toBe('$35–80');
    expect(bars.map((b) => b.range)).toEqual(['$35–50', '$65–80']);
    expect(bars[0].from + bars[0].length).toBeLessThan(bars[1].from);
    expect(bars[1].from + bars[1].length).toBeLessThanOrEqual(1);
  });
  it('has no bars without prices', () => {
    expect(priceBars({ total_independent: null, total_dealership: null })).toEqual({ whole: null, bars: [] });
  });
});

describe('waitingStep', () => {
  it('moves on every 4.5 s and stays on the last', () => {
    expect([0, 4499, 4500, 9000, 60000].map(waitingStep)).toEqual([0, 0, 1, 2, 2]);
  });
});
