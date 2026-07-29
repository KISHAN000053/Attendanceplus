// Course detail — schedule summary, attendance stats, and resources CRUD.

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useToast } from "@/src/components/Toast";
import { Button, Card, Chip, Input } from "@/src/components/ui";
import { Course, Resource } from "@/src/db";
import {
  courseStats,
  getCourse,
  listResources,
  listSchedules,
  renameResource,
} from "@/src/db/repo";
import { WEEKDAY_NAMES, formatTime12h } from "@/src/lib/date";
import {
  attachLink,
  humanSize,
  openLink,
  pickAndAttachFile,
  pickAndAttachImage,
  removeResource,
  resourceIcon,
} from "@/src/lib/resources";
import { useTheme } from "@/src/theme/ThemeContext";
import { radius, spacing, weight } from "@/src/theme/tokens";

export default function CourseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const courseId = parseInt(id, 10);
  const router = useRouter();
  const { colors } = useTheme();
  const toast = useToast();

  const [course, setCourse] = useState<Course | null>(null);
  const [schedules, setSchedules] = useState<Awaited<ReturnType<typeof listSchedules>>>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [stats, setStats] = useState<Awaited<ReturnType<typeof courseStats>> | null>(null);

  const [linkModal, setLinkModal] = useState(false);
  const [renameModal, setRenameModal] = useState<Resource | null>(null);
  const [linkName, setLinkName] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [renameValue, setRenameValue] = useState("");

  const load = useCallback(async () => {
    const c = await getCourse(courseId);
    setCourse(c);
    if (!c) return;
    setSchedules(await listSchedules(courseId));
    setResources(await listResources(courseId));
    setStats(await courseStats(courseId));
  }, [courseId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!course) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top"]}>
        <View style={{ padding: spacing.xl }}>
          <Text style={{ color: colors.muted }}>Loading…</Text>
        </View>
      </SafeAreaView>
    );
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
          testID="course-detail-back"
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
        <View style={{ flex: 1 }} />
        <Pressable
          testID="course-detail-edit"
          onPress={() => router.push({ pathname: "/course/edit", params: { id: String(courseId) } })}
          style={{
            paddingHorizontal: 14,
            height: 40,
            borderRadius: radius.pill,
            backgroundColor: colors.brandPrimary,
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row",
            gap: 6,
          }}
        >
          <Ionicons name="create-outline" size={16} color={colors.onBrandPrimary} />
          <Text style={{ color: colors.onBrandPrimary, fontSize: 13, fontWeight: weight.semibold }}>Edit</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: 60, gap: spacing.lg }}>
        <View>
          <Text style={{ color: colors.muted, fontSize: 13, fontWeight: weight.medium }}>
            {course.code ?? "COURSE"}
          </Text>
          <Text style={{ color: colors.onSurface, fontSize: 30, fontWeight: weight.bold, letterSpacing: -0.4 }}>
            {course.name}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 14, marginTop: 4 }}>
            {course.faculty ?? "No faculty"}
            {course.credits ? ` · ${course.credits} credits` : ""}
          </Text>
        </View>

        {stats && (
          <Card style={{ gap: 8 }}>
            <Text style={{ color: colors.onSurface, fontSize: 15, fontWeight: weight.semibold }}>
              Attendance
            </Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <StatBox label="Present" value={stats.present} color={colors.attendancePresent} />
              <StatBox label="Absent" value={stats.absent} color={colors.attendanceAbsent} />
              <StatBox label="Cancelled" value={stats.cancelled} color={colors.attendanceCancelled} />
              <StatBox
                label="Percentage"
                value={stats.total_held === 0 ? "0%" : `${stats.percentage.toFixed(0)}%`}
                color={
                  stats.total_held === 0 || stats.percentage >= (course.target_attendance ?? 75)
                    ? colors.success
                    : colors.warning
                }
              />
            </View>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              Target · {course.target_attendance ?? 75}% · {stats.unmarked} sessions unmarked
            </Text>
          </Card>
        )}

        <Card style={{ gap: 8 }}>
          <Text style={{ color: colors.onSurface, fontSize: 15, fontWeight: weight.semibold }}>
            Weekly schedule
          </Text>
          {schedules.length === 0 ? (
            <Text style={{ color: colors.muted, fontSize: 13 }}>No schedule set.</Text>
          ) : (
            schedules.map((s) => (
              <View
                key={s.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingVertical: 8,
                  gap: 8,
                }}
              >
                <View
                  style={{
                    paddingHorizontal: 10,
                    height: 26,
                    borderRadius: radius.pill,
                    backgroundColor: colors.surfaceTertiary,
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ color: colors.onSurfaceTertiary, fontSize: 12, fontWeight: weight.semibold }}>
                    {WEEKDAY_NAMES[s.weekday]}
                  </Text>
                </View>
                <Text style={{ color: colors.onSurface, fontSize: 14, fontWeight: weight.medium }}>
                  {formatTime12h(s.start_time)} — {formatTime12h(s.end_time)}
                </Text>
                {s.location ? (
                  <Text style={{ color: colors.muted, fontSize: 13 }}>· {s.location}</Text>
                ) : null}
              </View>
            ))
          )}
        </Card>

        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: colors.onSurface, fontSize: 15, fontWeight: weight.semibold }}>
              Course resources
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
                  load();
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
                  load();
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
            <Text style={{ color: colors.muted, fontSize: 13, marginTop: 4 }}>
              No resources yet. Attach PDFs, images, links…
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
                    padding: 12,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: radius.pill,
                      backgroundColor: colors.surfaceTertiary,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons name={icon.name} size={18} color={colors.onSurface} />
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
                      style={{ color: colors.onSurface, fontSize: 14, fontWeight: weight.medium }}
                    >
                      {r.name}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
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
                    style={{ padding: 8 }}
                  >
                    <Ionicons name="create-outline" size={16} color={colors.muted} />
                  </Pressable>
                  <Pressable
                    onPress={async () => {
                      await removeResource(r.id, r.file_uri);
                      toast.show("Removed", "info");
                      load();
                    }}
                    style={{ padding: 8 }}
                  >
                    <Ionicons name="trash-outline" size={16} color={colors.error} />
                  </Pressable>
                </View>
              );
            })
          )}
        </Card>
      </ScrollView>

      {/* Link modal */}
      <Modal
        transparent
        animationType="fade"
        visible={linkModal}
        onRequestClose={() => setLinkModal(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            backgroundColor: "rgba(0,0,0,0.4)",
          }}
        >
          <View
            style={{
              margin: spacing.lg,
              padding: spacing.lg,
              borderRadius: radius.lg,
              backgroundColor: colors.surfaceSecondary,
              gap: spacing.md,
            }}
          >
            <Text style={{ color: colors.onSurface, fontSize: 18, fontWeight: weight.semibold }}>
              Add a link
            </Text>
            <Input
              label="Name"
              placeholder="Course website"
              value={linkName}
              onChangeText={setLinkName}
              testID="link-name-input"
            />
            <Input
              label="URL"
              placeholder="https://…"
              value={linkUrl}
              onChangeText={setLinkUrl}
              autoCapitalize="none"
              keyboardType="url"
              testID="link-url-input"
            />
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
              <Button label="Cancel" variant="ghost" onPress={() => setLinkModal(false)} />
              <Button
                testID="link-save-button"
                label="Add"
                onPress={async () => {
                  const ok = await attachLink({
                    courseId,
                    name: linkName,
                    url: linkUrl,
                  });
                  if (ok) {
                    toast.show("Link added", "success");
                    setLinkModal(false);
                    load();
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
      <Modal
        transparent
        animationType="fade"
        visible={!!renameModal}
        onRequestClose={() => setRenameModal(null)}
      >
        <View style={{ flex: 1, justifyContent: "center", backgroundColor: "rgba(0,0,0,0.4)" }}>
          <View
            style={{
              margin: spacing.lg,
              padding: spacing.lg,
              borderRadius: radius.lg,
              backgroundColor: colors.surfaceSecondary,
              gap: spacing.md,
            }}
          >
            <Text style={{ color: colors.onSurface, fontSize: 18, fontWeight: weight.semibold }}>
              Rename
            </Text>
            <Input label="Name" value={renameValue} onChangeText={setRenameValue} />
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
              <Button label="Cancel" variant="ghost" onPress={() => setRenameModal(null)} />
              <Button
                label="Save"
                onPress={async () => {
                  if (renameModal) {
                    await renameResource(renameModal.id, renameValue.trim() || renameModal.name);
                    setRenameModal(null);
                    load();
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

function StatBox({ label, value, color }: { label: string; value: number | string; color: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flex: 1,
        borderRadius: radius.md,
        padding: 12,
        backgroundColor: colors.surfaceTertiary,
        gap: 4,
      }}
    >
      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: weight.medium }}>{label}</Text>
      <Text style={{ color, fontSize: 18, fontWeight: weight.bold }}>{value}</Text>
    </View>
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
