import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { Tabs } from "expo-router";
import React from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/src/theme/ThemeContext";
import { weight } from "@/src/theme/tokens";

const TABS = [
  { name: "today", label: "Today", icon: "today", iconOutline: "today-outline" },
  { name: "calendar", label: "Calendar", icon: "calendar", iconOutline: "calendar-outline" },
  { name: "courses", label: "Courses", icon: "book", iconOutline: "book-outline" },
  { name: "ai", label: "AI", icon: "sparkles", iconOutline: "sparkles-outline" },
  { name: "profile", label: "Profile", icon: "person", iconOutline: "person-outline" },
] as const;

export default function TabsLayout() {
  const { colors, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const BAR_H = 62;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: colors.onSurface,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: BAR_H + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 6,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.border,
          backgroundColor: Platform.OS === "ios" ? "transparent" : colors.surfaceSecondary,
        },
        tabBarBackground: () =>
          Platform.OS === "ios" ? (
            <BlurView
              tint={mode === "dark" ? "dark" : "light"}
              intensity={70}
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: colors.surfaceSecondary, opacity: 0.98 },
              ]}
            />
          ),
        tabBarLabelStyle: { fontSize: 11, fontWeight: weight.medium, marginBottom: 4 },
        tabBarIconStyle: { marginTop: 2 },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.label,
            tabBarButton: (props) => (
              // Wrap default button so we can attach testID.
              <Pressable
                {...(props as unknown as React.ComponentProps<typeof Pressable>)}
                testID={`tab-${t.name}`}
              />
            ),
            tabBarIcon: ({ focused, color }) => (
              <Ionicons
                name={focused ? (t.icon as keyof typeof Ionicons.glyphMap) : (t.iconOutline as keyof typeof Ionicons.glyphMap)}
                size={22}
                color={color}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
