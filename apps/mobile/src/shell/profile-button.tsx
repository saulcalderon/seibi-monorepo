import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { useAuth } from '@/auth/session';
import { useProfile } from '@/data/profile/queries';
import { usePressed } from '@/ui/press';
import { Text } from '@/ui/text';

import { identityFromUser, initials } from './identity';

/**
 * The avatar at the top right of every tab. It
 * opens Perfil inside the current tab. Google's picture when there is one,
 * else the person's initials, else the email's first letter.
 */
export function ProfileButton() {
  const { t } = useTranslation();
  const router = useRouter();
  const auth = useAuth();
  const profile = useProfile();
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ pressed });

  const identity = identityFromUser(auth.status === 'signed-in' ? auth.session.user : null);
  const name = profile.data?.displayName ?? identity.fullName?.split(' ')[0] ?? identity.email ?? '';
  return (
    <Pressable
      testID="open-profile"
      accessibilityRole="button"
      accessibilityLabel={t('shell.profile')}
      onPress={() => router.push('/profile')}
      {...pressHandlers}
    >
      <View style={styles.avatar}>
        {identity.avatarUrl ? (
          <Image source={identity.avatarUrl} style={styles.picture} accessible={false} />
        ) : (
          <Text weight={600} maxFontSizeMultiplier={1}>
            {initials(name)}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  avatar: {
    width: theme.size.avatar,
    height: theme.size.avatar,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface,
    boxShadow: theme.shadow.card,
    variants: {
      pressed: { true: { opacity: theme.opacity.pressed }, false: {} },
    },
  },
  picture: {
    width: theme.size.avatar,
    height: theme.size.avatar,
    borderRadius: theme.radius.pill,
  },
}));
