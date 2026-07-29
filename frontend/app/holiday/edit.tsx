// Add a new holiday to the active semester (accessible from Academic Calendar tab).

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { DateField } from "@/src/components/DateField";
import { useToast } from "@/src/components/Toast";
import { Button, Card, Chip, Input } from "@/src/components/ui";
import { HolidayType, Semester } from "@/src/db";
import { addHoliday, getActiveSemester, regenerateAllSessions } from "@/src/db/repo";
import { useTheme } from "@/src/theme/ThemeContext";
import { radius, spacing, weight } from "@/src/theme/tokens";

const TYPES: { key: HolidayType; label: string; colorKey:
  | "calendarLongHoliday"
  | "calendarShortHoliday"
  | "calendarExam"
  | "calendarEvents"
  | "calendarPlanning"; }[] = [
  { key: "short", label: "Short Holiday", colorKey: "calendarShortHoliday" },
  { key: "long", label: "Long Holiday", colorKey: "calendarLongHoliday" },
  { key: "planning", label: "Planning", colorKey: "calendarPlanning" },
  { key: "exam", label: "Exam", colorKey: "calendarExam" },
  { key: "event", label: "Event", colorKey: "calendarEvents" },
];

export default function HolidayEdit() {
  const router = useRouter();
  const { colors } = useTheme();
  const toast = useToast();

  const [semester, setSemester] = useState<Semester | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<HolidayType>("long");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const s = await getActiveSemester();
      setSemester(s);
      if (s) {
        setStart(s.start_date);
        setEnd(s.start_date);
      }
    })();
  }, []);

  const canSave = useMemo(
    () => name.trim().length > 0 && start && end && start <= end && !!semester,
    [name, start, end, semester],
  );

  async function onSave() {
    if (!semester || !canSave) return;
    setSaving(true);
    try {
      await addHoliday({
        semester_id: semester.id,
        name: name.trim(),
        description: description.trim() || null,
        type,
        start_date: start,
        end_date: end,
      });
      // Short/long holidays cancel classes -> regenerate.
      if (type === "short" || type === "long") {
        await regenerateAllSessions();
      }
      toast.show("Holiday added", "success");
      router.back();
    } catch (e) {
      toast.show("Save failed", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top", "bottom"]}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          gap: 8,
        }}
      >
        <Pressable
          onPress={() => router.back()}
          style={{
            width: 40,
            height: 40,
            borderRadius: radius.pill,
            backgroundColor: colors.surfaceTertiary,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="chevron-back" size={20} color={colors.onSurface} />
        </Pressable>
        <Text style={{ color: colors.onSurface, fontSize: 20, fontWeight: weight.semibold }}>
          Add holiday
        </Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: spacing.xl, gap: spacing.lg }}>
          <Card style={{ gap: spacing.md }}>
            <Input
              testID="holiday-edit-name"
              label="Name"
              placeholder="e.g. Winter Break"
              value={name}
              onChangeText={setName}
            />
            <Input
              label="Description (optional)"
              placeholder="Notes about this holiday…"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={2}
              style={{ minHeight: 60, textAlignVertical: "top" }}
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
                {TYPES.map((t) => (
                  <Chip
                    key={t.key}
                    label={t.label}
                    active={type === t.key}
                    color={colors[t.colorKey]}
                    onPress={() => setType(t.key)}
                    testID={`holiday-edit-type-${t.key}`}
                  />
                ))}
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <DateField
                  label="Start"
                  value={start}
                  onChange={setStart}
                  minimumDate={semester ? new Date(semester.start_date) : undefined}
                  maximumDate={semester ? new Date(semester.end_date) : undefined}
                />
              </View>
              <View style={{ flex: 1 }}>
                <DateField
                  label="End"
                  value={end}
                  onChange={setEnd}
                  minimumDate={start ? new Date(start) : undefined}
                  maximumDate={semester ? new Date(semester.end_date) : undefined}
                />
              </View>
            </View>
          </Card>

          <Button
            testID="holiday-edit-save"
            label={saving ? "Saving..." : "Add holiday"}
            icon="checkmark"
            fullWidth
            disabled={!canSave || saving}
            loading={saving}
            onPress={onSave}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
