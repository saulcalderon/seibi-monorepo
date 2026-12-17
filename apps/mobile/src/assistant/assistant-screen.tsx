import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Keyboard, Pressable, TextInput, View, type ScrollViewInstance } from 'react-native';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import Animated, { cubicBezier, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useChat } from '@/data/chat/queries';
import { useEstimateHistory } from '@/data/estimate/queries';
import type { VehicleView } from '@/data/garage/types';
import { useGarage } from '@/data/garage/use-garage';
import { useActiveVehicle } from '@/data/preferences/store';
import { useProfile } from '@/data/profile/queries';
import { openLegal } from '@/lib/legal';
import { taskIcon } from '@/lib/task-icon';
import { dueItems } from '@/reminders/due';
import { ScreenTitle } from '@/shell/screen-title';
import { tabBarBottom } from '@/shell/tab-bar';
import { TabScroll } from '@/shell/tab-scroll';
import { motion, opacity, size, space } from '@/theme/tokens';
import { Button, IconButton } from '@/ui/button';
import { Card, IconTile, type TileTone } from '@/ui/card';
import { EmptyCard } from '@/ui/empty-card';
import { Skeleton, SkeletonGroup } from '@/ui/feedback';
import { KEYBOARD_DISMISS } from '@/ui/form';
import { Icon } from '@/ui/icon';
import { PressScale, usePressed } from '@/ui/press';
import { Sky } from '@/ui/sky';
import { Text } from '@/ui/text';
import { CarImage } from '@/vehicle/car-image';

import { askedThisMonth, canAsk, MONTHLY_QUESTIONS, pastExchanges, QUESTION_MAX, questionFrom, suggestions, waitingStep, WAITING_STEP_MS, type Exchange, type Question, type Suggestion, type WaitingStep } from './assistant-logic';
import { EstimateCard, Sources } from './estimate-card';
import { LocationGate, useLocated } from './location-gate';
import { useAsk } from './use-ask';

/**
 * Asistente: one place to ask anything about a car. A question about a price
 * gets an Estimate, the rest an answer in words; the person does not choose.
 * `?vehicle=&task=` (a Reminder's «¿Cuánto cuesta?») asks for that price on
 * arrival.
 */
export function AssistantScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { vehicle: linked, task, at } = useLocalSearchParams<{ vehicle?: string; task?: string; at?: string }>();
  const garage = useGarage();
  const { active, select } = useActiveVehicle(garage.vehicles);
  const link = `${linked ?? ''}:${task ?? ''}:${at ?? ''}`;
  // A link about another car makes it the active one, as opening its page does.
  useEffect(() => {
    if (linked) select(linked);
  }, [linked, link, select]);

  if (active && !garage.isLoading) {
    return <Conversation key={active.id} vehicle={active} several={garage.vehicles.length > 1} task={linked === active.id ? task : undefined} linkId={link} />;
  }
  return (
    <TabScroll testID="assistant-screen" onRefresh={garage.refetch} refreshing={garage.isFetching}>
      <ScreenTitle title={t('assistant.title')} />
      <View style={styles.message}>
        {garage.isLoading ? (
          <SkeletonGroup testID="assistant-loading">
            <Skeleton width="100%" height={LOADING} round="3xl" />
          </SkeletonGroup>
        ) : garage.isError ? (
          <EmptyCard alert testID="assistant-error" icon="info" title={t('reminders.error')} body={t('feedback.checkConnection')} action={{ label: t('feedback.retry'), onPress: garage.refetch }} />
        ) : (
          <EmptyCard testID="assistant-empty" icon="vehicle" title={t('estimates.empty.title')} body={t('assistant.emptyBody')} action={{ label: t('estimates.empty.action'), onPress: () => router.push('/vehicle/new'), testID: 'assistant-add-vehicle' }} />
        )}
      </View>
    </TabScroll>
  );
}

const LOADING = 190;

/** Says something to VoiceOver and TalkBack without moving their focus, after what they are saying now. */
const announce = (message: string) => AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });

