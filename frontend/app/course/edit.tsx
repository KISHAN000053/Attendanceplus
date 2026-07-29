// Course editor — create or update a course + weekly schedule + resources.

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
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
import { Course, LinkKind, Resource } from "@/src/db";
import {
  createCourse,
  deleteCourse,
  getActiveSemester,
  getCourse,
  listResources,
  listSchedules,
  regenerateSessionsForCourse,
  renameResource,
  replaceSchedules,
  updateCourse,
} from "@/src/db/repo";
import { WEEKDAY_NAMES, formatTime12h } from "@/src/lib/date";
import {
  attachLink,
  cleanupCourseFiles,
  humanSize,
  openLink,
  pickAndAttachFile,
  pickAndAttachImage,
  removeResource,
  resourceIcon,
} from "@/src/lib/resources";
import { useTheme } from "@/src/theme/ThemeContext";
import { radius, spacing, weight } from "@/src/theme/tokens";

interface ScheduleEntry {
  key: string;
  weekdays: number[];  // 0..6 (multi-select)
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
  const [resources, setResources] = useState<Resource[]>([]);
  const [saving, setSaving] = useState(false);
  const [linkModal, setLinkModal] = useState(false);
  const [renameModal, setRenameModal] = useState<Resource | null>(null);
  const [linkName, setLinkName] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [renameValue, setRenameValue] = useState("");

  const loadResources = useCallback(async () => {
    if (isEdit && courseId) setResources(await listResources(courseId));
  }, [isEdit, courseId]);

  useFocusEffect(
    useCallback(() => {
      loadResources();
    }, [loadResources]),
  );

