import { BottomSheetBackdrop, BottomSheetModal, BottomSheetView } from "@gorhom/bottom-sheet";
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

import { CalendarPickerModal } from "@/src/components/CalendarPickerModal";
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
  fromISODate,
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
  const confirmSheet = useRef<BottomSheetModal>(null);

  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [sessions, setSessions] = useState<SessionWithCourse[]>([]);
  const [semester, setSemester] = useState<Semester | null>(null);
  const [overall, setOverall] = useState<{ percentage: number; total_held: number } | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [pendingMark, setPendingMark] = useState<{ session: SessionWithCourse; status: AttendanceStatus } | null>(null);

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

  // Date picker centered around selectedDate, so scrolling to Sep 15 and
  // tapping around still works.
  const dates = useMemo(() => {
    const anchor = fromISODate(selectedDate);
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
  }, [selectedDate]);

  const isToday = selectedDate === todayISO();
  const isFuture = selectedDate > todayISO();

  function requestMark(session: SessionWithCourse, s: AttendanceStatus) {
    if (isFuture) {
      toast.show("You can't mark attendance for a future date.", "error");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      return;
    }
    setPendingMark({ session, status: s });
    confirmSheet.current?.present();
  }

  async function confirmMark() {
    if (!pendingMark) return;
    const { session, status } = pendingMark;
    // toggle off if already set to same
    const next: AttendanceStatus = session.status === status ? "unmarked" : status;
    await setSessionStatus(session.id, next);
    Haptics.impactAsync(
      status === "present"
        ? Haptics.ImpactFeedbackStyle.Light
        : status === "absent"
          ? Haptics.ImpactFeedbackStyle.Medium
          : Haptics.ImpactFeedbackStyle.Soft,
    ).catch(() => {});
    confirmSheet.current?.dismiss();
    setPendingMark(null);
    toast.show(
      next === "unmarked" ? "Marked cleared" : `Marked ${next}`,
      next === "present" ? "success" : next === "absent" ? "error" : "info",
    );
    reload();
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.surface }}>
        <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.md }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}>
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
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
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
                      Semester {semester.number}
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
            <Pressable
              testID="today-jump-to-date"
              onPress={() => setDatePickerOpen(true)}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                borderRadius: radius.pill,
                backgroundColor: colors.surfaceSecondary,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: "center",
                justifyContent: "center",
                opacity: pressed ? 0.85 : 1,
                marginTop: 4,
              })}
            >
              <Ionicons name="calendar-outline" size={20} color={colors.onSurface} />
            </Pressable>
          </View>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.xl, marginTop: spacing.lg, gap: 8 }}>
          {!isToday ? (
            <Pressable
              testID="today-jump-today"
              onPress={() => setSelectedDate(todayISO())}
              style={({ pressed }) => ({
                paddingHorizontal: 12,
                height: 36,
                borderRadius: radius.pill,
                backgroundColor: colors.brandPrimary,
                alignItems: "center",
                justifyContent: "center",
                flexDirection: "row",
                gap: 6,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Ionicons name="return-up-back" size={14} color={colors.onBrandPrimary} />
              <Text style={{ color: colors.onBrandPrimary, fontSize: 12, fontWeight: weight.semibold }}>
                Back to today
              </Text>
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing.xl, gap: 10, paddingVertical: spacing.md }}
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
        {isFuture && sessions.length > 0 ? (
          <View
            style={{
              padding: 12,
              borderRadius: radius.md,
              backgroundColor: colors.warning + "18",
              borderWidth: 1,
              borderColor: colors.warning + "44",
              flexDirection: "row",
              gap: 8,
              alignItems: "center",
            }}
          >
            <Ionicons name="alert-circle" size={16} color={colors.warning} />
            <Text style={{ color: colors.warning, fontSize: 12, fontWeight: weight.medium, flex: 1 }}>
              This day has not happened yet — attendance marking is disabled.
            </Text>
          </View>
        ) : null}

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
              disabled={isFuture}
              onMark={(status) => requestMark(s, status)}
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

      <CalendarPickerModal
        visible={datePickerOpen}
        value={selectedDate}
        minISO={semester?.start_date}
        maxISO={semester?.end_date}
        onClose={() => setDatePickerOpen(false)}
        onChange={(iso) => setSelectedDate(iso)}
        title="Jump to a date"
      />

      {/* Attendance confirmation bottom sheet */}
      <BottomSheetModal
        ref={confirmSheet}
        snapPoints={["45%"]}
        handleIndicatorStyle={{ backgroundColor: colors.borderStrong }}
        backgroundStyle={{ backgroundColor: colors.surface }}
        backdropComponent={(props) => (
          <BottomSheetBackdrop
            {...props}
            appearsOnIndex={0}
            disappearsOnIndex={-1}
            opacity={0.4}
          />
        )}
        onDismiss={() => setPendingMark(null)}
      >
        <BottomSheetView style={{ padding: spacing.xl, gap: spacing.lg }}>
          {pendingMark && (() => {
            const { session, status } = pendingMark;
            const isToggleOff = session.status === status;
            const finalStatus: AttendanceStatus = isToggleOff ? "unmarked" : status;
            const statusLabel = isToggleOff ? "Clear attendance" : status.charAt(0).toUpperCase() + status.slice(1);
            const statusColor =
              status === "present"
                ? colors.attendancePresent
                : status === "absent"
                  ? colors.attendanceAbsent
                  : colors.attendanceCancelled;
            return (
              <>
                <View
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: radius.pill,
                    backgroundColor: statusColor + "22",
                    alignItems: "center",
                    justifyContent: "center",
                    alignSelf: "center",
                  }}
                >
                  <Ionicons
                    name={
                      status === "present"
                        ? "checkmark-circle"
                        : status === "absent"
                          ? "close-circle"
                          : "remove-circle"
                    }
                    size={30}
                    color={statusColor}
                  />
                </View>
                <View style={{ gap: 6 }}>
                  <Text
                    style={{
                      color: colors.onSurface,
                      fontSize: 20,
                      fontWeight: weight.semibold,
                      textAlign: "center",
                    }}
                  >
                    {isToggleOff ? "Clear this mark?" : `Mark as ${status}?`}
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 14, textAlign: "center", lineHeight: 20 }}>
                    {session.course_name} · {formatTime12h(session.start_time)} — {formatTime12h(session.end_time)}
                  </Text>
                </View>
                <View style={{ flexDirection: "row", gap: 10, marginTop: spacing.sm }}>
                  <Pressable
                    testID="mark-cancel"
                    onPress={() => confirmSheet.current?.dismiss()}
                    style={({ pressed }) => ({
                      flex: 1,
                      height: 48,
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: colors.border,
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: pressed ? 0.85 : 1,
                    })}
                  >
                    <Text style={{ color: colors.onSurface, fontSize: 15, fontWeight: weight.semibold }}>
                      Cancel
                    </Text>
                  </Pressable>
                  <Pressable
                    testID="mark-confirm"
                    onPress={confirmMark}
                    style={({ pressed }) => ({
                      flex: 1,
                      height: 48,
                      borderRadius: radius.pill,
                      backgroundColor: statusColor,
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: pressed ? 0.85 : 1,
                    })}
                  >
                    <Text style={{ color: "#FFF", fontSize: 15, fontWeight: weight.semibold }}>
                      {statusLabel}
                    </Text>
                  </Pressable>
                </View>
              </>
            );
          })()}
        </BottomSheetView>
      </BottomSheetModal>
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
  disabled,
}: {
  session: SessionWithCourse;
  onMark: (s: AttendanceStatus) => void;
  onEdit: () => void;
  disabled: boolean;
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

          <View style={{ flexDirection: "row", gap: 8, marginTop: 12, opacity: disabled ? 0.5 : 1 }}>
            <AttendanceBtn
              label="Present"
              active={session.status === "present"}
              color={colors.attendancePresent}
              onPress={() => onMark("present")}
              disabled={disabled}
              testID={`mark-present-${session.id}`}
            />
            <AttendanceBtn
              label="Absent"
              active={session.status === "absent"}
              color={colors.attendanceAbsent}
              onPress={() => onMark("absent")}
              disabled={disabled}
              testID={`mark-absent-${session.id}`}
            />
            <AttendanceBtn
              label="Cancelled"
              active={session.status === "cancelled"}
              color={colors.attendanceCancelled}
              onPress={() => onMark("cancelled")}
              disabled={disabled}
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
  disabled,
}: {
  label: string;
  active: boolean;
  color: string;
  onPress: () => void;
  testID?: string;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      disabled={disabled}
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
