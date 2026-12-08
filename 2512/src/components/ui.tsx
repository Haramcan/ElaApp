import Ionicons from '@expo/vector-icons/Ionicons';
import React, { type ComponentProps } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';

import { font, radius, useTheme } from '../lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type TxtVariant = 'display' | 'hero' | 'title' | 'h2' | 'body' | 'small' | 'label' | 'quote';

export function Txt({ variant = 'body', color, style, children, numberOfLines }: { variant?: TxtVariant; color?: string; style?: StyleProp<TextStyle>; children: React.ReactNode; numberOfLines?: number }) {
  const { colors } = useTheme();
  const base: Record<TxtVariant, TextStyle> = {
    display: { fontFamily: font.serif, fontSize: 54, lineHeight: 60, letterSpacing: -1.2 },
    hero: { fontFamily: font.serif, fontSize: 34, lineHeight: 40, letterSpacing: -0.6 },
    title: { fontFamily: font.serif, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
    h2: { fontFamily: font.serifMedium, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
    body: { fontFamily: font.sans, fontSize: 16, lineHeight: 25 },
    small: { fontFamily: font.sans, fontSize: 13.5, lineHeight: 19, color: colors.muted },
    label: { fontFamily: font.sansMedium, fontSize: 11.5, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.muted },
    quote: { fontFamily: font.serifItalic, fontSize: 18, lineHeight: 28 },
  };
  return (
    <Text numberOfLines={numberOfLines} style={[{ color: colors.text }, base[variant], color ? { color } : null, style]}>
      {children}
    </Text>
  );
}

/**
 * primary: ink pill (one per screen) · accent: coloured · secondary: hairline outline
 * ghost: plain text · danger: quiet red text
 */
export function Button({ title, icon, onPress, variant = 'primary', loading, disabled, style }: { title: string; icon?: IconName; onPress: () => void; variant?: 'primary' | 'accent' | 'secondary' | 'danger' | 'ghost'; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const bg = { primary: colors.text, accent: colors.primary, secondary: 'transparent', danger: 'transparent', ghost: 'transparent' }[variant];
  const fg = { primary: colors.bg, accent: colors.onPrimary, secondary: colors.text, danger: colors.danger, ghost: colors.muted }[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        { backgroundColor: bg, borderRadius: 999, paddingVertical: 14, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: disabled ? 0.4 : pressed ? 0.8 : 1, transform: [{ scale: pressed && !disabled ? 0.97 : 1 }] },
        variant === 'secondary' ? { borderWidth: 1, borderColor: colors.border } : null,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={17} color={fg} /> : null}
      <Text style={{ color: fg, fontSize: 15, fontFamily: font.sansSemi, letterSpacing: 0.1 }}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, onPress, color, size = 21, filled, style, label }: { icon: IconName; onPress: () => void; color?: string; size?: number; filled?: boolean; style?: StyleProp<ViewStyle>; label?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityLabel={label}
      style={({ pressed }) => [
        { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: filled ? colors.card : 'transparent', opacity: pressed ? 0.55 : 1 },
        style,
      ]}
    >
      <Ionicons name={icon} size={size} color={color ?? colors.text} />
    </Pressable>
  );
}

/** quiet pill – filled ink when active */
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
        backgroundColor: active ? colors.text : 'transparent',
        borderWidth: 1,
        borderColor: active ? colors.text : colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {icon ? <Ionicons name={icon} size={14} color={active ? colors.bg : colors.muted} /> : null}
      <Text style={{ color: active ? colors.bg : colors.text, fontFamily: font.sansMedium, fontSize: 13.5 }}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return <View style={[{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 18 }, style]}>{children}</View>;
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const { colors } = useTheme();
  return <View style={{ height: 1, backgroundColor: colors.hairline, marginLeft: inset }} />;
}

/** calm list row: icon · text · optional value/chevron */
export function ListRow({ icon, title, sub, onPress, right, tint }: { icon?: IconName; title: string; sub?: string; onPress?: () => void; right?: React.ReactNode; tint?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}>
      {icon ? <Ionicons name={icon} size={20} color={tint ?? colors.muted} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 15.5 }} numberOfLines={1}>{title}</Text>
        {sub ? <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13, marginTop: 1 }} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {right}
      {onPress && !right ? <Ionicons name="chevron-forward" size={16} color={colors.faint} /> : null}
    </Pressable>
  );
}

export function Field({ label, icon, multiline, ...props }: TextInputProps & { label: string; icon?: IconName }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {label ? <Txt variant="label">{label}</Txt> : null}
      <View style={{ flexDirection: 'row', alignItems: multiline ? 'flex-start' : 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14 }}>
        {icon ? <Ionicons name={icon} size={17} color={colors.faint} style={multiline ? { marginTop: 15 } : undefined} /> : null}
        <TextInput
          placeholderTextColor={colors.faint}
          multiline={multiline}
          {...props}
          style={[{ flex: 1, minWidth: 0, color: colors.text, fontSize: 16, fontFamily: font.sans, paddingVertical: 14 }, multiline ? { minHeight: 110, textAlignVertical: 'top' } : null]}
        />
      </View>
    </View>
  );
}
