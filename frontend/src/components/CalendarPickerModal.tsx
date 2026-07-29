// Shared full-month date picker used to jump to any date in Today.

import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";

import { useTheme } from "../theme/ThemeContext";
import { radius, spacing, weight } from "../theme/tokens";
import {
  MONTH_LONG,
  WEEKDAY_NAMES,
  fromISODate,
  toISODate,
  todayISO,
} from "../lib/date";

interface Props {
  visible: boolean;
  onClose: () => void;
  value: string;
  onChange: (iso: string) => void;
  minISO?: string;
  maxISO?: string;
  title?: string;
}

export function CalendarPickerModal({ visible, onClose, value, onChange, minISO, maxISO, title }: Props) {
  const { colors } = useTheme();
  const [anchor, setAnchor] = useState<Date>(() => (value ? fromISODate(value) : new Date()));

  React.useEffect(() => {
    if (visible && value) setAnchor(fromISODate(value));
  }, [visible, value]);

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

  function shift(delta: number) {
    setAnchor((cur) => new Date(cur.getFullYear(), cur.getMonth() + delta, 1));
  }

  const today = todayISO();

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center" }}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{
            marginHorizontal: spacing.lg,
            padding: spacing.lg,
            borderRadius: radius.lg,
            backgroundColor: colors.surfaceSecondary,
            borderWidth: 1,
            borderColor: colors.border,
            gap: spacing.md,
          }}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: colors.onSurface, fontSize: 16, fontWeight: weight.semibold }}>
              {title ?? "Jump to date"}
            </Text>
            <Pressable
              testID="date-picker-close"
              onPress={onClose}
              style={{
                width: 32,
                height: 32,
                borderRadius: radius.pill,
                backgroundColor: colors.surfaceTertiary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="close" size={16} color={colors.onSurface} />
            </Pressable>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Pressable
              testID="date-picker-prev"
              onPress={() => shift(-1)}
              style={{ width: 32, height: 32, borderRadius: radius.pill, backgroundColor: colors.surfaceTertiary, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="chevron-back" size={16} color={colors.onSurface} />
            </Pressable>
            <Text style={{ color: colors.onSurface, fontSize: 16, fontWeight: weight.semibold }}>
              {MONTH_LONG[anchor.getMonth()]} {anchor.getFullYear()}
            </Text>
            <Pressable
              testID="date-picker-next"
              onPress={() => shift(1)}
              style={{ width: 32, height: 32, borderRadius: radius.pill, backgroundColor: colors.surfaceTertiary, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="chevron-forward" size={16} color={colors.onSurface} />
            </Pressable>
          </View>

          <View style={{ flexDirection: "row" }}>
            {WEEKDAY_NAMES.map((w) => (
              <Text
                key={w}
                style={{ flex: 1, textAlign: "center", color: colors.muted, fontSize: 10, fontWeight: weight.semibold }}
              >
                {w.toUpperCase()}
              </Text>
            ))}
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {grid.map((c, i) => {
              const isSel = c.iso === value;
              const isToday = c.iso === today;
              const inRange =
                c.iso !== null &&
                (!minISO || c.iso >= minISO) &&
                (!maxISO || c.iso <= maxISO);
              return (
                <Pressable
                  key={i}
                  disabled={!c.iso || !inRange}
                  onPress={() => {
                    if (c.iso) {
                      onChange(c.iso);
                      onClose();
                    }
                  }}
                  testID={c.iso ? `date-picker-cell-${c.iso}` : undefined}
                  style={{
                    width: `${100 / 7}%`,
                    aspectRatio: 1,
                    padding: 2,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <View
                    style={{
                      width: "88%",
                      height: "88%",
                      borderRadius: radius.md,
                      backgroundColor: isSel ? colors.brandPrimary : "transparent",
                      borderWidth: isToday && !isSel ? 1 : 0,
                      borderColor: colors.calendarToday,
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: !inRange ? 0.3 : 1,
                    }}
                  >
                    {c.day !== null && (
                      <Text
                        style={{
                          color: isSel ? colors.onBrandPrimary : colors.onSurface,
                          fontSize: 13,
                          fontWeight: isSel || isToday ? weight.semibold : weight.medium,
                        }}
                      >
                        {c.day}
                      </Text>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}