function Conversation({ vehicle, several, task, linkId }: { vehicle: VehicleView; several: boolean; task?: string; linkId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { rt, theme } = useUnistyles();
  const reduced = useReducedMotion();
  const profile = useProfile().data;
  const located = useLocated();
  const chat = useChat();
  const history = useEstimateHistory();
  const { ask, thread, pending, failed, clear } = useAsk(vehicle.id);
  const [text, setText] = useState('');
  const [opened] = useState(() => new Date().toISOString());
  const [showPast, setShowPast] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const toEnd = useRef(false);
  const contentHeight = useRef(0);
  const latestHeight = useRef(0);

  const past = pastExchanges(chat.data ?? [], history.data ?? [], vehicle.id, opened);
  const items = dueItems(vehicle);
  const offers = suggestions(items, vehicle.model, t);
  const talking = thread.length > 0 || pending !== null || failed !== null;
  const started = talking || showPast;

  const send = async (question: Question) => {
    if (pending) return;
    setText('');
    Keyboard.dismiss();
    announce(t('estimates.chat.typing'));
    const reply = await ask(question);
    if (reply) announce(reply.answer.kind === 'chat' ? t('estimates.chat.reply', { text: reply.answer.text }) : t('assistant.estimateReady'));
  };

  // A link's price is asked for once, when the catalog's words are in.
  const askLink = useEffectEvent(() => {
    const offer = offers.find((o) => o.question.kind === 'estimate' && o.taskCode === task);
    if (task) void send(offer?.question ?? { kind: 'estimate', taskCode: task, text: t('assistant.suggest.priceOf') });
  });
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (!task || !located || asked.current === linkId) return;
    asked.current = linkId;
    askLink();
  }, [task, located, linkId]);

  // What was just added comes into view once it is laid out.
  useLayoutEffect(() => {
    toEnd.current = started;
  }, [started, thread.length, pending, failed, showPast]);

  // While waiting, the end; once answered, the question at the top with its answer under it, so a long one is read from its start.
  const follow = () => {
    if (!toEnd.current) return;
    toEnd.current = false;
    const animated = !reduced;
    if (pending || failed || latestHeight.current === 0) scrollRef.current?.scrollToEnd({ animated });
    else scrollRef.current?.scrollTo({ y: Math.max(0, contentHeight.current - latestHeight.current - rt.insets.top - space[8]), animated });
  };

  // The field rests over the floating bar; with the keyboard up it sits just above it.
  const lift = tabBarBottom(rt.insets.bottom) + size.tabBar + space[2];
  const used = askedThisMonth(chat.data ?? [], history.data ?? []);

  return (
    <View style={styles.screen} testID="assistant-screen">
      <Sky strength={0.9} />
      <KeyboardChatScrollView
        // Its ref is a ScrollView; the library's own ref type resolves against a second copy of React's types.
        ref={scrollRef as never}
        offset={lift}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={KEYBOARD_DISMISS}
        showsVerticalScrollIndicator={false}
        // Not a Unistyles view: plain values.
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingTop: rt.insets.top + theme.space[1], paddingBottom: theme.space[3] }}
        onContentSizeChange={(_, height) => {
          contentHeight.current = height;
          // After this frame's other layouts, the latest answer's height among them.
          requestAnimationFrame(follow);
        }}
      >
        <ScreenTitle
          testID="assistant-title"
          title={t('assistant.title')}
          action={
            started ? (
              <IconButton
                testID="assistant-new"
                variant="secondary"
                icon="newQuestion"
                label={t('assistant.new')}
                disabled={pending !== null}
                onPress={() => {
                  clear();
                  setShowPast(false);
                }}
              />
            ) : undefined
          }
        />
        <View style={styles.about}>
          {several ? (
            <CarSwitch vehicle={vehicle} onPress={() => router.push('/switch-vehicle')} />
          ) : (
            <Text tone="muted">{t(profile?.city ? 'assistant.knows' : 'assistant.knowsCar', { model: vehicle.model, city: profile?.city ?? '' })}</Text>
          )}
          <Meter used={used} />
        </View>
        <View style={styles.body}>
          <LocationGate>
            {started ? (
              <View style={styles.thread} testID="assistant-thread">
                {showPast ? past.map((exchange) => <Answered key={exchange.id} exchange={exchange} vehicle={vehicle} still />) : null}
                {thread.map((exchange, i) => (
                  <View
                    key={exchange.id}
                    style={styles.thread}
                    onLayout={(event) => {
                      if (i === thread.length - 1) latestHeight.current = event.nativeEvent.layout.height;
                    }}
                  >
                    <Answered exchange={exchange} vehicle={vehicle} latest={i === thread.length - 1 && !pending} />
                  </View>
                ))}
                {pending ? (
                  <>
                    <Asked text={pending.question.text} />
                    <Waiting price={pending.question.kind === 'estimate'} since={pending.at} />
                  </>
                ) : null}
                {failed ? (
                  <>
                    <Asked text={failed.question.text} />
                    <Failed reason={failed.reason} onRetry={() => void send(failed.question)} />
                  </>
                ) : null}
              </View>
            ) : (
              <>
                <Text tone="muted" style={styles.intro}>
                  {t('assistant.intro')}
                </Text>
                <Offers offers={offers} vehicle={vehicle} onAsk={(question) => void send(question)} />
                {past.length > 0 ? <PastRow count={past.length} last={past[past.length - 1].question} onPress={() => setShowPast(true)} /> : null}
                <AiUse />
              </>
            )}
          </LocationGate>
        </View>
      </KeyboardChatScrollView>
      {located ? (
        <KeyboardStickyView offset={{ opened: lift - space[2] }}>
          <View style={[styles.dock, { paddingBottom: lift }]}>
            <Composer value={text} onChange={setText} busy={pending !== null} onSend={() => void send(questionFrom(text))} />
          </View>
        </KeyboardStickyView>
      ) : null}
    </View>
  );
}

