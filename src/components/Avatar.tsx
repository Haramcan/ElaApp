import React from 'react';
import { View } from 'react-native';

import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import { Icon, Txt } from './ui';

/** icon choices for the profile picture ('' = first letter of the name) */
export const AVATAR_ICONS = [
  '',
  'icon:dumbbell',
  'icon:run',
  'icon:yoga',
  'icon:bike',
  'icon:swim',
  'icon:heart-pulse',
  'icon:lightning-bolt',
  'icon:leaf',
  'icon:star-four-points',
  'icon:crown-outline',
  'icon:paw',
] as const;

export function AvatarCircle({ value, size = 56 }: { value?: string; size?: number }) {
  const { state } = useStore();
  const { colors } = useTheme();
  const v = value ?? state.settings.avatar;
  const icon = v?.startsWith('icon:') ? v.slice(5) : '';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {icon ? (
        <Icon name={icon} size={size * 0.5} color={colors.onPrimary} />
      ) : (
        <Txt style={{ fontSize: size * 0.42, lineHeight: size * 0.52, fontWeight: '600' }} color={colors.onPrimary}>
          {(state.profile.name || '?').slice(0, 1).toUpperCase()}
        </Txt>
      )}
    </View>
  );
}
