import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/src/components/ui";
import { regenerateAllSessions } from "@/src/db/repo";
import { useTheme } from "@/src/theme/ThemeContext";
import { radius, spacing, weight } from "@/src/theme/tokens";
import { storage } from "@/src/utils/storage";

import { ONBOARDING_STORAGE_KEY } from "../index";

export default function OnboardingFinish() {
  const router = useRouter();
  const { colors } = useTheme();
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        await regenerateAllSessions();
        await storage.setItem(ONBOARDING_STORAGE_KEY, true);
      } finally {
        setBusy(false);
      }
    })();
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top", "bottom"]}>
      <View style={{ flex: 1, padding: spacing.xl, justifyContent: "center", alignItems: "center", gap: 20 }}>
        {busy ? (
          <>
            <ActivityIndicator color={colors.brandPrimary} size="large" />
            <Text style={{ color: colors.onSurface, fontSize: 16, fontWeight: weight.medium }}>
              Setting things up…
            </Text>
          </>
        ) : (
          <>
            <View
              style={{
                width: 100,
                height: 100,
                borderRadius: radius.pill,
                backgroundColor: colors.success + "22",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="checkmark-circle" size={72} color={colors.success} />
            </View>
            <Text
              style={{
                color: colors.onSurface,
                fontSize: 28,
                fontWeight: weight.bold,
                letterSpacing: -0.4,
                textAlign: "center",
              }}
            >
              You&apos;re all set!
            </Text>
            <Text
              style={{
                color: colors.muted,
                fontSize: 15,
                textAlign: "center",
                lineHeight: 22,
                paddingHorizontal: spacing.lg,
              }}
            >
              Class sessions have been generated for your semester. You can now mark attendance from
              the Today screen.
            </Text>
            <Button
              testID="onboarding-open-today"
              label="Open Today"
              icon="arrow-forward"
              onPress={() => router.replace("/(tabs)/today")}
              fullWidth
              style={{ marginTop: spacing.lg }}
            />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