function CarSwitch({ vehicle, onPress }: { vehicle: VehicleView; onPress: () => void }) {
  const { t } = useTranslation();
  const { pressed, pressHandlers } = usePressed();
  return (
    <Pressable testID="assistant-car" accessibilityRole="button" accessibilityLabel={`${t('assistant.about')} ${vehicle.model}`} accessibilityHint={t('home.switch.title')} onPress={onPress} style={styles.switchPlace} {...pressHandlers}>
      <PressScale pressed={pressed}>
        <View style={styles.switch}>
          <CarImage vehicle={vehicle} width={SWITCH_CAR} decorative />
          <Text tone="muted" style={styles.shrink}>
            {t('assistant.about')} <Text weight={600}>{vehicle.model}</Text>
          </Text>
          <Icon name="expand" size="xs" tone="muted" />
        </View>
      </PressScale>
    </Pressable>
  );
}

const SWITCH_CAR = 56;

/** The month's questions as small steps, so what is left is seen at a glance. */
function Meter({ used }: { used: number }) {
  const { t } = useTranslation();
  const shown = Math.min(used, MONTHLY_QUESTIONS);
  const label = t(used >= MONTHLY_QUESTIONS ? 'assistant.meter.done' : 'assistant.meter.used', { used: shown, total: MONTHLY_QUESTIONS });
  return (
    <View style={styles.meter} accessible accessibilityLabel={label} testID="assistant-meter">
      <View style={styles.steps}>
        {Array.from({ length: MONTHLY_QUESTIONS }, (_, i) => (
          <Step key={i} on={i < shown} />
        ))}
      </View>
      <Text step="subhead" tone="muted">
        {label}
      </Text>
    </View>
  );
}

function Step({ on }: { on: boolean }) {
  styles.useVariants({ on });
  return <View style={styles.step} />;
}

const TILE: Record<NonNullable<Suggestion['status']>, TileTone> = { overdue: 'overdue', soon: 'soon', ok: 'ok', unknown: 'unknown', personal: 'accent' };

/** Three questions to start with: the first, about the price, with the car in it. */
function Offers({ offers, vehicle, onAsk }: { offers: Suggestion[]; vehicle: VehicleView; onAsk: (question: Question) => void }) {
  const { t } = useTranslation();
  const [first, ...rest] = offers;
  return (
    <View style={styles.offers} testID="assistant-offers">
      <Offer offer={first} onAsk={onAsk} large>
        <View pointerEvents="none" style={styles.offerCar}>
          <CarImage vehicle={vehicle} width={OFFER_CAR} decorative />
        </View>
      </Offer>
      <View style={styles.pair}>
        {rest.map((offer) => (
          <Offer key={offer.id} offer={offer} onAsk={onAsk} />
        ))}
      </View>
      <Text step="subhead" tone="muted" style={styles.intro}>
        {t('assistant.fromAvisos')}
      </Text>
    </View>
  );
}

const OFFER_CAR = 210;

function Offer({ offer, onAsk, large = false, children }: { offer: Suggestion; onAsk: (question: Question) => void; large?: boolean; children?: ReactNode }) {
  const { t } = useTranslation();
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ large });
  return (
    <Pressable testID={`assistant-offer-${offer.id}`} accessibilityRole="button" accessibilityLabel={offer.question.text} accessibilityHint={t('estimates.chat.starterHint')} onPress={() => onAsk(offer.question)} style={styles.offerPlace} {...pressHandlers}>
      <PressScale pressed={pressed} style={FILL}>
        <Card style={styles.offer}>
          {children}
          <IconTile icon={offer.taskCode ? taskIcon(offer.taskCode) : offer.id === 'trip' ? 'route' : 'guide'} tone={offer.status ? TILE[offer.status] : 'accent'} />
          <Text step={large ? 'title2' : 'headline'} weight={600} family={large ? 'display' : undefined} style={styles.offerWords}>
            {offer.question.text}
          </Text>
        </Card>
      </PressScale>
    </Pressable>
  );
}

