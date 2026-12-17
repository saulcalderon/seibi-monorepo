import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { replyMessages } from '@/data/chat/messages';
import { useSendChat } from '@/data/chat/queries';
import { errorMessage } from '@/data/errors';
import { useRequestEstimate } from '@/data/estimate/queries';

import { chatAnswer, type Exchange, type Question } from './assistant-logic';

interface Pending {
  question: Question;
  /** When it was asked, for the waiting lines. */
  at: number;
}

/**
 * Asks a question about one car and keeps what was asked since the screen
 * opened. A failed one stays where it is, with its reason, to ask again. One
 * at a time: each spends one of the day's AI calls.
 */
export function useAsk(vehicleId: string) {
  const { t } = useTranslation();
  const chat = useSendChat();
  const estimate = useRequestEstimate();
  const [thread, setThread] = useState<Exchange[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [failed, setFailed] = useState<{ question: Question; reason: string } | null>(null);
  const busy = useRef(false);
  const { mutateAsync: sendChat } = chat;
  const { mutateAsync: requestEstimate } = estimate;

  const ask = useCallback(
    async (question: Question): Promise<Exchange | null> => {
      if (busy.current) return null;
      busy.current = true;
      setFailed(null);
      setPending({ question, at: Date.now() });
      try {
        let answer: Exchange['answer'];
        if (question.kind === 'estimate') {
          answer = { kind: 'estimate', estimate: await requestEstimate({ vehicleId, taskCode: question.taskCode ?? null, query: question.taskCode ? null : question.text }) };
        } else {
          const { messages } = await sendChat({ message: question.text, vehicleId });
          const reply = replyMessages(messages).find((m) => m.role === 'assistant');
          if (!reply) throw new Error('no answer');
          answer = chatAnswer(reply);
        }
        const exchange: Exchange = { id: `now-${Date.now()}`, at: new Date().toISOString(), question: question.text, answer };
        setThread((list) => [...list, exchange]);
        return exchange;
      } catch (error) {
        setFailed({ question, reason: errorMessage(error, t) });
        return null;
      } finally {
        busy.current = false;
        setPending(null);
      }
    },
    [vehicleId, requestEstimate, sendChat, t],
  );

  const clear = () => {
    setThread([]);
    setFailed(null);
  };
  return { ask, thread, pending, failed, clear };
}
