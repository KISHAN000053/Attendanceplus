// Tiny top-of-app toast queue — used because we never use Alert.

import { Ionicons } from "@expo/vector-icons";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../theme/ThemeContext";
import { radius, shadow, type } from "../theme/tokens";

type ToastVariant = "success" | "error" | "info";
interface Toast {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  show: (message: string, variant?: ToastVariant) => void;
}
const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(0);
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();

  const show = useCallback((message: string, variant: ToastVariant = "info") => {
    const id = ++idRef.current;
    setToasts((prev) => [...prev, { id, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { paddingTop: insets.top + 12, alignItems: "center" },
        ]}
      >
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} colors={colors} mode={mode} />
        ))}
      </View>
    </ToastContext.Provider>
  );
}

function ToastItem({
  toast,
  colors,
  mode,
}: {
  toast: Toast;
  colors: ReturnType<typeof useTheme>["colors"];
  mode: "light" | "dark";
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-12)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start();
  }, [opacity, translateY]);

  const iconName =
    toast.variant === "success"
      ? "checkmark-circle"
      : toast.variant === "error"
        ? "alert-circle"
        : "information-circle";
  const iconColor =
    toast.variant === "success"
      ? colors.success
      : toast.variant === "error"
        ? colors.error
        : colors.info;
  return (
    <Animated.View
      style={[
        {
          marginTop: 8,
          maxWidth: "92%",
          paddingHorizontal: 14,
          paddingVertical: 12,
          backgroundColor: colors.surfaceSecondary,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.border,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          opacity,
          transform: [{ translateY }],
        },
        shadow(mode),
      ]}
    >
      <Ionicons name={iconName} size={20} color={iconColor} />
      <Text style={{ color: colors.onSurface, fontFamily: type.bodyMedium, fontSize: 14 }}>
        {toast.message}
      </Text>
    </Animated.View>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
