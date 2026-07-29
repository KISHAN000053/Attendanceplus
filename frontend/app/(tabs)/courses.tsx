// Courses tab — list of course cards with attendance ring.

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { Card } from "@/src/components/ui";
import { Course } from "@/src/db";
import {
  CourseStats,
  courseStats,
  getActiveSemester,
  listCourses,
  listSchedules,
} from "@/src/db/repo";
import { WEEKDAY_NAMES, formatTime12h } from "@/src/lib/date";
import { useTheme } from "@/src/theme/ThemeContext";
import { radius, shadow, spacing, weight } from "@/src/theme/tokens";

interface Row extends Course {
  schedule: string;
  stats: CourseStats;
}

export default function CoursesTab() {
  const router = useRouter();
  const { colors, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<Row[]>([]);

  const load = useCallback(async () => {
    const s = await getActiveSemester();
    if (!s) {
      setRows([]);
      return;
    }
    const courses = await listCourses(s.id);
    const out: Row[] = [];
    for (const c of courses) {
      const sc = await listSchedules(c.id);
      const summary =
        sc
          .map((x) => `${WEEKDAY_NAMES[x.weekday]} ${formatTime12h(x.start_time)}`)
          .join(" · ") || "No schedule";
      out.push({ ...c, schedule: summary, stats: await courseStats(c.id) });
    }
    setRows(out);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.surface }}>
        <View
          style={{
            paddingHorizontal: spacing.xl,
            paddingTop: spacing.md,
            paddingBottom: spacing.md,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <View>
            <Text style={{ color: colors.muted, fontSize: 13 }}>Courses</Text>
            <Text
              style={{
                color: colors.onSurface,
                fontSize: 26,
                fontWeight: weight.bold,
                letterSpacing: -0.4,
              }}
            >
              This semester
            </Text>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingBottom: 62 + insets.bottom + 96,
          gap: spacing.md,
        }}
      >
        {rows.length === 0 ? (
          <Card style={{ alignItems: "center", padding: spacing.xl, gap: 10 }}>
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: radius.pill,
                backgroundColor: colors.surfaceTertiary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="book-outline" size={26} color={colors.muted} />
            </View>
            <Text style={{ color: colors.onSurface, fontSize: 18, fontWeight: weight.semibold }}>
              No courses yet
            </Text>
            <Text style={{ color: colors.muted, fontSize: 14, textAlign: "center" }}>
              Tap the + button to add your first course.
            </Text>
          </Card>
        ) : (
          rows.map((r) => <CourseCard key={r.id} row={r} onPress={() => router.push(`/course/${r.id}`)} />)
        )}
      </ScrollView>

      <Pressable
        onPress={() => router.push("/course/edit")}
        testID="courses-add-fab"
        style={({ pressed }) => [
          {
            position: "absolute",
            right: spacing.xl,
            bottom: 62 + insets.bottom + 20,
            width: 56,
            height: 56,
            borderRadius: radius.pill,
            backgroundColor: colors.brandPrimary,
            alignItems: "center",
            justifyContent: "center",
            opacity: pressed ? 0.9 : 1,
          },
          shadow(mode),
        ]}
      >
        <Ionicons name="add" size={26} color={colors.onBrandPrimary} />
      </Pressable>
    </View>
  );
}

