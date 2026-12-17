import { openBrowserAsync } from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import type { EstimateResponse } from '@/data/estimate/schemas';
import type { VehicleView } from '@/data/garage/types';
import { plainText } from '@/lib/text';
import { Card } from '@/ui/card';
import { Icon } from '@/ui/icon';
import { usePressed } from '@/ui/press';
import { Text } from '@/ui/text';

import { priceBars } from './assistant-logic';
import { PriceRanges } from './price-range';

/**
 * One Estimate: the range as the large number, the Shop against the
 * dealership on one scale, what moves the price, the part to ask for, and
 * where the prices come from. With no price found it says what is missing.
 */
export function EstimateCard({ estimate, vehicle, testID }: { estimate: Pick<EstimateResponse, 'city' | 'result'>; vehicle: VehicleView; testID?: string }) {
  const { t } = useTranslation();
  const r = estimate.result;
  const { whole, bars } = priceBars(r);
  const moves = [...r.includes, ...r.factors].slice(0, 5);
  return (
    <Card testID={testID} style={styles.card}>
      <View>
        <Text step="subhead" weight={500} tone="muted">
          {[t('estimates.result.title'), `${vehicle.model} ${vehicle.year}`, estimate.city].filter(Boolean).join(' · ')}
        </Text>
        {whole ? (
          <Text testID="estimate-range" step="figure" family="display" numeric numberOfLines={1} adjustsFontSizeToFit>
            {whole}
          </Text>
        ) : (
          <Text testID="estimate-none" step="title3" family="display">
            {t('estimates.result.none')}
          </Text>
        )}
      </View>
      {r.found && whole ? (
        <>
          <PriceRanges bars={bars} />
          <View style={styles.rule} />
          {moves.length > 0 ? (
            <View style={styles.block}>
              <Text weight={600}>{t('estimates.result.factors')}</Text>
              {moves.map((item) => (
                <View key={item} style={styles.bullet}>
                  <View style={styles.dot} />
                  <Text step="subhead" tone="muted" style={styles.shrink}>
                    {item}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          {r.part ? <AskFor part={r.part} model={`${vehicle.brand} ${vehicle.model} ${vehicle.year}`} /> : null}
        </>
      ) : (
        <Text tone="muted">{plainText(r.summary)}</Text>
      )}
      <Sources sources={r.sources} />
      <Text step="footnote" tone="muted">
        {t('estimates.result.disclaimer')}
      </Text>
    </Card>
  );
}

/** The part number, ready to send to the Shop or the parts store. */
function AskFor({ part, model }: { part: { name: string; number: string }; model: string }) {
  const { t } = useTranslation();
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ pressed });
  return (
    <Pressable
      testID="estimate-part"
      accessibilityRole="button"
      accessibilityLabel={t('estimates.result.askForSpoken', part)}
      onPress={() => void Share.share({ message: t('estimates.result.askForMessage', { ...part, model }) })}
      style={styles.part}
      {...pressHandlers}
    >
      <View style={styles.shrink}>
        <Text step="subhead" tone="muted">
          {t('estimates.result.askFor', { name: part.name })}
        </Text>
        <Text step="headline" weight={600} numeric selectable>
          {part.number}
        </Text>
      </View>
      <Icon name="share" size="md" tone="accent" />
    </Pressable>
  );
}

/** «Fuentes (3)» opens the links: they matter, but not before the price. */
export function Sources({ sources }: { sources: readonly { title: string; url: string }[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (sources.length === 0) return null;
  return (
    <View>
      <Pressable testID="answer-sources" accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} style={styles.source}>
        <Icon name="guide" size="sm" tone="muted" />
        <Text step="subhead" weight={500} tone="muted" style={styles.shrink}>
          {t('assistant.sources', { count: sources.length })}
        </Text>
        <Icon name={open ? 'expand' : 'forward'} size="xs" tone="subtle" />
      </Pressable>
      {open
        ? sources.map((source) => (
            <Pressable key={source.url} accessibilityRole="link" accessibilityLabel={t('estimates.result.openSource', { title: source.title })} onPress={() => void openBrowserAsync(source.url)} style={styles.source}>
              <Text step="subhead" weight={600} tone="accent" numberOfLines={1} style={styles.shrink}>
                {source.title}
              </Text>
              <Icon name="external" size="xs" tone="accent" />
            </Pressable>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  card: {
    gap: theme.space[3.5],
    padding: theme.space[4.5],
  },
  shrink: {
    flexShrink: 1,
    flexGrow: 1,
  },
  rule: {
    height: theme.size.border.thin,
    backgroundColor: theme.colors.line,
  },
  block: {
    gap: theme.space[1],
  },
  bullet: {
    flexDirection: 'row',
    gap: theme.space[2],
  },
  dot: {
    width: theme.size.dot,
    height: theme.size.dot,
    // On the first line's centre.
    marginTop: theme.space[1.5],
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.subtle,
  },
  part: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    paddingHorizontal: theme.space[3.5],
    paddingVertical: theme.space[2.5],
    borderRadius: theme.radius['2xl'],
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface3,
    variants: {
      pressed: { true: { opacity: theme.opacity.pressed }, false: {} },
    },
  },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
    minHeight: theme.size.target,
  },
}));
