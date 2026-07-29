import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { StepBadge } from "./semester";
import { Button, Card } from "@/src/components/ui";
import { Course } from "@/src/db";
import { getActiveSemester, listCourses, listSchedules } from "@/src/db/repo";
import { WEEKDAY_NAMES, formatTime12h } from "@/src/lib/date";
import { useTheme } from "@/src/theme/ThemeContext";
import { radius, spacing, weight } from "@/src/theme/tokens";

interface CourseRow extends Course {
  scheduleSummary: string;
}

export default function OnboardingCourses() {
  const router = useRouter();
  const { colors } = useTheme();
  const [rows, setRows] = useState<CourseRow[]>([]);
  const [semesterId, setSemesterId] = useState<number | null>(null);

  const load = useCallback(async () => {
    const s = await getActiveSemester();
    if (!s) return;
    setSemesterId(s.id);
    const courses = await listCourses(s.id);
    const out: CourseRow[] = [];
    for (const c of courses) {
      const sc = await listSchedules(c.id);
      const summary = sc
        .map((s) => `${WEEKDAY_NAMES[s.weekday]} ${formatTime12h(s.start_time)}`)
        .join(" · ") || "No schedule yet";
      out.push({ ...c, scheduleSummary: summary });
    }
    setRows(out);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xxxl }}>
        <StepBadge current={3} total={4} colors={colors} />
        <Text
          style={{
            color: colors.onSurface,
            fontSize: 30,
            fontWeight: weight.bold,
            letterSpacing: -0.4,
            marginTop: spacing.lg,
          }}
        >
          Add your courses
        </Text>
        <Text style={{ color: colors.muted, fontSize: 15, marginTop: 6, lineHeight: 22 }}>
          Add each course with its weekly schedule. Class sessions will be generated automatically.
        </Text>

        <Pressable
          testID="onboarding-add-course-cta"
          onPress={() => router.push("/course/edit")}
          style={({ pressed }) => ({
            marginTop: spacing.xl,
            padding: spacing.lg,
            borderRadius: radius.lg,
            borderWidth: 1.5,
            borderStyle: "dashed",
            borderColor: colors.borderStrong,
            backgroundColor: colors.surfaceTertiary,
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: radius.pill,
              backgroundColor: colors.brandPrimary,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="add" size={22} color={colors.onBrandPrimary} />
          </View>
          <Text style={{ color: colors.onSurface, fontWeight: weight.semibold, fontSize: 15 }}>
            Add Course
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>Name, faculty, weekly schedule…</Text>
        </Pressable>

        {rows.length > 0 && (
          <View style={{ marginTop: spacing.xl, gap: spacing.md }}>
            <Text style={{ color: colors.onSurface, fontSize: 16, fontWeight: weight.semibold }}>
              Added ({rows.length})
            </Text>
            {rows.map((c) => (
              <Pressable key={c.id} onPress={() => router.push(`/course/${c.id}`)}>
                <Card style={{ gap: 6 }}>
                  <Text style={{ color: colors.onSurface, fontSize: 17, fontWeight: weight.semibold }}>
                    {c.name}
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 13 }}>
                    {c.code ? `${c.code} · ` : ""}
                    {c.faculty ?? "No faculty"}
                  </Text>
                  <Text style={{ color: colors.onSurfaceTertiary, fontSize: 13, marginTop: 4 }}>
                    {c.scheduleSummary}
                  </Text>
                </Card>
              </Pressable>
            ))}
          </View>
        )}

        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: spacing.xxl }}>
          <Button label="Back" variant="ghost" icon="chevron-back" onPress={() => router.back()} />
          <Button
            label={rows.length > 0 ? "Finish setup" : "Skip"}
            icon="arrow-forward"
            onPress={() => router.push("/onboarding/finish")}
            testID="onboarding-courses-finish"
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
