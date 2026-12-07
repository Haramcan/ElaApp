import Ionicons from '@expo/vector-icons/Ionicons';
import React, { type ComponentProps } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';

import { radius, useTheme } from '../lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type TxtVariant = 'hero' | 'title' | 'h2' | 'body' | 'small' | 'label';

export function Txt({ variant = 'body', color, style, children, numberOfLines }: { variant?: TxtVariant; color?: string; style?: StyleProp<TextStyle>; children: React.ReactNode; numberOfLines?: number }) {
  const { colors } = useTheme();
  const base: Record<TxtVariant, TextStyle> = {
    hero: { fontSize: 34, fontWeight: '800', letterSpacing: -0.5 },
    title: { fontSize: 24, fontWeight: '700', letterSpacing: -0.3 },
    h2: { fontSize: 18, fontWeight: '700' },
    body: { fontSize: 16, lineHeight: 23 },
    small: { fontSize: 13.5, lineHeight: 19, color: colors.muted },
    label: { fontSize: 12.5, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', color: colors.muted },
  };
  return (
    <Text numberOfLines={numberOfLines} style={[{ color: colors.text }, base[variant], color ? { color } : null, style]}>
      {children}
    </Text>
  );
}

export function Button({ title, icon, onPress, variant = 'primary', loading, disabled, style }: { title: string; icon?: IconName; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const bg = { primary: colors.primary, secondary: colors.primarySoft, danger: 'transparent', ghost: 'transparent' }[variant];
  const fg = { primary: colors.onPrimary, secondary: colors.primary, danger: colors.danger, ghost: colors.muted }[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        { backgroundColor: bg, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        variant === 'danger' ? { borderWidth: 1, borderColor: colors.danger } : null,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={19} color={fg} /> : null}
      <Text style={{ color: fg, fontSize: 16, fontWeight: '700' }}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, onPress, color, size = 22, filled, style, label }: { icon: IconName; onPress: () => void; color?: string; size?: number; filled?: boolean; style?: StyleProp<ViewStyle>; label?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityLabel={label}
      style={({ pressed }) => [
        { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: filled ? colors.card : 'transparent', opacity: pressed ? 0.6 : 1 },
        filled ? { borderWidth: 1, borderColor: colors.border } : null,
        style,
      ]}
    >
      <Ionicons name={icon} size={size} color={color ?? colors.text} />
    </Pressable>
  );
}

export function Chip({ label, icon, active, onPress }: { label: string; icon?: IconName; active?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: active ? colors.primary : colors.card,
        borderWidth: 1,
        borderColor: active ? colors.primary : colors.border,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      {icon ? <Ionicons name={icon} size={15} color={active ? colors.onPrimary : colors.primary} /> : null}
      <Text style={{ color: active ? colors.onPrimary : colors.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return <View style={[{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: colors.border }, style]}>{children}</View>;
}

export function Field({ label, icon, multiline, ...props }: TextInputProps & { label: string; icon?: IconName }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="label">{label}</Txt>
      <View style={{ flexDirection: 'row', alignItems: multiline ? 'flex-start' : 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 }}>
        {icon ? <Ionicons name={icon} size={18} color={colors.muted} style={multiline ? { marginTop: 14 } : undefined} /> : null}
        <TextInput
          placeholderTextColor={colors.muted}
          multiline={multiline}
          {...props}
          style={[{ flex: 1, color: colors.text, fontSize: 16, paddingVertical: 13 }, multiline ? { minHeight: 110, textAlignVertical: 'top' } : null]}
        />
      </View>
    </View>
  );
}
