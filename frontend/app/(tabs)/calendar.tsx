// Academic Calendar tab — monthly grid with colored day dots and tap-to-view bottom sheet.

import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Card } from "@/src/components/ui";
import { HolidayType, Semester } from "@/src/db";
import {
  SessionWithCourse,
  calendarMonthEvents,
  deleteHoliday,
  getActiveSemester,
  holidaysOnDate,
  listSessionsOn,
} from "@/src/db/repo";
import {
  MONTH_LONG,
  WEEKDAY_NAMES,
  addDays,
  formatTime12h,
  fromISODate,
  prettyDate,
  toISODate,
  todayISO,
} from "@/src/lib/date";
import { useTheme } from "@/src/theme/ThemeContext";
import { radius, spacing, weight } from "@/src/theme/tokens";

const LEGEND: { key: HolidayType | "today"; label: string; colorKey:
  | "calendarToday"
  | "calendarLongHoliday"
  | "calendarShortHoliday"
  | "calendarExam"
  | "calendarEvents"; }[] = [
  { key: "today", label: "Today", colorKey: "calendarToday" },
  { key: "long", label: "Long Holiday", colorKey: "calendarLongHoliday" },
  { key: "short", label: "Short Holiday", colorKey: "calendarShortHoliday" },
  { key: "exam", label: "Exam", colorKey: "calendarExam" },
  { key: "event", label: "Event", colorKey: "calendarEvents" },
];