const FILL = { flex: 1 } as const;

function PastRow({ count, last, onPress }: { count: number; last: string; onPress: () => void }) {
  const { t } = useTranslation();
  const { pressed, pressHandlers } = usePressed();
  return (
    <Pressable testID="assistant-past" accessibilityRole="button" accessibilityLabel={t('assistant.past', { count })} onPress={onPress} {...pressHandlers}>
      <PressScale pressed={pressed}>
        <Card style={styles.past}>
          <IconTile icon="history" />
          <View style={styles.grow}>
            <Text step="headline" weight={600}>
              {t('assistant.past', { count })}
            </Text>
            <Text step="subhead" tone="muted" numberOfLines={1}>
              {last}
            </Text>
          </View>
          <Icon name="forward" size="sm" tone="subtle" />
        </Card>
      </PressScale>
    </Pressable>
  );
}

function Asked({ text }: { text: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.asked}>
      <Text tone="onInverse" selectable accessibilityLabel={t('estimates.chat.mine', { text })}>
        {text}
      </Text>
    </View>
  );
}

function Answered({ exchange, vehicle, latest = false, still = false }: { exchange: Exchange; vehicle: VehicleView; latest?: boolean; still?: boolean }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const { answer } = exchange;
  return (
    <>
      <Asked text={exchange.question} />
      {/* The entrance and the theme's styles stay on separate views: Unistyles styles a plain View. */}
      <Animated.View entering={reduced || still ? undefined : FadeInDown.duration(motion.estimate.duration)}>
        {answer.kind === 'estimate' ? (
          <EstimateCard testID={latest ? 'assistant-latest' : undefined} estimate={answer.estimate} vehicle={vehicle} />
        ) : (
          <Card style={styles.answer} testID={latest ? 'assistant-latest' : undefined}>
            <Text selectable accessibilityLabel={t('estimates.chat.seibi', { text: answer.text })}>
              {answer.text}
            </Text>
            <Sources sources={answer.sources} />
          </Card>
        )}
      </Animated.View>
    </>
  );
}

/** Seibi is looking. A price takes longer, so it says what it is doing. */
function Waiting({ price, since }: { price: boolean; since: number }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const [step, setStep] = useState<WaitingStep>(0);
  useEffect(() => {
    const timer = setInterval(() => setStep(waitingStep(Date.now() - since)), WAITING_STEP_MS);
    return () => clearInterval(timer);
  }, [since]);
  const line = t(price ? `estimates.waiting.step${step}` : 'assistant.thinking');
  return (
    <View testID="assistant-waiting" style={styles.waiting} accessible accessibilityRole="progressbar" accessibilityLabel={line} accessibilityState={{ busy: true }} accessibilityLiveRegion="polite">
      <View style={styles.dots}>
        {[0, 1, 2].map((i) => (
          <Animated.View key={i} style={reduced ? undefined : { ...PULSE, animationDelay: i * motion.typing.stagger }}>
            <View style={styles.typingDot} />
          </Animated.View>
        ))}
      </View>
      <Text step="subhead" tone="muted">
        {line}
      </Text>
    </View>
  );
}

const PULSE = {
  animationName: { from: { opacity: opacity.typing }, to: { opacity: 1 } },
  animationDuration: motion.typing.duration,
  animationIterationCount: 'infinite',
  animationDirection: 'alternate',
  animationTimingFunction: cubicBezier(...motion.curve.smooth),
} as const;

function Failed({ reason, onRetry }: { reason: string; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <Card testID="assistant-failed" style={styles.failed} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <View style={styles.failedTop}>
        <IconTile icon="info" tone="soon" />
        <View style={styles.grow}>
          <Text step="headline" weight={600}>
            {t('assistant.failed')}
          </Text>
          <Text step="subhead" tone="muted">
            {reason}
          </Text>
        </View>
      </View>
      <Button testID="assistant-retry" size="lg" block label={t('feedback.retry')} onPress={onRetry} />
    </Card>
  );
}

/** The question field and «Enviar». */
function Composer({ value, onChange, busy, onSend }: { value: string; onChange: (text: string) => void; busy: boolean; onSend: () => void }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  return (
    <View style={styles.composer} testID="assistant-composer">
      <TextInput
        testID="assistant-input"
        accessibilityLabel={t('estimates.chat.label')}
        placeholder={t('estimates.chat.placeholder')}
        placeholderTextColor={theme.colors.subtle}
        selectionColor={theme.colors.accent}
        cursorColor={theme.colors.accent}
        value={value}
        onChangeText={onChange}
        maxLength={QUESTION_MAX}
        multiline
        // Return writes a new line; «Enviar» sends.
        submitBehavior="newline"
        style={styles.input}
      />
      <IconButton testID="assistant-send" icon="send" label={t('estimates.chat.send')} variant="inverse" disabled={!canAsk(value) || busy} onPress={onSend} />
    </View>
  );
}