function CourseCard({ row, onPress }: { row: Row; onPress: () => void }) {
  const { colors } = useTheme();
  const pct = row.stats.percentage;
  const target = row.target_attendance ?? 75;
  const isGood = row.stats.total_held === 0 || pct >= target;
  const ringColor = isGood ? colors.success : colors.warning;

  // Predict how many more can I skip / must attend.
  //   safeSkips: additional absents while staying >= target
  //   mustAttend: consecutive presents needed to reach target
  const advice = predictAdvice(row.stats.present, row.stats.absent, target);
  return (
    <Pressable onPress={onPress} testID={`course-card-${row.id}`}>
      <Card style={{ gap: spacing.md, padding: spacing.lg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text
              style={{ color: colors.onSurface, fontSize: 18, fontWeight: weight.semibold, letterSpacing: -0.2 }}
              numberOfLines={2}
            >
              {row.name}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>
              {row.code ? `${row.code} · ` : ""}
              {row.faculty ?? "No faculty"}
            </Text>
          </View>
          <ProgressRing pct={row.stats.total_held === 0 ? 0 : pct} color={ringColor} size={64} />
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          <Chip label={row.schedule} icon="calendar-outline" />
          <Chip
            label={`Target ${target}%`}
            icon="trophy-outline"
            color={colors.brandTertiary}
          />
          <Chip
            label={`${row.stats.present}P · ${row.stats.absent}A · ${row.stats.cancelled}C`}
            icon="analytics-outline"
          />
        </View>

        {row.stats.total_held > 0 ? (
          <View
            style={{
              padding: 10,
              borderRadius: radius.md,
              backgroundColor: (advice.kind === "safe" ? colors.success : colors.warning) + "15",
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
            }}
          >
            <Ionicons
              name={advice.kind === "safe" ? "shield-checkmark" : "warning-outline"}
              size={14}
              color={advice.kind === "safe" ? colors.success : colors.warning}
            />
            <Text
              style={{
                color: advice.kind === "safe" ? colors.success : colors.warning,
                fontSize: 12,
                fontWeight: weight.medium,
                flex: 1,
              }}
            >
              {advice.message}
            </Text>
          </View>
        ) : null}
      </Card>
    </Pressable>
  );
}

function predictAdvice(present: number, absent: number, target: number): {
  kind: "safe" | "risk";
  message: string;
} {
  const held = present + absent;
  const pct = held === 0 ? 0 : (present / held) * 100;
  if (pct >= target) {
    // How many more absents until we drop below target?
    // (present) / (present + absent + k) >= target/100
    // present*100 >= target*(present+absent+k)
    // k <= present*100/target - present - absent
    const k = Math.floor((present * 100) / target - present - absent);
    if (k <= 0) {
      return { kind: "safe", message: "You're right at the target — attend the next class." };
    }
    return {
      kind: "safe",
      message: `You can skip ${k} more class${k === 1 ? "" : "es"} and stay above ${target}%.`,
    };
  }
  // How many consecutive presents needed?
  // (present + k) / (present + absent + k) >= target/100
  // (present + k)*100 >= target*(present + absent + k)
  // k*(100 - target) >= target*(present + absent) - 100*present
  const denom = 100 - target;
  if (denom <= 0) {
    return { kind: "risk", message: "Target is 100% — you cannot recover." };
  }
  const k = Math.ceil((target * (present + absent) - 100 * present) / denom);
  return {
    kind: "risk",
    message: `Attend the next ${k} class${k === 1 ? "" : "es"} in a row to hit ${target}%.`,
  };
}

function Chip({
  label,
  icon,
  color,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color?: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 10,
        height: 26,
        borderRadius: radius.pill,
        backgroundColor: color ?? colors.surfaceTertiary,
      }}
    >
      <Ionicons name={icon} size={12} color={colors.onSurfaceTertiary} />
      <Text style={{ color: colors.onSurfaceTertiary, fontSize: 12, fontWeight: weight.medium }}>
        {label}
      </Text>
    </View>
  );
}

// Simple donut-style ring using overlayed circles.
function ProgressRing({ pct, color, size }: { pct: number; color: string; size: number }) {
  const { colors } = useTheme();
  const stroke = 6;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: stroke,
        borderColor: colors.surfaceTertiary,
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
      }}
    >
      <View
        style={{
          position: "absolute",
          top: -stroke,
          left: -stroke,
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: stroke,
          borderColor: "transparent",
          borderTopColor: color,
          borderRightColor: pct > 25 ? color : "transparent",
          borderBottomColor: pct > 50 ? color : "transparent",
          borderLeftColor: pct > 75 ? color : "transparent",
          transform: [{ rotate: `${45 + pct * 3.6 * 0}deg` }],
        }}
      />
      <Text style={{ color: colors.onSurface, fontSize: 13, fontWeight: weight.bold }}>
        {pct.toFixed(0)}%
      </Text>
    </View>
  );
}