export default function CalendarTab() {
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [semester, setSemester] = useState<Semester | null>(null);
  const [anchor, setAnchor] = useState<Date>(new Date());
  const [monthData, setMonthData] = useState<{
    sessionsByDate: Record<string, number>;
    holidayByDate: Record<string, HolidayType>;
  }>({ sessionsByDate: {}, holidayByDate: {} });

  const [selectedISO, setSelectedISO] = useState<string | null>(null);
  const [sheetSessions, setSheetSessions] = useState<SessionWithCourse[]>([]);
  const [sheetHolidays, setSheetHolidays] = useState<Awaited<ReturnType<typeof holidaysOnDate>>>([]);
  const sheetRef = useRef<BottomSheetModal>(null);

  const yearMonthPrefix = useMemo(() => {
    const y = anchor.getFullYear();
    const m = String(anchor.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  }, [anchor]);

  const load = useCallback(async () => {
    const s = await getActiveSemester();
    setSemester(s);
    if (s) {
      const data = await calendarMonthEvents(s.id, yearMonthPrefix);
      setMonthData(data);
    }
  }, [yearMonthPrefix]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const grid = useMemo(() => {
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const startWeekday = first.getDay();
    const cells: { iso: string | null; day: number | null }[] = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ iso: null, day: null });
    const nextMonth = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
    const daysInMonth = nextMonth.getDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(anchor.getFullYear(), anchor.getMonth(), d);
      cells.push({ iso: toISODate(dt), day: d });
    }
    while (cells.length % 7 !== 0) cells.push({ iso: null, day: null });
    return cells;
  }, [anchor]);

  async function openDay(iso: string) {
    if (!semester) return;
    setSelectedISO(iso);
    const [sess, hols] = await Promise.all([
      listSessionsOn(iso, semester.id),
      holidaysOnDate(semester.id, iso),
    ]);
    setSheetSessions(sess);
    setSheetHolidays(hols);
    sheetRef.current?.present();
  }

  function shiftMonth(delta: number) {
    setAnchor((cur) => new Date(cur.getFullYear(), cur.getMonth() + delta, 1));
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.surface }}>
        <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.md, gap: spacing.md }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View>
              <Text style={{ color: colors.muted, fontSize: 13 }}>Academic Calendar</Text>
              <Text
                style={{
                  color: colors.onSurface,
                  fontSize: 26,
                  fontWeight: weight.bold,
                  letterSpacing: -0.4,
                }}
              >
                {semester ? semester.name : "No semester"}
              </Text>
              {semester ? (
                <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>
                  {prettyDate(semester.start_date)} — {prettyDate(semester.end_date)}
                </Text>
              ) : null}
            </View>
            <Pressable
              testID="add-holiday-cta"
              onPress={() => router.push("/holiday/edit")}
              style={({ pressed }) => ({
                height: 40,
                paddingHorizontal: 14,
                borderRadius: radius.pill,
                backgroundColor: colors.brandPrimary,
                alignItems: "center",
                justifyContent: "center",
                flexDirection: "row",
                gap: 6,
                opacity: pressed ? 0.9 : 1,
              })}
            >
              <Ionicons name="add" size={16} color={colors.onBrandPrimary} />
              <Text style={{ color: colors.onBrandPrimary, fontWeight: weight.semibold, fontSize: 13 }}>
                Add Holiday
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingBottom: 62 + insets.bottom + 40,
          paddingTop: spacing.md,
        }}
      >
        <Card style={{ padding: spacing.lg, gap: spacing.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Pressable
              testID="calendar-prev-month"
              onPress={() => shiftMonth(-1)}
              style={{
                width: 36,
                height: 36,
                borderRadius: radius.pill,
                backgroundColor: colors.surfaceTertiary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="chevron-back" size={18} color={colors.onSurface} />
            </Pressable>
            <Text style={{ color: colors.onSurface, fontSize: 18, fontWeight: weight.semibold }}>
              {MONTH_LONG[anchor.getMonth()]} {anchor.getFullYear()}
            </Text>
            <Pressable
              testID="calendar-next-month"
              onPress={() => shiftMonth(1)}
              style={{
                width: 36,
                height: 36,
                borderRadius: radius.pill,
                backgroundColor: colors.surfaceTertiary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="chevron-forward" size={18} color={colors.onSurface} />
            </Pressable>
          </View>

          <View style={{ flexDirection: "row" }}>
            {WEEKDAY_NAMES.map((w) => (
              <Text
                key={w}
                style={{
                  flex: 1,
                  textAlign: "center",
                  color: colors.muted,
                  fontSize: 11,
                  fontWeight: weight.semibold,
                  letterSpacing: 0.5,
                }}
              >
                {w.toUpperCase()}
              </Text>
            ))}
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {grid.map((c, i) => {
              const active = c.iso === todayISO();
              const holidayType = c.iso ? monthData.holidayByDate[c.iso] : undefined;
              const hasSessions = c.iso && (monthData.sessionsByDate[c.iso] ?? 0) > 0;
              const dotColor = active
                ? colors.calendarToday
                : holidayType === "long"
                  ? colors.calendarLongHoliday
                  : holidayType === "short"
                    ? colors.calendarShortHoliday
                    : holidayType === "exam"
                      ? colors.calendarExam
                      : holidayType === "event"
                        ? colors.calendarEvents
                        : null;
              return (
                <Pressable
                  key={i}
                  disabled={!c.iso}
                  onPress={() => c.iso && openDay(c.iso)}
                  testID={c.iso ? `cal-cell-${c.iso}` : undefined}
                  style={{
                    width: `${100 / 7}%`,
                    aspectRatio: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 3,
                  }}
                >
                  <View
                    style={{
                      width: "88%",
                      height: "88%",
                      borderRadius: radius.md,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: active ? colors.calendarToday : "transparent",
                      borderWidth: !active && hasSessions ? 1 : 0,
                      borderColor: colors.border,
                    }}
                  >
                    {c.day !== null && (
                      <>
                        <Text
                          style={{
                            color: active ? "#FFF" : colors.onSurface,
                            fontSize: 14,
                            fontWeight: active ? weight.semibold : weight.medium,
                          }}
                        >
                          {c.day}
                        </Text>
                        {dotColor && !active ? (
                          <View
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: 3,
                              backgroundColor: dotColor,
                              marginTop: 2,
                            }}
                          />
                        ) : (
                          <View style={{ height: 8, marginTop: 2 }} />
                        )}
                      </>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {/* Legend */}
        <Card style={{ marginTop: spacing.lg, padding: spacing.lg }}>
          <Text style={{ color: colors.onSurface, fontWeight: weight.semibold, fontSize: 14, marginBottom: 10 }}>
            Legend
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {LEGEND.map((l) => (
              <View
                key={l.key}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 10,
                  height: 28,
                  borderRadius: radius.pill,
                  backgroundColor: colors.surfaceTertiary,
                }}
              >
                <View
                  style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors[l.colorKey] }}
                />
                <Text style={{ color: colors.onSurfaceTertiary, fontSize: 12, fontWeight: weight.medium }}>
                  {l.label}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      </ScrollView>

      {/* Day bottom sheet */}
      <BottomSheetModal
        ref={sheetRef}
        snapPoints={["55%", "85%"]}
        handleIndicatorStyle={{ backgroundColor: colors.borderStrong }}
        backgroundStyle={{ backgroundColor: colors.surface }}
        backdropComponent={(props) => (
          <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.4} />
        )}
      >
        <BottomSheetScrollView contentContainerStyle={{ padding: spacing.xl, gap: spacing.md, paddingBottom: 40 }}>
          {selectedISO && (
            <>
              <Text style={{ color: colors.muted, fontSize: 13 }}>
                {WEEKDAY_NAMES[fromISODate(selectedISO).getDay()]}
              </Text>
              <Text style={{ color: colors.onSurface, fontSize: 26, fontWeight: weight.bold, letterSpacing: -0.4 }}>
                {prettyDate(selectedISO)}
              </Text>

              {sheetHolidays.length > 0 && (
                <View style={{ gap: 8, marginTop: spacing.md }}>
                  <Text style={{ color: colors.onSurface, fontSize: 14, fontWeight: weight.semibold }}>
                    Holidays & Events
                  </Text>
                  {sheetHolidays.map((h) => (
                    <HolidayRow key={h.id} name={h.name} type={h.type} description={h.description ?? undefined} onDelete={async () => {
                      await deleteHoliday(h.id);
                      await load();
                      sheetRef.current?.dismiss();
                    }} />
                  ))}
                </View>
              )}

              <View style={{ gap: 8, marginTop: spacing.md }}>
                <Text style={{ color: colors.onSurface, fontSize: 14, fontWeight: weight.semibold }}>
                  Classes
                </Text>
                {sheetSessions.length === 0 ? (
                  <Text style={{ color: colors.muted, fontSize: 14 }}>No classes on this day.</Text>
                ) : (
                  sheetSessions.map((s) => (
                    <View
                      key={s.id}
                      style={{
                        padding: 12,
                        borderRadius: radius.md,
                        borderWidth: 1,
                        borderColor: colors.border,
                        gap: 4,
                      }}
                    >
                      <Text style={{ color: colors.onSurface, fontSize: 15, fontWeight: weight.semibold }}>
                        {s.course_name}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {formatTime12h(s.start_time)} — {formatTime12h(s.end_time)}
                        {s.location ? ` · ${s.location}` : ""}
                      </Text>
                      <Text
                        style={{
                          color:
                            s.status === "present"
                              ? colors.attendancePresent
                              : s.status === "absent"
                                ? colors.attendanceAbsent
                                : s.status === "cancelled"
                                  ? colors.attendanceCancelled
                                  : colors.muted,
                          fontSize: 12,
                          fontWeight: weight.semibold,
                          marginTop: 2,
                        }}
                      >
                        {s.status.toUpperCase()}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </>
          )}
        </BottomSheetScrollView>
      </BottomSheetModal>
    </View>
  );
}

function HolidayRow({
  name,
  type,
  description,
  onDelete,
}: {
  name: string;
  type: HolidayType;
  description?: string;
  onDelete: () => void;
}) {
  const { colors } = useTheme();
  const cKey =
    type === "long"
      ? "calendarLongHoliday"
      : type === "short"
        ? "calendarShortHoliday"
        : type === "exam"
          ? "calendarExam"
          : "calendarEvents";
  return (
    <View
      style={{
        padding: 12,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
      }}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors[cKey] }} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.onSurface, fontSize: 15, fontWeight: weight.semibold }}>{name}</Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          {type.toUpperCase()}
          {description ? ` · ${description}` : ""}
        </Text>
      </View>
      <Pressable onPress={onDelete} style={{ padding: 6 }}>
        <Ionicons name="trash-outline" size={18} color={colors.error} />
      </Pressable>
    </View>
  );
}