/** «Cómo usamos la IA»: the Terms, in the in-app browser. */
function AiUse() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  return (
    <Pressable testID="assistant-ai-use" accessibilityRole="link" onPress={() => void openLegal('terms', theme.colors.accent)} style={styles.aiUse}>
      <Text step="footnote" tone="muted" style={styles.underline}>
        {t('estimates.chat.aiUse')}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  grow: {
    flex: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  message: {
    paddingTop: theme.space[4],
    paddingHorizontal: theme.space[4],
  },
  about: {
    gap: theme.space[3],
    paddingTop: theme.space[1],
    paddingHorizontal: theme.space[5],
  },
  switchPlace: {
    alignSelf: 'flex-start',
  },
  switch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2.5],
    minHeight: theme.size.chip,
    paddingLeft: theme.space[3],
    paddingRight: theme.space[4],
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface,
    boxShadow: theme.shadow.card,
  },
  meter: {
    gap: theme.space[1.5],
  },
  steps: {
    flexDirection: 'row',
    gap: theme.space[1],
  },
  step: {
    flex: 1,
    height: theme.size.bar,
    borderRadius: theme.radius.pill,
    variants: {
      on: { true: { backgroundColor: theme.colors.accent }, false: { backgroundColor: theme.scene.track } },
    },
  },
  body: {
    gap: theme.space[3],
    paddingTop: theme.space[5],
    paddingHorizontal: theme.space[4],
  },
  intro: {
    paddingHorizontal: theme.space[1],
  },
  offers: {
    gap: theme.space[2.5],
  },
  pair: {
    flexDirection: 'row',
    gap: theme.space[2.5],
  },
  offerPlace: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
  },
  offer: {
    flex: 1,
    justifyContent: 'space-between',
    gap: theme.space[4],
    overflow: 'hidden',
    padding: theme.space[4],
    variants: {
      large: { true: { minHeight: theme.size.offer.large }, false: { minHeight: theme.size.offer.small } },
    },
  },
  offerWords: {
    variants: {
      large: { true: { width: '62%' }, false: {} },
    },
  },
  offerCar: {
    position: 'absolute',
    right: -theme.space[14],
    bottom: theme.space[1],
  },
  past: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    paddingLeft: theme.space[3],
    paddingRight: theme.space[4],
    paddingVertical: theme.space[3],
  },
  thread: {
    gap: theme.space[3],
  },
  asked: {
    alignSelf: 'flex-end',
    maxWidth: theme.size.bubble,
    paddingHorizontal: theme.space[4],
    paddingVertical: theme.space[3],
    borderRadius: theme.radius['3xl'],
    borderBottomRightRadius: theme.radius.sm,
    borderCurve: 'continuous',
    backgroundColor: theme.colors.inverse,
  },
  answer: {
    gap: theme.space[2],
    paddingHorizontal: theme.space[4.5],
    paddingVertical: theme.space[4],
  },
  waiting: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: theme.space[3],
    paddingHorizontal: theme.space[4],
    paddingVertical: theme.space[3.5],
    borderRadius: theme.radius['3xl'],
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface,
    boxShadow: theme.shadow.card,
  },
  dots: {
    flexDirection: 'row',
    gap: theme.space[1],
  },
  typingDot: {
    width: theme.size.dot,
    height: theme.size.dot,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accent,
  },
  failed: {
    gap: theme.space[4],
    padding: theme.space[4],
  },
  failedTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
  },
  dock: {
    paddingHorizontal: theme.space[4],
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: theme.space[2],
    padding: theme.space[1.5],
    paddingLeft: theme.space[5],
    borderRadius: theme.radius.card,
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface,
    boxShadow: theme.shadow.float,
  },
  input: {
    flex: 1,
    fontSize: theme.type.body.fontSize,
    fontFamily: theme.fonts.sans[400],
    color: theme.colors.ink,
    minHeight: theme.size.target,
    maxHeight: theme.size.composerMax,
    paddingHorizontal: 0,
    paddingTop: theme.space[2.5],
    paddingBottom: theme.space[2.5],
    textAlignVertical: 'center',
  },
  aiUse: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: theme.size.target,
    paddingHorizontal: theme.space[1],
  },
  underline: {
    textDecorationLine: 'underline',
  },
}));
