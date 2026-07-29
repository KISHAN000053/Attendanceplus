import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { DateField } from "@/src/components/DateField";
import { StepBadge } from "./semester";
import { useToast } from "@/src/components/Toast";
import { Button, Card, Chip, Input } from "@/src/components/ui";
import { HolidayType } from "@/src/db";
import { addHoliday, deleteHoliday, getActiveSemester, listHolidays } from "@/src/db/repo";
import { prettyDate } from "@/src/lib/date";
import { useTheme } from "@/src/theme/ThemeContext";
import { radius, spacing, weight } from "@/src/theme/tokens";

const HOLIDAY_TYPES: { key: HolidayType; label: string; colorKey:
  | "calendarShortHoliday"
  | "calendarLongHoliday"
  | "calendarExam"
  | "calendarEvents"
  | "calendarPlanning"; }[] = [
  { key: "short", label: "Short Holiday", colorKey: "calendarShortHoliday" },
  { key: "long", label: "Long Holiday", colorKey: "calendarLongHoliday" },
  { key: "planning", label: "Planning", colorKey: "calendarPlanning" },
  { key: "exam", label: "Exam", colorKey: "calendarExam" },
  { key: "event", label: "Event", colorKey: "calendarEvents" },
];

export default function OnboardingHolidays() {
  const router = useRouter();
  const { colors } = useTheme();
  const toast = useToast();

  const [semesterId, setSemesterId] = useState<number | null>(null);
  const [holidays, setHolidays] = useState<Awaited<ReturnType<typeof listHolidays>>>([]);

  const [name, setName] = useState("");
  const [type, setType] = useState<HolidayType>("long");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [semStart, setSemStart] = useState("");
  const [semEnd, setSemEnd] = useState("");

  const load = useCallback(async () => {
    const s = await getActiveSemester();
    if (!s) return;
    setSemesterId(s.id);
    setSemStart(s.start_date);
    setSemEnd(s.end_date);
    setHolidays(await listHolidays(s.id));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const canAdd = useMemo(
    () => name.trim().length > 0 && start && end && start <= end,
    [name, start, end],
  );

  async function onAdd() {
    if (!semesterId || !canAdd) return;
    try {
      await addHoliday({
        semester_id: semesterId,
        name: name.trim(),
        type,
        start_date: start,
        end_date: end,
      });
      setName("");
      setStart("");
      setEnd("");
      await load();
      toast.show("Holiday added", "success");
    } catch (e) {
      toast.show("Could not add holiday", "error");
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xxxl }}
          keyboardShouldPersistTaps="handled"
        >
          <StepBadge current={2} total={4} colors={colors} />
          <Text
            style={{
              color: colors.onSurface,
              fontSize: 30,
              fontWeight: weight.bold,
              letterSpacing: -0.4,
              marginTop: spacing.lg,
            }}
          >
            Academic calendar
          </Text>
          <Text style={{ color: colors.muted, fontSize: 15, marginTop: 6, lineHeight: 22 }}>
            Add holidays, exams, and events for this semester. You can always add more later.
          </Text>

          <Card style={{ marginTop: spacing.xl, gap: spacing.md }}>
            <Text style={{ color: colors.onSurface, fontSize: 16, fontWeight: weight.semibold }}>
              New entry
            </Text>
            <Input
              testID="holiday-name-input"
              label="Name"
              placeholder="e.g. Diwali Break"
              value={name}
              onChangeText={setName}
            />
            <View>
              <Text
                style={{
                  color: colors.onSurface,
                  fontSize: 13,
                  fontWeight: weight.medium,
                  marginBottom: 8,
                }}
              >
                Type
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {HOLIDAY_TYPES.map((h) => (
                  <Chip
                    key={h.key}
                    label={h.label}
                    active={type === h.key}
                    color={colors[h.colorKey]}
                    onPress={() => setType(h.key)}
                    testID={`holiday-type-${h.key}`}
                  />
                ))}
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <DateField
                  testID="holiday-start-date"
                  label="Start"
                  value={start}
                  onChange={setStart}
                  minimumDate={semStart ? new Date(semStart) : undefined}
                  maximumDate={semEnd ? new Date(semEnd) : undefined}
                />
              </View>
              <View style={{ flex: 1 }}>
                <DateField
                  testID="holiday-end-date"
                  label="End"
                  value={end}
                  onChange={setEnd}
                  minimumDate={start ? new Date(start) : semStart ? new Date(semStart) : undefined}
                  maximumDate={semEnd ? new Date(semEnd) : undefined}
                />
              </View>
            </View>
            <Button
              testID="holiday-add-button"
              label="Add Holiday"
              icon="add"
              onPress={onAdd}
              disabled={!canAdd}
              fullWidth
            />
          </Card>

          {holidays.length > 0 && (
            <View style={{ marginTop: spacing.xl, gap: spacing.md }}>
              <Text style={{ color: colors.onSurface, fontSize: 16, fontWeight: weight.semibold }}>
                Added ({holidays.length})
              </Text>
              {holidays.map((h) => {
                const cKey = HOLIDAY_TYPES.find((t) => t.key === h.type)?.colorKey ?? "calendarEvents";
                return (
                  <Card key={h.id} style={{ padding: spacing.lg, gap: 6 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <View
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 5,
                          backgroundColor: colors[cKey],
                        }}
                      />
                      <Text style={{ color: colors.onSurface, fontSize: 16, fontWeight: weight.semibold, flex: 1 }}>
                        {h.name}
                      </Text>
                      <Pressable
                        onPress={async () => {
                          await deleteHoliday(h.id);
                          await load();
                        }}
                        style={{ padding: 6 }}
                        testID={`holiday-delete-${h.id}`}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.error} />
                      </Pressable>
                    </View>
                    <Text style={{ color: colors.muted, fontSize: 13 }}>
                      {prettyDate(h.start_date)} — {prettyDate(h.end_date)} · {h.type.toUpperCase()}
                    </Text>
                  </Card>
                );
              })}
            </View>
          )}

          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: spacing.xxl }}>
            <Button label="Skip" variant="ghost" onPress={() => router.push("/onboarding/courses")} testID="holidays-skip" />
            <Button
              label="Continue"
              icon="arrow-forward"
              onPress={() => router.push("/onboarding/courses")}
              testID="holidays-continue"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
