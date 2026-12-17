import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { PriceRanges } from '@/assistant/price-range';
import { IconTile } from '@/ui/card';
import type { IconName } from '@/ui/icon';
import { StatusRing } from '@/ui/status-ring';
import { Text } from '@/ui/text';
import { CarImage, type CarLook } from '@/vehicle/car-image';
import { CarStage } from '@/vehicle/car-stage';

// The Intro's pictures, made of the app's own parts: a car on its platform,
// and the cards it would have. They are pictures: VoiceOver and TalkBack skip
// them (the slide's words say it), and their words keep their size when the
// phone's text grows, as an image's do.

/** Any car: it shows the stand-in, with no maker's badge. */
export const SAMPLE_CAR: CarLook = { brand: '', model: '', year: 2019, bodyType: 'hatchback', render: null };

function ArtText(props: ComponentProps<typeof Text>) {
  return <Text maxFontSizeMultiplier={1} {...props} />;
}

/** «Tu auto, en una ficha»: three Services landing on the car. */
export function RecordArt() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  return (
    <View>
      <View style={styles.papers}>
        <Paper icon="engineOil" title={t('intro.art.oil')} sub={t('intro.art.oilPaid')} style={styles.paper1} />
        <Paper icon="brakePads" title={t('intro.art.brakes')} sub={t('intro.art.brakesPaid')} style={styles.paper2} />
        <Paper icon="tires" title={t('intro.art.tires')} sub={t('intro.art.tiresPaid')} style={styles.paper3} />
      </View>
      <CarStage vehicle={SAMPLE_CAR} segments={['ok', 'ok', 'ok', 'ok']} width={width} share={0.8} />
    </View>
  );
}

function Paper({ icon, title, sub, style }: { icon: IconName; title: string; sub: string; style: object }) {
  return (
    <View style={[styles.card, style]}>
      <IconTile icon={icon} tone="ok" size="sm" />
      <View>
        <ArtText step="subhead" weight={600}>
          {title}
        </ArtText>
        <ArtText step="footnote" tone="muted">
          {sub}
        </ArtText>
      </View>
    </View>
  );
}

/** «Sabes qué toca y cuándo»: the car with two things coming up. */
export function DueArt() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  return (
    <View style={styles.due}>
      <Coming icon="engineOil" status="overdue" fill={1} title={t('intro.art.oilShort')} sub={t('intro.art.oilDue')} />
      <CarStage vehicle={SAMPLE_CAR} segments={['overdue', 'soon', 'ok', 'ok', 'ok']} width={width} share={0.8} />
      <Coming icon="brakePads" status="soon" fill={0.8} title={t('intro.art.brakesShort')} sub={t('intro.art.brakesDue')} />
    </View>
  );
}

function Coming({ icon, status, fill, title, sub }: { icon: IconName; status: 'overdue' | 'soon'; fill: number; title: string; sub: string }) {
  return (
    <View style={[styles.card, styles.coming]}>
      <StatusRing icon={icon} status={status} fill={fill} />
      <View>
        <ArtText weight={600}>{title}</ArtText>
        <ArtText step="footnote" weight={600} tone={status}>
          {sub}
        </ArtText>
      </View>
    </View>
  );
}

/** «Cuánto cuesta, antes de ir al taller»: an Estimate, at the shop and at the dealer. */
export function PriceArt() {
  const { t } = useTranslation();
  return (
    <View style={styles.price}>
      <View style={styles.priceCar}>
        <CarImage vehicle={SAMPLE_CAR} width={PRICE_CAR} decorative />
        <View>
          <ArtText step="headline" weight={600}>
            {t('intro.art.oil')}
          </ArtText>
          <ArtText step="subhead" tone="muted">
            {t('intro.art.where')}
          </ArtText>
        </View>
      </View>
      <ArtText step="figure" family="display" numberOfLines={1} adjustsFontSizeToFit>
        {t('intro.art.range')}
      </ArtText>
      <PriceRanges
        bars={[
          { id: 'independent', range: t('intro.art.shopPrice'), from: 0.34, length: 0.16 },
          { id: 'dealership', range: t('intro.art.dealerPrice'), from: 0.66, length: 0.16 },
        ]}
      />
    </View>
  );
}

const PRICE_CAR = 76;

const styles = StyleSheet.create((theme) => ({
  papers: {
    gap: theme.space[2],
    paddingHorizontal: theme.space[4],
    marginBottom: theme.space[2],
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2.5],
    paddingVertical: theme.space[2],
    paddingLeft: theme.space[2],
    paddingRight: theme.space[4],
    borderRadius: theme.radius['3xl'],
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface,
    boxShadow: theme.shadow.float,
  },
  paper1: {
    alignSelf: 'flex-start',
    transform: [{ rotate: '-4deg' }],
  },
  paper2: {
    alignSelf: 'flex-end',
    transform: [{ rotate: '3deg' }],
  },
  paper3: {
    alignSelf: 'center',
    transform: [{ rotate: '-2deg' }],
  },
  due: {
    gap: theme.space[2],
  },
  coming: {
    alignSelf: 'flex-start',
    marginLeft: theme.space[5],
    paddingRight: theme.space[5],
  },
  price: {
    gap: theme.space[3],
    paddingHorizontal: theme.space[6],
  },
  priceCar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
  },
}));
