// Reusable UI primitives — always driven by theme tokens.

import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from "react-native";

import { useTheme } from "../theme/ThemeContext";
import { radius, shadow, spacing, type } from "../theme/tokens";

export function Card({
  children,
  style,
  testID,
  elevated = true,
}: {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  testID?: string;
  elevated?: boolean;
}) {
  const { colors, mode } = useTheme();
  return (
    <View
      testID={testID}
      style={[
        {
          backgroundColor: colors.surfaceSecondary,
          borderRadius: radius.lg,
          padding: spacing.lg,
          borderWidth: 1,
          borderColor: colors.border,
        },
        elevated ? shadow(mode) : null,
        style as ViewStyle,
      ]}
    >
      {children}
    </View>
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
  style?: ViewStyle;
  fullWidth?: boolean;
  small?: boolean;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  icon,
  disabled,
  loading,
  testID,
  style,
  fullWidth,
  small,
}: ButtonProps) {
  const { colors } = useTheme();

  let bg = colors.brandPrimary;
  let fg = colors.onBrandPrimary;
  let border = "transparent";
  if (variant === "secondary") {
    bg = colors.surfaceTertiary;
    fg = colors.onSurface;
    border = colors.border;
  } else if (variant === "ghost") {
    bg = "transparent";
    fg = colors.onSurface;
    border = colors.border;
  } else if (variant === "danger") {
    bg = colors.error;
    fg = colors.onError;
  }

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderColor: border,
          borderWidth: variant === "primary" || variant === "danger" ? 0 : 1,
          height: small ? 40 : 48,
          borderRadius: radius.pill,
          paddingHorizontal: spacing.xl,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: 8,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          alignSelf: fullWidth ? "stretch" : "flex-start",
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={18} color={fg} />}
          <Text
            style={{
              color: fg,
              fontFamily: type.bodySemi,
              fontSize: small ? 14 : 15,
            }}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function Input({
  label,
  helper,
  error,
  containerStyle,
  ...rest
}: TextInputProps & {
  label?: string;
  helper?: string;
  error?: string;
  containerStyle?: ViewStyle;
}) {
  const { colors } = useTheme();
  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      {label ? (
        <Text
          style={{
            color: colors.onSurface,
            fontFamily: type.bodyMedium,
            fontSize: 13,
          }}
        >
          {label}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={colors.muted}
        {...rest}
        style={[
          {
            borderWidth: 1,
            borderColor: error ? colors.error : colors.border,
            backgroundColor: colors.surfaceSecondary,
            borderRadius: radius.md,
            paddingHorizontal: 14,
            paddingVertical: 12,
            color: colors.onSurface,
            fontFamily: type.body,
            fontSize: 15,
          },
          rest.style as ViewStyle,
        ]}
      />
      {helper && !error ? (
        <Text style={{ color: colors.muted, fontFamily: type.body, fontSize: 12 }}>{helper}</Text>
      ) : null}
      {error ? (
        <Text style={{ color: colors.error, fontFamily: type.body, fontSize: 12 }}>{error}</Text>
      ) : null}
    </View>
  );
}

export function Chip({
  label,
  active,
  onPress,
  color,
  testID,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  color?: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const bg = active ? color ?? colors.brandPrimary : colors.surfaceTertiary;
  const fg = active
    ? color
      ? "#FFFFFF"
      : colors.onBrandPrimary
    : colors.onSurfaceTertiary;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => ({
        paddingHorizontal: 14,
        height: 36,
        borderRadius: radius.pill,
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        opacity: pressed ? 0.85 : 1,
        borderWidth: active ? 0 : 1,
        borderColor: colors.border,
      })}
    >
      <Text style={{ color: fg, fontFamily: type.bodyMedium, fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  color,
  size = 20,
  testID,
  bg,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  color?: string;
  size?: number;
  testID?: string;
  bg?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 40,
        height: 40,
        borderRadius: radius.pill,
        backgroundColor: bg ?? colors.surfaceTertiary,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name={icon} size={size} color={color ?? colors.onSurface} />
    </Pressable>
  );
}

export const styles = StyleSheet.create({});
