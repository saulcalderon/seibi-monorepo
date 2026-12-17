import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import type { BodyType, VehicleView } from '@/data/garage/types';
import { vehicleName } from '@/lib/format';
import { motion } from '@/theme/tokens';

/** Every car image is a cut-out on a transparent 2:1 frame (`supabase/functions/_shared/cutout.ts`). */
export const CAR_ASPECT = 2;

/**
 * A neutral car of each body type, with no maker's badge. It stands in while
 * a Vehicle's own image is made, or when it can't be.
 */
const FALLBACK: Record<BodyType, number> = {
  sedan: require('@/assets/cars/sedan.webp'),
  hatchback: require('@/assets/cars/hatchback.webp'),
  suv: require('@/assets/cars/suv.webp'),
  pickup: require('@/assets/cars/pickup.webp'),
  van: require('@/assets/cars/van.webp'),
  minivan: require('@/assets/cars/minivan.webp'),
  coupe: require('@/assets/cars/coupe.webp'),
  wagon: require('@/assets/cars/wagon.webp'),
};

/** The stand-in for a body type; a sedan while it is unknown. */
export function fallbackCar(bodyType: BodyType | null | undefined) {
  return FALLBACK[bodyType ?? 'sedan'];
}

/** What a car image needs to know about its Vehicle. */
export type CarLook = Pick<VehicleView, 'brand' | 'model' | 'year' | 'bodyType' | 'render'>;

/** Whether the Vehicle's own image is on its way: the stand-in shows meanwhile. */
export const carOnItsWay = (vehicle: Pick<CarLook, 'render'>) => vehicle.render?.generating === true && !vehicle.render.posterUrl;

/**
 * The Vehicle's image, `width` points wide: its own when it exists, else the
 * stand-in for its body type. expo-image keeps it on the phone, so later
 * launches show it at once. It is an illustration, never called a photo.
 * `decorative` when the name is written beside it.
 */
export function CarImage({ vehicle, width, decorative = false, testID }: { vehicle: CarLook; width: number; decorative?: boolean; testID?: string }) {
  const { t } = useTranslation();
  const url = vehicle.render?.posterUrl ?? null;
  const [failed, setFailed] = useState<string | null>(null);
  const own = url !== null && failed !== url;
  return (
    <View style={styles.box} pointerEvents="none">
      <Image
        source={own ? { uri: url } : fallbackCar(vehicle.bodyType)}
        // Its stand-in holds the place, then the car fades in over it.
        placeholder={own ? fallbackCar(vehicle.bodyType) : undefined}
        placeholderContentFit="contain"
        contentFit="contain"
        cachePolicy="memory-disk"
        transition={motion.car.fade}
        onError={() => setFailed(url)}
        accessible={!decorative}
        accessibilityRole="image"
        accessibilityLabel={decorative ? undefined : t(own ? 'car.image' : 'car.standIn', { name: vehicleName(vehicle), year: vehicle.year })}
        accessibilityElementsHidden={decorative}
        importantForAccessibility={decorative ? 'no' : 'yes'}
        testID={testID ? `${testID}-${own ? 'image' : 'stand-in'}` : undefined}
        style={{ width, height: width / CAR_ASPECT }}
      />
    </View>
  );
}

const styles = StyleSheet.create(() => ({
  box: {
    flexShrink: 0,
  },
}));
