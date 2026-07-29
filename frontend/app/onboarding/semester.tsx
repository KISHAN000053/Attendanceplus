import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { DateField } from "@/src/components/DateField";
import { useToast } from "@/src/components/Toast";
import { Button, Input } from "@/src/components/ui";
import { createSemester } from "@/src/db/repo";
import { addDays, toISODate } from "@/src/lib/date";
import { useTheme } from "@/src/theme/ThemeContext";
import { spacing, weight } from "@/src/theme/tokens";

export default function OnboardingSemester() {
  const router = useRouter();
  const { colors } = useTheme();
  const toast = useToast();
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const today = useMemo(() => new Date(), []);
  const [start, setStart] = useState<string>(toISODate(today));
  const [end, setEnd] = useState<string>(toISODate(addDays(today, 120)));
  const [saving, setSaving] = useState(false);

  const canSubmit = name.trim().length > 0 && number.trim().length > 0 && start && end && start <= end;

  async function onNext() {
    if (!canSubmit) {
      toast.show("Please fill all fields correctly", "error");
      return;
    }
    setSaving(true);
    try {
      await createSemester({
        name: name.trim(),
        number: parseInt(number, 10) || 1,
        start_date: start,
        end_date: end,
      });
      router.push("/onboarding/holidays");
    } catch (e) {
      toast.show("Could not create semester", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xxxl }}
          keyboardShouldPersistTaps="handled"
        >
          <StepBadge current={1} total={4} colors={colors} />
          <Text
            style={{
              color: colors.onSurface,
              fontSize: 30,
              fontWeight: weight.bold,
              letterSpacing: -0.4,
              marginTop: spacing.lg,
            }}
          >
            Create your semester
          </Text>
          <Text style={{ color: colors.muted, fontSize: 15, marginTop: 6, lineHeight: 22 }}>
            Set the timeline of your current semester. Class sessions will be generated automatically
            for this range.
          </Text>

          <View style={{ gap: spacing.lg, marginTop: spacing.xl }}>
            <Input
              testID="semester-name-input"
              label="Semester Name"
              placeholder="e.g. Autumn 2025"
              value={name}
              onChangeText={setName}
            />
            <Input
              testID="semester-number-input"
              label="Semester Number"
              placeholder="e.g. 3"
              keyboardType="number-pad"
              value={number}
              onChangeText={(t) => setNumber(t.replace(/[^0-9]/g, ""))}
            />
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <DateField testID="semester-start-date" label="Start Date" value={start} onChange={setStart} />
              </View>
              <View style={{ flex: 1 }}>
                <DateField testID="semester-end-date" label="End Date" value={end} onChange={setEnd} minimumDate={start ? new Date(start) : undefined} />
              </View>
            </View>
          </View>

          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: spacing.xxl }}>
            <Button label="Back" variant="ghost" icon="chevron-back" onPress={() => router.back()} />
            <Button
              testID="onboarding-semester-next"
              label={saving ? "Saving..." : "Continue"}
              icon="arrow-forward"
              onPress={onNext}
              disabled={!canSubmit || saving}
              loading={saving}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function StepBadge({
  current,
  total,
  colors,
}: {
  current: number;
  total: number;
  colors: ReturnType<typeof useTheme>["colors"];
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
      }}
    >
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={{
            width: i + 1 === current ? 22 : 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: i + 1 <= current ? colors.brandPrimary : colors.surfaceTertiary,
          }}
        />
      ))}
    </View>
  );
}
