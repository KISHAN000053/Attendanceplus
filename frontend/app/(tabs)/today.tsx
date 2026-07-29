import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { EditSessionSheet, EditSessionSheetRef } from "@/src/components/EditSessionSheet";
import { useToast } from "@/src/components/Toast";
import { Card } from "@/src/components/ui";
import { AttendanceStatus, Semester } from "@/src/db";
import {
  SessionWithCourse,
  getActiveSemester,
  listSessionsOn,
  overallStats,
  setSessionStatus,
} from "@/src/db/repo";
import {
  addDays,
  formatTime12h,
  greeting,
  prettyDateFull,
  todayISO,
  toISODate,
  WEEKDAY_NAMES,
} from "@/src/lib/date";
import { useTheme } from "@/src/theme/ThemeContext";
import { radius, shadow, spacing, weight } from "@/src/theme/tokens";

const EMPTY_IMG =
  "https://images.unsplash.com/photo-1632429966927-12c46c16f130?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1ODF8MHwxfHNlYXJjaHwyfHxlbXB0eSUyMGNoYWlyJTIwc3VubGlnaHQlMjBhZXN0aGV0aWN8ZW58MHx8fHwxNzg1MzA3MjA2fDA&ixlib=rb-4.1.0&q=85";

export default function TodayScreen() {
  const router = useRouter();
  const { colors, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const editSheet = useRef<EditSessionSheetRef>(null);

  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [sessions, setSessions] = useState<SessionWithCourse[]>([]);
  const [semester, setSemester] = useState<Semester | null>(null);
  const [overall, setOverall] = useState<{ percentage: number; total_held: number } | null>(null);

  const reload = useCallback(async () => {
    const s = await getActiveSemester();
    setSemester(s);
    if (s) {
      setSessions(await listSessionsOn(selectedDate, s.id));
      const stats = await overallStats(s.id);
      setOverall({ percentage: stats.percentage, total_held: stats.total_held });
    }
  }, [selectedDate]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const dates = useMemo(() => {
    const anchor = new Date();
    const days: { iso: string; label: string; day: string }[] = [];
    for (let i = -3; i <= 3; i++) {
      const d = addDays(anchor, i);
      days.push({
        iso: toISODate(d),
        label: String(d.getDate()),
        day: WEEKDAY_NAMES[d.getDay()],
      });
    }
    return days;
  }, []);

  const isToday = selectedDate === todayISO();

  async function markStatus(session: SessionWithCourse, s: AttendanceStatus) {
    // toggle off if already set to same
    const next: AttendanceStatus = session.status === s ? "unmarked" : s;
    await setSessionStatus(session.id, next);
    Haptics.impactAsync(
      s === "present"
        ? Haptics.ImpactFeedbackStyle.Light
        : s === "absent"
          ? Haptics.ImpactFeedbackStyle.Medium
          : Haptics.ImpactFeedbackStyle.Soft,
    ).catch(() => {});
    reload();
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.surface }}>
        <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.md }}>
          <Text style={{ color: colors.muted, fontSize: 14 }}>{greeting()}</Text>
          <Text
            style={{
              color: colors.onSurface,
              fontSize: 30,
              fontWeight: weight.bold,
              letterSpacing: -0.5,
              marginTop: 4,
            }}
          >
            {prettyDateFull(selectedDate)}
          </Text>
          {semester ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }}>
              <View
                style={{
                  paddingHorizontal: 10,
                  height: 26,
                  borderRadius: radius.pill,
                  backgroundColor: colors.surfaceTertiary,
                  justifyContent: "center",
                }}
              >
                <Text style={{ color: colors.onSurfaceTertiary, fontSize: 12, fontWeight: weight.medium }}>
                  {semester.name} · Sem {semester.number}
                </Text>
              </View>
              {overall && overall.total_held > 0 ? (
                <View
                  style={{
                    paddingHorizontal: 10,
                    height: 26,
                    borderRadius: radius.pill,
                    backgroundColor:
                      overall.percentage >= 75 ? colors.success + "22" : colors.warning + "22",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      color: overall.percentage >= 75 ? colors.success : colors.warning,
                      fontSize: 12,
                      fontWeight: weight.semibold,
                    }}
                  >
                    Overall {overall.percentage.toFixed(1)}%
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing.xl, gap: 10, paddingVertical: spacing.lg }}
        >
          {dates.map((d) => {
            const active = d.iso === selectedDate;
            const isTodayCell = d.iso === todayISO();
            return (
              <Pressable
                key={d.iso}
                testID={`date-pill-${d.iso}`}
                onPress={() => setSelectedDate(d.iso)}
                style={{
                  width: 56,
                  height: 76,
                  borderRadius: radius.lg,
                  backgroundColor: active ? colors.brandPrimary : colors.surfaceSecondary,
                  borderWidth: 1,
                  borderColor: active ? colors.brandPrimary : colors.border,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                }}
              >
                <Text
                  style={{
                    color: active ? colors.onBrandPrimary : colors.muted,
                    fontSize: 11,
                    fontWeight: weight.medium,
                  }}
                >
                  {d.day.toUpperCase()}
                </Text>
                <Text
                  style={{
                    color: active ? colors.onBrandPrimary : colors.onSurface,
                    fontSize: 20,
                    fontWeight: weight.bold,
                  }}
                >
                  {d.label}
                </Text>
                {isTodayCell && (
                  <View
                    style={{
                      width: 4,
                      height: 4,
                      borderRadius: 2,
                      backgroundColor: active ? colors.onBrandPrimary : colors.calendarToday,
                    }}
                  />
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </SafeAreaView>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingBottom: 62 + insets.bottom + 96,
          gap: spacing.md,
        }}
      >
        {sessions.length === 0 ? (
          <EmptyState
            onAdd={() => router.push("/course/edit")}
            colors={colors}
            isToday={isToday}
          />
        ) : (
          sessions.map((s) => (
            <TimetableCard
              key={s.id}
              session={s}
              onMark={(status) => markStatus(s, status)}
              onEdit={() => editSheet.current?.open(s)}
            />
          ))
        )}
      </ScrollView>

      {/* FAB */}
      <Pressable
        onPress={() => router.push("/course/edit")}
        testID="today-add-course-fab"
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

      <EditSessionSheet ref={editSheet} onSaved={reload} />
    </View>
  );
}

function EmptyState({
  onAdd,
  colors,
  isToday,
}: {
  onAdd: () => void;
  colors: ReturnType<typeof useTheme>["colors"];
  isToday: boolean;
}) {
  return (
    <View
      style={{
        marginTop: spacing.xl,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: spacing.lg,
        gap: 14,
      }}
    >
      <View
        style={{
          width: 220,
          height: 220,
          borderRadius: radius.xl,
          overflow: "hidden",
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        <Image source={{ uri: EMPTY_IMG }} style={StyleSheet.absoluteFill} contentFit="cover" />
      </View>
      <Text
        style={{
          color: colors.onSurface,
          fontSize: 20,
          fontWeight: weight.semibold,
          textAlign: "center",
          marginTop: spacing.md,
        }}
      >
        {isToday ? "No classes scheduled today" : "No classes on this day"}
      </Text>
      <Text style={{ color: colors.muted, fontSize: 14, textAlign: "center", lineHeight: 20 }}>
        Add a course with its weekly schedule and sessions will appear here automatically.
      </Text>
      <Pressable
        onPress={onAdd}
        testID="empty-add-course"
        style={({ pressed }) => ({
          marginTop: spacing.md,
          paddingHorizontal: 24,
          height: 46,
          borderRadius: radius.pill,
          backgroundColor: colors.brandPrimary,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: 8,
          opacity: pressed ? 0.9 : 1,
        })}
      >
        <Ionicons name="add" size={20} color={colors.onBrandPrimary} />
        <Text style={{ color: colors.onBrandPrimary, fontWeight: weight.semibold, fontSize: 15 }}>
          Add Course
        </Text>
      </Pressable>
    </View>
  );
}

function TimetableCard({
  session,
  onMark,
  onEdit,
}: {
  session: SessionWithCourse;
  onMark: (s: AttendanceStatus) => void;
  onEdit: () => void;
}) {
  const { colors } = useTheme();
  const isCancelled = session.status === "cancelled";

  const statusColor =
    session.status === "present"
      ? colors.attendancePresent
      : session.status === "absent"
        ? colors.attendanceAbsent
        : session.status === "cancelled"
          ? colors.attendanceCancelled
          : null;

  return (
    <Card testID={`session-card-${session.id}`} style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <View
          style={{
            width: 4,
            alignSelf: "stretch",
            borderRadius: 2,
            backgroundColor: statusColor ?? colors.borderStrong,
            opacity: statusColor ? 1 : 0.5,
          }}
        />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: colors.onSurface,
                  fontSize: 18,
                  fontWeight: weight.semibold,
                  letterSpacing: -0.2,
                  textDecorationLine: isCancelled ? "line-through" : "none",
                }}
                numberOfLines={2}
              >
                {session.course_name}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2 }} numberOfLines={1}>
                {session.course_code ? `${session.course_code} · ` : ""}
                {session.course_faculty ?? "Unknown faculty"}
              </Text>
            </View>
            <Pressable
              testID={`session-edit-${session.id}`}
              onPress={onEdit}
              style={{
                width: 36,
                height: 36,
                borderRadius: radius.pill,
                backgroundColor: colors.surfaceTertiary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="create-outline" size={18} color={colors.onSurface} />
            </Pressable>
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
            <MetaChip icon="time-outline" text={`${formatTime12h(session.start_time)} — ${formatTime12h(session.end_time)}`} />
            {session.location ? <MetaChip icon="location-outline" text={session.location} /> : null}
          </View>

          {session.note ? (
            <View
              style={{
                marginTop: 10,
                padding: 10,
                borderRadius: radius.md,
                backgroundColor: colors.surfaceTertiary,
              }}
            >
              <Text style={{ color: colors.onSurfaceTertiary, fontSize: 13, lineHeight: 18 }}>
                <Text style={{ fontWeight: weight.semibold }}>Note · </Text>
                {session.note}
              </Text>
            </View>
          ) : null}

          <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
            <AttendanceBtn
              label="Present"
              active={session.status === "present"}
              color={colors.attendancePresent}
              onPress={() => onMark("present")}
              testID={`mark-present-${session.id}`}
            />
            <AttendanceBtn
              label="Absent"
              active={session.status === "absent"}
              color={colors.attendanceAbsent}
              onPress={() => onMark("absent")}
              testID={`mark-absent-${session.id}`}
            />
            <AttendanceBtn
              label="Cancelled"
              active={session.status === "cancelled"}
              color={colors.attendanceCancelled}
              onPress={() => onMark("cancelled")}
              testID={`mark-cancelled-${session.id}`}
            />
          </View>
        </View>
      </View>
    </Card>
  );
}

function MetaChip({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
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
        backgroundColor: colors.surfaceTertiary,
      }}
    >
      <Ionicons name={icon} size={13} color={colors.onSurfaceTertiary} />
      <Text style={{ color: colors.onSurfaceTertiary, fontSize: 12, fontWeight: weight.medium }}>
        {text}
      </Text>
    </View>
  );
}

function AttendanceBtn({
  label,
  active,
  color,
  onPress,
  testID,
}: {
  label: string;
  active: boolean;
  color: string;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({
        flex: 1,
        height: 40,
        borderRadius: radius.pill,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: active ? color : "transparent",
        borderWidth: 1,
        borderColor: active ? color : colors.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text
        style={{
          color: active ? "#FFF" : colors.onSurfaceTertiary,
          fontWeight: weight.semibold,
          fontSize: 13,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
