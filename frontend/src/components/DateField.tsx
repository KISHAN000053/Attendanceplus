// Cross-platform date & time picker wrappers.
// Renders inline on Android via the community picker (opens native dialog),
// and uses a compact inline "spinner" style on iOS.

import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "../theme/ThemeContext";
import { radius, spacing, weight } from "../theme/tokens";
import { fromISODate, prettyDate, toISODate } from "../lib/date";
import { formatTime12h } from "../lib/date";
import { Button } from "./ui";

interface DateFieldProps {
  label: string;
  value: string; // ISO YYYY-MM-DD
  onChange: (iso: string) => void;
  minimumDate?: Date;
  maximumDate?: Date;
  testID?: string;
}

export function DateField({ label, value, onChange, minimumDate, maximumDate, testID }: DateFieldProps) {
  const { colors, mode } = useTheme();
  const [open, setOpen] = useState(false);
  const [temp, setTemp] = useState<Date | null>(null);

  const current = value ? fromISODate(value) : new Date();

  const androidOpen = () => {
    if (Platform.OS === "android") {
      // We use the built-in imperative API through modal—simpler:
      setOpen(true);
    } else {
      setOpen(true);
    }
  };

  return (
    <View style={{ gap: 6 }} testID={testID}>
      <Text style={{ color: colors.onSurface, fontSize: 13, fontWeight: weight.medium }}>{label}</Text>
      <Pressable
        onPress={androidOpen}
        style={{
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.md,
          paddingHorizontal: 14,
          paddingVertical: 12,
          backgroundColor: colors.surfaceSecondary,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text style={{ color: colors.onSurface, fontSize: 15 }}>
          {value ? prettyDate(value) + ", " + fromISODate(value).getFullYear() : "Select date"}
        </Text>
        <Ionicons name="calendar-outline" size={18} color={colors.muted} />
      </Pressable>

      {open && Platform.OS === "android" && (
        <DateTimePicker
          value={current}
          mode="date"
          display="default"
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onChange={(_, d) => {
            setOpen(false);
            if (d) onChange(toISODate(d));
          }}
        />
      )}

      {open && Platform.OS !== "android" && (
        <Modal transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <View style={styles.backdrop}>
            <View
              style={{
                margin: spacing.lg,
                borderRadius: radius.lg,
                backgroundColor: colors.surfaceSecondary,
                padding: spacing.lg,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <DateTimePicker
                value={temp ?? current}
                mode="date"
                display={Platform.OS === "ios" ? "inline" : "default"}
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                onChange={(_, d) => {
                  if (d) setTemp(d);
                }}
                textColor={mode === "dark" ? "#FFF" : "#000"}
                themeVariant={mode === "dark" ? "dark" : "light"}
              />
              <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
                <Button
                  label="Cancel"
                  variant="ghost"
                  onPress={() => {
                    setOpen(false);
                    setTemp(null);
                  }}
                />
                <Button
                  label="Done"
                  onPress={() => {
                    if (temp) onChange(toISODate(temp));
                    setOpen(false);
                    setTemp(null);
                  }}
                />
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

// Time picker — value is "HH:mm" (24h).
export function TimeField({
  label,
  value,
  onChange,
  testID,
}: {
  label: string;
  value: string;
  onChange: (hhmm: string) => void;
  testID?: string;
}) {
  const { colors, mode } = useTheme();
  const [open, setOpen] = useState(false);

  const [h, m] = value ? value.split(":").map((v) => parseInt(v, 10)) : [9, 0];
  const asDate = new Date();
  asDate.setHours(h, m, 0, 0);

  return (
    <View style={{ gap: 6, flex: 1 }} testID={testID}>
      <Text style={{ color: colors.onSurface, fontSize: 13, fontWeight: weight.medium }}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        style={{
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.md,
          paddingHorizontal: 14,
          paddingVertical: 12,
          backgroundColor: colors.surfaceSecondary,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text style={{ color: colors.onSurface, fontSize: 15 }}>
          {value ? formatTime12h(value) : "Select"}
        </Text>
        <Ionicons name="time-outline" size={18} color={colors.muted} />
      </Pressable>

      {open && Platform.OS === "android" && (
        <DateTimePicker
          value={asDate}
          mode="time"
          is24Hour={false}
          display="default"
          onChange={(_, d) => {
            setOpen(false);
            if (d) {
              const hh = String(d.getHours()).padStart(2, "0");
              const mm = String(d.getMinutes()).padStart(2, "0");
              onChange(`${hh}:${mm}`);
            }
          }}
        />
      )}
      {open && Platform.OS !== "android" && (
        <Modal transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <View style={styles.backdrop}>
            <View
              style={{
                margin: spacing.lg,
                borderRadius: radius.lg,
                backgroundColor: colors.surfaceSecondary,
                padding: spacing.lg,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <DateTimePicker
                value={asDate}
                mode="time"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={(_, d) => {
                  if (d) {
                    const hh = String(d.getHours()).padStart(2, "0");
                    const mm = String(d.getMinutes()).padStart(2, "0");
                    onChange(`${hh}:${mm}`);
                  }
                }}
                textColor={mode === "dark" ? "#FFF" : "#000"}
                themeVariant={mode === "dark" ? "dark" : "light"}
              />
              <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
                <Button label="Done" onPress={() => setOpen(false)} />
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
  },
});
