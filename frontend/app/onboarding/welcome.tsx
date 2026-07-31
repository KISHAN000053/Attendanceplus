import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/src/components/ui";
import { useTheme } from "@/src/theme/ThemeContext";
import { radius, spacing, weight } from "@/src/theme/tokens";

export default function Welcome() {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <LinearGradient
        colors={["#1a3a6b", "#0d1f3c", "#000000"]}
        locations={[0, 0.45, 1]}
        style={{ flex: 1 }}
      >
          <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
            <View
              style={{ flex: 1, justifyContent: "space-between", padding: spacing.xl }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: radius.pill,
                    backgroundColor: "rgba(255,255,255,0.15)",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.3)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="calendar" size={18} color="#FFF" />
                </View>
                <Text
                  style={{
                    color: "#FFF",
                    fontSize: 16,
                    fontWeight: weight.semibold,
                    letterSpacing: 0.3,
                  }}
                >
                  Attendance+
                </Text>
              </View>

              <View>
                <Text
                  style={{
                    color: "#FFF",
                    fontSize: 40,
                    fontWeight: weight.bold,
                    letterSpacing: -0.5,
                    lineHeight: 46,
                  }}
                >
                  Your semester,{"\n"}beautifully tracked.
                </Text>
                <Text
                  style={{
                    color: "rgba(255,255,255,0.85)",
                    fontSize: 16,
                    marginTop: 14,
                    lineHeight: 22,
                  }}
                >
                  A completely offline attendance companion. No login. No cloud.
                  Everything stays on your device.
                </Text>

                <Pressable
                  testID="onboarding-get-started"
                  onPress={() => router.push("/onboarding/semester")}
                  style={({ pressed }) => ({
                    marginTop: spacing.xl,
                    backgroundColor: "#FFF",
                    height: 54,
                    borderRadius: radius.pill,
                    alignItems: "center",
                    justifyContent: "center",
                    flexDirection: "row",
                    gap: 10,
                    opacity: pressed ? 0.9 : 1,
                  })}
                >
                  <Text style={{ color: "#0a0a0a", fontSize: 16, fontWeight: weight.semibold }}>
                    Get Started
                  </Text>
                  <Ionicons name="arrow-forward" size={20} color="#0a0a0a" />
                </Pressable>
                <Text
                  style={{
                    color: "rgba(255,255,255,0.7)",
                    textAlign: "center",
                    marginTop: 14,
                    fontSize: 12,
                  }}
                >
                  Works fully offline · Zero permissions to start
                </Text>
              </View>
            </View>
          </SafeAreaView>
        </LinearGradient>
    </View>
  );
}
