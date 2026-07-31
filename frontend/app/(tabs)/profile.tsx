// Profile tab — user details + attendance summary + backup/restore + theme + about.

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useToast } from "@/src/components/Toast";
import { Button, Card, Input } from "@/src/components/ui";
import { Semester, UserProfile } from "@/src/db";
import {
  getActiveSemester,
  getProfile,
  listSemesters,
  overallStats,
  saveProfile,
} from "@/src/db/repo";
import { exportBackup, importBackup } from "@/src/lib/backup";
import { prettyDate } from "@/src/lib/date";
import { useTheme } from "@/src/theme/ThemeContext";
import { radius, spacing, weight } from "@/src/theme/tokens";
import { storage } from "@/src/utils/storage";

import { ONBOARDING_STORAGE_KEY } from "../index";

export default function ProfileTab() {
  const { colors, pref, setPref } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [semList, setSemList] = useState<Semester[]>([]);
  const [overall, setOverall] = useState<{ percentage: number; total_held: number; present: number; absent: number } | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Partial<UserProfile>>({});

  const load = useCallback(async () => {
    const [p, s, list] = await Promise.all([
      getProfile(),
      getActiveSemester(),
      listSemesters(),
    ]);
    setProfile(p);
    setForm(p);
    setSemList(list);
    if (s) {
      const stat = await overallStats(s.id);
      setOverall({
        percentage: stat.percentage,
        total_held: stat.total_held,
        present: stat.present,
        absent: stat.absent,
      });
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function onSaveProfile() {
    await saveProfile(form);
    toast.show("Profile saved", "success");
    setEditing(false);
    await load();
  }

  async function onBackup() {
    try {
      await exportBackup();
      toast.show("Backup exported", "success");
    } catch (e) {
      toast.show("Export failed", "error");
    }
  }

  async function onRestore() {
    Alert.alert(
      "Restore Backup",
      "This will replace all current data with the selected backup. Continue?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Restore",
          style: "destructive",
          onPress: async () => {
            const r = await importBackup();
            if (r.ok) {
              toast.show("Backup restored", "success");
              load();
            } else if (r.message !== "Cancelled") {
              toast.show(r.message, "error");
            }
          },
        },
      ],
    );
  }

  async function onReset() {
    Alert.alert(
      "Reset App",
      "This will erase all local data and take you back to onboarding. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            const { resetDB } = await import("@/src/db");
            await resetDB();
            await storage.setItem(ONBOARDING_STORAGE_KEY, false);
            router.replace("/onboarding/welcome");
          },
        },
      ],
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.surface }}>
        <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.md }}>
          <Text style={{ color: colors.muted, fontSize: 13 }}>Profile</Text>
          <Text style={{ color: colors.onSurface, fontSize: 26, fontWeight: weight.bold, letterSpacing: -0.4 }}>
            Attendance+
          </Text>
        </View>
      </SafeAreaView>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={{
            padding: spacing.xl,
            paddingBottom: 62 + insets.bottom + 40,
            gap: spacing.lg,
          }}
        >
          {/* Profile card */}
          <Card style={{ alignItems: "center", gap: 10, paddingVertical: spacing.xl }}>
            <View
              style={{
                width: 88,
                height: 88,
                borderRadius: radius.pill,
                backgroundColor: colors.brandPrimary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  color: colors.onBrandPrimary,
                  fontSize: 32,
                  fontWeight: weight.bold,
                }}
              >
                {(profile?.name ?? "").trim().charAt(0).toUpperCase() || "S"}
              </Text>
            </View>
            <Text
              style={{ color: colors.onSurface, fontSize: 22, fontWeight: weight.semibold, marginTop: 6 }}
            >
              {profile?.name || "Set your name"}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              {profile?.roll_no ? `Roll ${profile.roll_no} · ` : ""}
              {profile?.department ?? profile?.institute ?? "Add your details"}
            </Text>
            <Button
              testID="edit-profile-toggle"
              label={editing ? "Cancel" : "Edit profile"}
              variant="secondary"
              icon={editing ? "close" : "create-outline"}
              small
              onPress={() => setEditing((e) => !e)}
              style={{ marginTop: 8 }}
            />
          </Card>

          {editing && (
            <Card style={{ gap: spacing.md }}>
              <Text style={{ color: colors.onSurface, fontSize: 16, fontWeight: weight.semibold }}>
                Details
              </Text>
              <Input
                label="Name"
                placeholder="Your name"
                value={form.name ?? ""}
                onChangeText={(t) => setForm((f) => ({ ...f, name: t }))}
                testID="profile-name-input"
              />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Input
                  containerStyle={{ flex: 1 }}
                  label="Roll No."
                  placeholder="12345"
                  value={form.roll_no ?? ""}
                  onChangeText={(t) => setForm((f) => ({ ...f, roll_no: t }))}
                  testID="profile-roll-input"
                />
                <Input
                  containerStyle={{ flex: 1 }}
                  label="Phone"
                  placeholder="+91…"
                  keyboardType="phone-pad"
                  value={form.phone ?? ""}
                  onChangeText={(t) => setForm((f) => ({ ...f, phone: t }))}
                />
              </View>
              <Input
                label="Email"
                placeholder="you@school.edu"
                keyboardType="email-address"
                autoCapitalize="none"
                value={form.email ?? ""}
                onChangeText={(t) => setForm((f) => ({ ...f, email: t }))}
              />
              <Input
                label="Institute"
                placeholder="Your institute"
                value={form.institute ?? ""}
                onChangeText={(t) => setForm((f) => ({ ...f, institute: t }))}
              />
              <Input
                label="Department"
                placeholder="e.g. Computer Science"
                value={form.department ?? ""}
                onChangeText={(t) => setForm((f) => ({ ...f, department: t }))}
              />
              <Button label="Save details" icon="checkmark" fullWidth onPress={onSaveProfile} testID="profile-save" />
            </Card>
          )}

          {/* Attendance Summary */}
          {overall && (
            <Card style={{ gap: spacing.md }}>
              <Text style={{ color: colors.onSurface, fontSize: 16, fontWeight: weight.semibold }}>
                Attendance Summary
              </Text>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Stat
                  color={colors.success}
                  label="Present"
                  value={overall.present}
                />
                <Stat
                  color={colors.error}
                  label="Absent"
                  value={overall.absent}
                />
                <Stat
                  color={colors.brandPrimary}
                  label="Overall"
                  value={`${overall.total_held === 0 ? 0 : overall.percentage.toFixed(0)}%`}
                />
              </View>
            </Card>
          )}

          {/* Semester history */}
          {semList.length > 0 && (
            <Card style={{ gap: 8 }}>
              <Text style={{ color: colors.onSurface, fontSize: 16, fontWeight: weight.semibold }}>
                Semesters
              </Text>
              {semList.map((s) => (
                <View
                  key={s.id}
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingVertical: 8,
                    borderTopWidth: 1,
                    borderTopColor: colors.divider,
                  }}
                >
                  <View>
                    <Text style={{ color: colors.onSurface, fontSize: 15, fontWeight: weight.medium }}>
                      Semester {s.number}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      {prettyDate(s.start_date)} — {prettyDate(s.end_date)}
                    </Text>
                  </View>
                  {s.is_active ? (
                    <View
                      style={{
                        paddingHorizontal: 8,
                        height: 22,
                        borderRadius: radius.pill,
                        backgroundColor: colors.success + "22",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={{ color: colors.success, fontSize: 11, fontWeight: weight.semibold }}>ACTIVE</Text>
                    </View>
                  ) : null}
                </View>
              ))}
            </Card>
          )}

          {/* Settings */}
          <Card style={{ gap: 4, paddingVertical: spacing.md }}>
            <Text style={{ color: colors.onSurface, fontSize: 16, fontWeight: weight.semibold, marginBottom: 4 }}>
              Settings
            </Text>

            <SettingsRow
              icon="moon-outline"
              label="Theme"
              value={pref === "system" ? "System" : pref === "dark" ? "Dark" : "Light"}
              onPress={() => {
                const next = pref === "system" ? "light" : pref === "light" ? "dark" : "system";
                setPref(next);
              }}
              testID="settings-theme-toggle"
            />
            <SettingsRow
              icon="cloud-download-outline"
              label="Export backup"
              onPress={onBackup}
              testID="settings-backup"
            />
            <SettingsRow
              icon="cloud-upload-outline"
              label="Restore backup"
              onPress={onRestore}
              testID="settings-restore"
            />
            <SettingsRow
              icon="warning-outline"
              label="Reset app"
              danger
              onPress={onReset}
              testID="settings-reset"
            />
            <SettingsRow
              icon="lock-closed-outline"
              label="Privacy"
              value="Fully offline"
              onPress={() => toast.show("No data ever leaves this device.", "info")}
            />
            <SettingsRow
              icon="information-circle-outline"
              label="About"
              value="v1.0"
              onPress={() =>
                Alert.alert(
                  "Attendance+",
                  "Version 1.0 — an offline attendance manager built with SQLite. No login. No cloud. Made by Kishan.",
                )
              }
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
      <Text
        style={{
          position: "absolute",
          bottom: 62 + insets.bottom + 8,
          right: spacing.xl,
          color: colors.muted,
          fontSize: 11,
          opacity: 0.7,
        }}
      >
        Made by Kishan
      </Text>
    </View>
  );
}

function Stat({ color, label, value }: { color: string; label: string; value: number | string }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.surfaceTertiary,
        borderRadius: radius.md,
        padding: 14,
        gap: 4,
      }}
    >
      <Text style={{ color: colors.muted, fontSize: 12, fontWeight: weight.medium }}>{label}</Text>
      <Text style={{ color, fontSize: 22, fontWeight: weight.bold }}>{value}</Text>
    </View>
  );
}

function SettingsRow({
  icon,
  label,
  value,
  danger,
  onPress,
  testID,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  danger?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 12,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: radius.pill,
          backgroundColor: danger ? colors.error + "22" : colors.surfaceTertiary,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={18} color={danger ? colors.error : colors.onSurface} />
      </View>
      <Text style={{ flex: 1, color: danger ? colors.error : colors.onSurface, fontSize: 15, fontWeight: weight.medium }}>
        {label}
      </Text>
      {value ? (
        <Text style={{ color: colors.muted, fontSize: 13 }}>{value}</Text>
      ) : (
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      )}
    </Pressable>
  );
}