  useEffect(() => {
    (async () => {
      const s = await getActiveSemester();
      if (s) setSemesterId(s.id);
      if (isEdit && courseId) {
        const c = await getCourse(courseId);
        if (c) fillForm(c);
        const sc = await listSchedules(courseId);
        // Group schedules by (start_time, end_time, location) into multi-weekday entries.
        const grouped = new Map<string, ScheduleEntry>();
        for (const row of sc) {
          const key = `${row.start_time}|${row.end_time}|${row.location ?? ""}`;
          const existing = grouped.get(key);
          if (existing) {
            if (!existing.weekdays.includes(row.weekday)) existing.weekdays.push(row.weekday);
          } else {
            grouped.set(key, {
              key: `g-${key}`,
              weekdays: [row.weekday],
              start_time: row.start_time,
              end_time: row.end_time,
              location: row.location ?? "",
            });
          }
        }
        const arr = [...grouped.values()];
        arr.forEach((e) => e.weekdays.sort((a, b) => a - b));
        setEntries(arr);
        setResources(await listResources(courseId));
      } else {
        // No default weekday selected — user MUST pick.
        setEntries([
          { key: `new-${Date.now()}`, weekdays: [], start_time: "09:00", end_time: "10:00", location: "" },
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
      if (e.weekdays.length === 0) return false;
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
        weekdays: [],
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

  const toggleWeekday = useCallback((key: string, weekday: number) => {
    setEntries((cur) =>
      cur.map((e) => {
        if (e.key !== key) return e;
        const has = e.weekdays.includes(weekday);
        const weekdays = has ? e.weekdays.filter((w) => w !== weekday) : [...e.weekdays, weekday].sort((a, b) => a - b);
        return { ...e, weekdays };
      }),
    );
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
      // Flatten multi-weekday entries into per-weekday schedule rows.
      const flat: {
        weekday: number;
        start_time: string;
        end_time: string;
        location: string | null;
      }[] = [];
      for (const e of entries) {
        for (const wd of e.weekdays) {
          flat.push({
            weekday: wd,
            start_time: e.start_time,
            end_time: e.end_time,
            location: sameLoc ? defaultLoc || null : e.location || null,
          });
        }
      }
      await replaceSchedules(id!, flat);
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
                Same location every class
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
                  Add slot
                </Text>
              </Pressable>
            </View>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              Pick one or more days and set a time. Add another slot for a different time.
            </Text>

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
                    SLOT {idx + 1}
                  </Text>
                  {entries.length > 1 ? (
                    <Pressable onPress={() => removeEntry(e.key)} style={{ padding: 4 }} testID={`remove-slot-${idx}`}>
                      <Ionicons name="close-circle" size={18} color={colors.muted} />
                    </Pressable>
                  ) : null}
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
                  {WEEKDAY_NAMES.map((n, w) => (
                    <Chip
                      key={w}
                      label={n}
                      active={e.weekdays.includes(w)}
                      onPress={() => toggleWeekday(e.key, w)}
                      testID={`slot-${idx}-day-${w}`}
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
                {e.weekdays.length > 0 ? (
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    {e.weekdays.map((w) => WEEKDAY_NAMES[w]).join(" · ")} —{" "}
                    {formatTime12h(e.start_time)} to {formatTime12h(e.end_time)}
                  </Text>
                ) : (
                  <Text style={{ color: colors.warning, fontSize: 12, fontWeight: weight.medium }}>
                    Pick at least one weekday.
                  </Text>
                )}
              </View>
            ))}
          </Card>

          {isEdit && courseId && (
            <Card style={{ gap: spacing.md }} testID="resources-section">
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: colors.onSurface, fontSize: 15, fontWeight: weight.semibold }}>
                  Resources
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  {resources.length} attached
                </Text>
              </View>

              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                <ResChip
                  icon="document"
                  label="File"
                  onPress={async () => {
                    const ok = await pickAndAttachFile(courseId);
                    if (ok) {
                      toast.show("File attached", "success");
                      loadResources();
                    }
                  }}
                  testID="add-resource-file"
                />
                <ResChip
                  icon="image"
                  label="Image"
                  onPress={async () => {
                    const ok = await pickAndAttachImage(courseId);
                    if (ok) {
                      toast.show("Image attached", "success");
                      loadResources();
                    }
                  }}
                  testID="add-resource-image"
                />
                <ResChip
                  icon="link"
                  label="Link"
                  onPress={() => {
                    setLinkName("");
                    setLinkUrl("");
                    setLinkModal(true);
                  }}
                  testID="add-resource-link"
                />
              </View>

              {resources.length === 0 ? (
                <Text style={{ color: colors.muted, fontSize: 13 }}>
                  Attach PDFs, images, DOCX, PPT, links (YouTube / Drive / Website)…
                </Text>
              ) : (
                resources.map((r) => {
                  const icon = resourceIcon({
                    kind: r.kind,
                    mime: r.mime,
                    link_kind: r.link_kind,
                    name: r.name,
                  });
                  return (
                    <View
                      key={r.id}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                        padding: 10,
                        borderRadius: radius.md,
                        backgroundColor: colors.surfaceTertiary,
                      }}
                    >
                      <View
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: radius.pill,
                          backgroundColor: colors.surfaceSecondary,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Ionicons name={icon.name} size={16} color={colors.onSurface} />
                      </View>
                      <Pressable
                        style={{ flex: 1 }}
                        onPress={() => {
                          if (r.kind === "link" && r.link_url) openLink(r.link_url);
                          else if (r.kind === "file" && r.file_uri) openLink(r.file_uri);
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          style={{ color: colors.onSurface, fontSize: 13, fontWeight: weight.medium }}
                        >
                          {r.name}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 11 }}>
                          {r.kind === "link"
                            ? r.link_url
                            : `${r.mime ?? "file"}${r.size ? ` · ${humanSize(r.size)}` : ""}`}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setRenameValue(r.name);
                          setRenameModal(r);
                        }}
                        style={{ padding: 6 }}
                      >
                        <Ionicons name="create-outline" size={14} color={colors.muted} />
                      </Pressable>
                      <Pressable
                        onPress={async () => {
                          await removeResource(r.id, r.file_uri);
                          toast.show("Removed", "info");
                          loadResources();
                        }}
                        style={{ padding: 6 }}
                      >
                        <Ionicons name="trash-outline" size={14} color={colors.error} />
                      </Pressable>
                    </View>
                  );
                })
              )}
            </Card>
          )}

          {!isEdit && (
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>
                <Text style={{ fontWeight: weight.semibold, color: colors.onSurfaceTertiary }}>Tip · </Text>
                You can attach PDFs, images, and links after creating the course.
              </Text>
            </Card>
          )}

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

      {/* Link modal */}
      <Modal transparent animationType="fade" visible={linkModal} onRequestClose={() => setLinkModal(false)}>
        <View style={{ flex: 1, justifyContent: "center", backgroundColor: "rgba(0,0,0,0.4)" }}>
          <View style={{ margin: spacing.lg, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surfaceSecondary, gap: spacing.md }}>
            <Text style={{ color: colors.onSurface, fontSize: 18, fontWeight: weight.semibold }}>Add a link</Text>
            <Input label="Name" placeholder="Course website" value={linkName} onChangeText={setLinkName} testID="link-name-input" />
            <Input label="URL" placeholder="https://…" value={linkUrl} onChangeText={setLinkUrl} autoCapitalize="none" keyboardType="url" testID="link-url-input" />
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
              <Button label="Cancel" variant="ghost" onPress={() => setLinkModal(false)} />
              <Button
                testID="link-save-button"
                label="Add"
                onPress={async () => {
                  if (!courseId) return;
                  const ok = await attachLink({ courseId, name: linkName, url: linkUrl });
                  if (ok) {
                    toast.show("Link added", "success");
                    setLinkModal(false);
                    loadResources();
                  } else {
                    toast.show("Enter a valid URL", "error");
                  }
                }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Rename modal */}
      <Modal transparent animationType="fade" visible={!!renameModal} onRequestClose={() => setRenameModal(null)}>
        <View style={{ flex: 1, justifyContent: "center", backgroundColor: "rgba(0,0,0,0.4)" }}>
          <View style={{ margin: spacing.lg, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surfaceSecondary, gap: spacing.md }}>
            <Text style={{ color: colors.onSurface, fontSize: 18, fontWeight: weight.semibold }}>Rename</Text>
            <Input label="Name" value={renameValue} onChangeText={setRenameValue} />
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
              <Button label="Cancel" variant="ghost" onPress={() => setRenameModal(null)} />
              <Button
                label="Save"
                onPress={async () => {
                  if (renameModal) {
                    await renameResource(renameModal.id, renameValue.trim() || renameModal.name);
                    setRenameModal(null);
                    loadResources();
                  }
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function ResChip({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({
        paddingHorizontal: 12,
        height: 36,
        borderRadius: radius.pill,
        backgroundColor: colors.surfaceTertiary,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
        gap: 6,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Ionicons name={icon} size={14} color={colors.onSurface} />
      <Text style={{ color: colors.onSurface, fontSize: 12, fontWeight: weight.semibold }}>
        + {label}
      </Text>
    </Pressable>
  );
}