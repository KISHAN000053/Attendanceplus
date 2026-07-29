import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/src/theme/ThemeContext";
import { radius, spacing, weight } from "@/src/theme/tokens";

const AI_IMG = "https://images.pexels.com/photos/8386437/pexels-photo-8386437.jpeg";

export default function AIScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top"]}>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: spacing.xl,
          paddingBottom: 62 + insets.bottom + spacing.xl,
          gap: spacing.lg,
        }}
      >
        <View
          style={{
            width: 260,
            height: 260,
            borderRadius: radius.xl,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Image source={{ uri: AI_IMG }} style={StyleSheet.absoluteFill} contentFit="cover" />
        </View>
        <View
          style={{
            paddingHorizontal: 12,
            height: 26,
            borderRadius: radius.pill,
            backgroundColor: colors.calendarEvents + "22",
            justifyContent: "center",
            alignItems: "center",
            flexDirection: "row",
            gap: 6,
          }}
        >
          <Ionicons name="sparkles" size={12} color={colors.calendarEvents} />
          <Text style={{ color: colors.calendarEvents, fontSize: 12, fontWeight: weight.semibold }}>
            Coming Soon
          </Text>
        </View>
        <Text
          style={{
            color: colors.onSurface,
            fontSize: 26,
            fontWeight: weight.bold,
            letterSpacing: -0.4,
            textAlign: "center",
          }}
        >
          Offline AI Assistant
        </Text>
        <Text
          style={{
            color: colors.muted,
            fontSize: 15,
            textAlign: "center",
            lineHeight: 22,
            paddingHorizontal: spacing.md,
          }}
        >
          Future updates will include an on-device assistant that helps you plan classes, summarise
          notes and predict attendance — all without an internet connection.
        </Text>
      </View>
    </SafeAreaView>
  );
}
