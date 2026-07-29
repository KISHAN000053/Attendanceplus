// Academic Calendar tab — monthly grid with holiday ranges highlighted as
// connected pills, and a semester overview card.

import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { Card } from "@/src/components/ui";
import { Holiday, HolidayType, Semester } from "@/src/db";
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

type CalendarColorKey =
  | "calendarToday"
  | "calendarLongHoliday"
  | "calendarShortHoliday"
  | "calendarExam"
  | "calendarEvents"
  | "calendarPlanning";

const LEGEND: { key: HolidayType | "today"; label: string; colorKey: CalendarColorKey }[] = [
  { key: "today", label: "Today", colorKey: "calendarToday" },
  { key: "long", label: "Long Holiday", colorKey: "calendarLongHoliday" },
  { key: "short", label: "Short Holiday", colorKey: "calendarShortHoliday" },
  { key: "planning", label: "Planning", colorKey: "calendarPlanning" },
  { key: "exam", label: "Exam", colorKey: "calendarExam" },
  { key: "event", label: "Event", colorKey: "calendarEvents" },
];

function holidayColorKey(t: HolidayType): CalendarColorKey {
  return t === "long"
    ? "calendarLongHoliday"
    : t === "short"
      ? "calendarShortHoliday"
      : t === "exam"
        ? "calendarExam"
        : t === "event"
          ? "calendarEvents"
          : "calendarPlanning";
}

export default function CalendarTab() {
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [semester, setSemester] = useState<Semester | null>(null);
  const [anchor, setAnchor] = useState<Date>(new Date());
  const [monthData, setMonthData] = useState<{
    sessionsByDate: Record<string, number>;
    holidayByDate: Record<string, HolidayType>;
    holidays: Holiday[];
  }>({ sessionsByDate: {}, holidayByDate: {}, holidays: [] });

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

  // Sort upcoming holidays for overview.
  const upcomingHolidays = useMemo(() => {
    if (!semester) return [] as Holiday[];
    const today = todayISO();
    return monthData.holidays
      .filter((h) => h.end_date >= today)
      .sort((a, b) => a.start_date.localeCompare(b.start_date))
      .slice(0, 5);
  }, [monthData.holidays, semester]);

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
                {semester ? `Semester ${semester.number}` : "No semester"}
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
                Add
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
            <Pressable
              testID="calendar-jump-to-today"
              onPress={() => setAnchor(new Date())}
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
            >
              <Text style={{ color: colors.onSurface, fontSize: 18, fontWeight: weight.semibold }}>
                {MONTH_LONG[anchor.getMonth()]} {anchor.getFullYear()}
              </Text>
            </Pressable>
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
              const rangeColor = holidayType ? colors[holidayColorKey(holidayType)] : null;
              // Range start/end detection for pill continuity.
              const prevISO = c.iso ? toISODate(addDays(fromISODate(c.iso), -1)) : null;
              const nextISO = c.iso ? toISODate(addDays(fromISODate(c.iso), 1)) : null;
              const prevSame = prevISO && monthData.holidayByDate[prevISO] === holidayType;
              const nextSame = nextISO && monthData.holidayByDate[nextISO] === holidayType;
              const weekdayIdx = i % 7;
              const isWeekStart = weekdayIdx === 0;
              const isWeekEnd = weekdayIdx === 6;
              const roundLeft = !prevSame || isWeekStart;
              const roundRight = !nextSame || isWeekEnd;
              return (
                <View
                  key={i}
                  style={{
                    width: `${100 / 7}%`,
                    aspectRatio: 1,
                    padding: 2,
                    position: "relative",
                  }}
                >
                  {rangeColor && !active && (
                    <View
                      pointerEvents="none"
                      style={{
                        position: "absolute",
                        top: "18%",
                        bottom: "18%",
                        left: prevSame && !isWeekStart ? 0 : "8%",
                        right: nextSame && !isWeekEnd ? 0 : "8%",
                        backgroundColor: rangeColor + "33",
                        borderTopLeftRadius: roundLeft ? 999 : 0,
                        borderBottomLeftRadius: roundLeft ? 999 : 0,
                        borderTopRightRadius: roundRight ? 999 : 0,
                        borderBottomRightRadius: roundRight ? 999 : 0,
                      }}
                    />
                  )}
                  <Pressable
                    disabled={!c.iso}
                    onPress={() => c.iso && openDay(c.iso)}
                    testID={c.iso ? `cal-cell-${c.iso}` : undefined}
                    style={{
                      width: "100%",
                      height: "100%",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: radius.pill,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: active ? colors.calendarToday : "transparent",
                        borderWidth: rangeColor && !active ? 1 : 0,
                        borderColor: rangeColor ?? colors.border,
                      }}
                    >
                      {c.day !== null && (
                        <Text
                          style={{
                            color: active
                              ? "#FFF"
                              : rangeColor
                                ? rangeColor
                                : colors.onSurface,
                            fontSize: 13,
                            fontWeight: active || rangeColor ? weight.semibold : weight.medium,
                          }}
                        >
                          {c.day}
                        </Text>
                      )}
                    </View>
                    {hasSessions && !active && !rangeColor ? (
                      <View
                        style={{
                          position: "absolute",
                          bottom: 6,
                          width: 4,
                          height: 4,
                          borderRadius: 2,
                          backgroundColor: colors.onSurface,
                        }}
                      />
                    ) : null}
                  </Pressable>
                </View>
              );
            })}
          </View>
        </Card>

        {/* Legend */}
        <Card style={{ marginTop: spacing.lg, padding: spacing.lg }}>
          <Text style={{ color: colors.onSurface, fontWeight: weight.semibold, fontSize: 14, marginBottom: 10 }}>
            Legend
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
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
                  backgroundColor: colors[l.colorKey] + "22",
                }}
              >
                <View
                  style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors[l.colorKey] }}
                />
                <Text style={{ color: colors[l.colorKey], fontSize: 12, fontWeight: weight.semibold }}>
                  {l.label}
                </Text>
              </View>
            ))}
          </View>
        </Card>

        {/* Semester overview */}
        {semester && (
          <Card style={{ marginTop: spacing.lg, padding: spacing.lg, gap: spacing.md }}>
            <Text style={{ color: colors.onSurface, fontWeight: weight.semibold, fontSize: 14 }}>
              Coming up
            </Text>
            {upcomingHolidays.length === 0 ? (
              <Text style={{ color: colors.muted, fontSize: 13 }}>
                Nothing planned yet. Tap “Add” to mark holidays, exams, events or planning windows.
              </Text>
            ) : (
              upcomingHolidays.map((h) => {
                const cKey = holidayColorKey(h.type);
                return (
                  <View
                    key={h.id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      paddingVertical: 6,
                    }}
                  >
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: colors[cKey],
                      }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.onSurface, fontSize: 14, fontWeight: weight.medium }}>
                        {h.name}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {prettyDate(h.start_date)}
                        {h.start_date !== h.end_date ? ` — ${prettyDate(h.end_date)}` : ""} ·{" "}
                        {h.type.toUpperCase()}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </Card>
        )}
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
                    <HolidayRow
                      key={h.id}
                      name={h.name}
                      type={h.type}
                      description={h.description ?? undefined}
                      onDelete={async () => {
                        await deleteHoliday(h.id);
                        await load();
                        sheetRef.current?.dismiss();
                      }}
                    />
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
  const cKey = holidayColorKey(type);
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
