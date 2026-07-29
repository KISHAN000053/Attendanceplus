// Course editor — create or update a course + weekly schedule.

import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { TimeField } from "@/src/components/DateField";
import { useToast } from "@/src/components/Toast";
import { Button, Card, Chip, Input } from "@/src/components/ui";
import { Course } from "@/src/db";
import {
  createCourse,
  deleteCourse,
  getActiveSemester,
  getCourse,
  listSchedules,
  regenerateSessionsForCourse,
  replaceSchedules,
  updateCourse,
} from "@/src/db/repo";
import { WEEKDAY_NAMES, formatTime12h } from "@/src/lib/date";
import { cleanupCourseFiles } from "@/src/lib/resources";
import { useTheme } from "@/src/theme/ThemeContext";
import { radius, spacing, weight } from "@/src/theme/tokens";

interface ScheduleEntry {
  key: string;
  weekday: number;
  start_time: string;
  end_time: string;
  location: string;
}

export default function CourseEdit() {
  const router = useRouter();
  const { colors } = useTheme();
  const toast = useToast();
  const params = useLocalSearchParams<{ id?: string }>();
  const courseId = params.id ? parseInt(params.id as string, 10) : null;
  const isEdit = courseId !== null && !Number.isNaN(courseId);

  const [semesterId, setSemesterId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [faculty, setFaculty] = useState("");
  const [credits, setCredits] = useState("");
  const [target, setTarget] = useState("75");
  const [sameLoc, setSameLoc] = useState(false);
  const [defaultLoc, setDefaultLoc] = useState("");
  const [entries, setEntries] = useState<ScheduleEntry[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const s = await getActiveSemester();
      if (s) setSemesterId(s.id);
      if (isEdit && courseId) {
        const c = await getCourse(courseId);
        if (c) fillForm(c);
        const sc = await listSchedules(courseId);
        setEntries(
          sc.map((s) => ({
            key: `${s.id}`,
            weekday: s.weekday,
            start_time: s.start_time,
            end_time: s.end_time,
            location: s.location ?? "",
          })),
        );
      } else {
        // Sensible default: one entry, Monday 09:00-10:00
        setEntries([
          { key: `new-${Date.now()}`, weekday: 1, start_time: "09:00", end_time: "10:00", location: "" },
        ]);
      }
    })();
  }, [isEdit, courseId]);

  function fillForm(c: Course) {
    setName(c.name);
    setCode(c.code ?? "");
    setFaculty(c.faculty ?? "");
    setCredits(c.credits != null ? String(c.credits) : "");
    setTarget(String(c.target_attendance ?? 75));
    setSameLoc(!!c.same_location);
    setDefaultLoc(c.default_location ?? "");
  }

  const canSave = useMemo(() => {
    if (!name.trim()) return false;
    if (entries.length === 0) return false;
    for (const e of entries) {
      if (!e.start_time || !e.end_time) return false;
      if (e.start_time >= e.end_time) return false;
    }
    return true;
  }, [name, entries]);

  const addEntry = useCallback(() => {
    setEntries((cur) => [
      ...cur,
      {
        key: `new-${Date.now()}-${Math.random()}`,
        weekday: 1,
        start_time: "09:00",
        end_time: "10:00",
        location: "",
      },
    ]);
  }, []);

  const removeEntry = useCallback((key: string) => {
    setEntries((cur) => cur.filter((e) => e.key !== key));
  }, []);

  const patchEntry = useCallback((key: string, patch: Partial<ScheduleEntry>) => {
    setEntries((cur) => cur.map((e) => (e.key === key ? { ...e, ...patch } : e)));
  }, []);

  async function onSave() {
    if (!semesterId || !canSave) return;
    setSaving(true);
    try {
      let id = courseId;
      const payload = {
        name: name.trim(),
        code: code.trim() || null,
        faculty: faculty.trim() || null,
        credits: credits ? parseFloat(credits) : null,
        target_attendance: parseFloat(target) || 75,
        same_location: sameLoc,
        default_location: sameLoc ? defaultLoc.trim() || null : null,
      };
      if (id) {
        await updateCourse(id, payload);
      } else {
        id = await createCourse({ semester_id: semesterId, ...payload });
      }
      await replaceSchedules(
        id!,
        entries.map((e) => ({
          weekday: e.weekday,
          start_time: e.start_time,
          end_time: e.end_time,
          location: sameLoc ? defaultLoc || null : e.location || null,
        })),
      );
      await regenerateSessionsForCourse(id!);
      toast.show(isEdit ? "Course updated" : "Course added", "success");
      router.back();
    } catch (e) {
      toast.show("Could not save course", "error");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!isEdit || !courseId) return;
    try {
      await cleanupCourseFiles(courseId);
      await deleteCourse(courseId);
      toast.show("Course deleted", "info");
      router.back();
    } catch (e) {
      toast.show("Delete failed", "error");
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
          testID="course-edit-back"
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
        <Text style={{ color: colors.onSurface, fontSize: 20, fontWeight: weight.semibold, flex: 1 }}>
          {isEdit ? "Edit course" : "New course"}
        </Text>
        {isEdit ? (
          <Pressable
            onPress={onDelete}
            testID="course-delete"
            style={{
              width: 40,
              height: 40,
              borderRadius: radius.pill,
              backgroundColor: colors.error + "22",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="trash-outline" size={18} color={colors.error} />
          </Pressable>
        ) : null}
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={{ padding: spacing.xl, paddingBottom: 60, gap: spacing.lg }}
          keyboardShouldPersistTaps="handled"
        >
          <Card style={{ gap: spacing.md }}>
            <Text style={{ color: colors.onSurface, fontSize: 15, fontWeight: weight.semibold }}>
              Basics
            </Text>
            <Input
              label="Course name"
              placeholder="e.g. Data Structures"
              value={name}
              onChangeText={setName}
              testID="course-name-input"
            />
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Input
                containerStyle={{ flex: 1 }}
                label="Course code"
                placeholder="CS201"
                value={code}
                onChangeText={setCode}
                autoCapitalize="characters"
              />
              <Input
                containerStyle={{ flex: 1 }}
                label="Credits"
                placeholder="3"
                keyboardType="decimal-pad"
                value={credits}
                onChangeText={(t) => setCredits(t.replace(/[^0-9.]/g, ""))}
              />
            </View>
            <Input
              label="Faculty"
              placeholder="e.g. Dr. Sharma"
              value={faculty}
              onChangeText={setFaculty}
            />
            <Input
              label="Target attendance (%)"
              placeholder="75"
              keyboardType="number-pad"
              value={target}
              onChangeText={(t) => setTarget(t.replace(/[^0-9]/g, ""))}
              testID="course-target-input"
            />
          </Card>

          <Card style={{ gap: spacing.md }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: colors.onSurface, fontSize: 15, fontWeight: weight.semibold }}>
                Same location for every class
              </Text>
              <Switch
                testID="course-same-location-switch"
                value={sameLoc}
                onValueChange={setSameLoc}
                trackColor={{ true: colors.brandPrimary, false: colors.surfaceTertiary }}
                thumbColor={"#FFF"}
              />
            </View>
            {sameLoc && (
              <Input
                label="Location"
                placeholder="e.g. C204"
                value={defaultLoc}
                onChangeText={setDefaultLoc}
              />
            )}
          </Card>

          <Card style={{ gap: spacing.md }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: colors.onSurface, fontSize: 15, fontWeight: weight.semibold }}>
                Weekly schedule
              </Text>
              <Pressable
                onPress={addEntry}
                testID="add-schedule-entry"
                style={({ pressed }) => ({
                  height: 32,
                  paddingHorizontal: 10,
                  borderRadius: radius.pill,
                  backgroundColor: colors.brandPrimary,
                  alignItems: "center",
                  justifyContent: "center",
                  flexDirection: "row",
                  gap: 4,
                  opacity: pressed ? 0.9 : 1,
                })}
              >
                <Ionicons name="add" size={14} color={colors.onBrandPrimary} />
                <Text style={{ color: colors.onBrandPrimary, fontSize: 12, fontWeight: weight.semibold }}>
                  Add
                </Text>
              </Pressable>
            </View>

            {entries.map((e, idx) => (
              <View
                key={e.key}
                style={{
                  padding: 12,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: colors.border,
                  gap: 10,
                }}
              >
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ color: colors.muted, fontSize: 12, fontWeight: weight.semibold }}>
                    ENTRY {idx + 1}
                  </Text>
                  {entries.length > 1 ? (
                    <Pressable onPress={() => removeEntry(e.key)} style={{ padding: 4 }}>
                      <Ionicons name="close-circle" size={18} color={colors.muted} />
                    </Pressable>
                  ) : null}
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {WEEKDAY_NAMES.map((n, w) => (
                    <Chip
                      key={w}
                      label={n}
                      active={e.weekday === w}
                      onPress={() => patchEntry(e.key, { weekday: w })}
                    />
                  ))}
                </ScrollView>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <TimeField
                    label="Start"
                    value={e.start_time}
                    onChange={(v) => patchEntry(e.key, { start_time: v })}
                  />
                  <TimeField
                    label="End"
                    value={e.end_time}
                    onChange={(v) => patchEntry(e.key, { end_time: v })}
                  />
                </View>
                {!sameLoc && (
                  <Input
                    label="Location"
                    placeholder="e.g. C204"
                    value={e.location}
                    onChangeText={(t) => patchEntry(e.key, { location: t })}
                  />
                )}
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  {formatTime12h(e.start_time)} — {formatTime12h(e.end_time)}
                </Text>
              </View>
            ))}
          </Card>

          <Button
            testID="course-save"
            label={saving ? "Saving..." : isEdit ? "Save changes" : "Add course"}
            icon="checkmark"
            fullWidth
            disabled={!canSave || saving}
            onPress={onSave}
            loading={saving}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
