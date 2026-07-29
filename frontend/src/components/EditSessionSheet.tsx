// Bottom sheet for editing a class session: location, time, attendance, quick note.

import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { Ionicons } from "@expo/vector-icons";
import React, { forwardRef, useCallback, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { TimeField } from "./DateField";
import { useToast } from "./Toast";
import { Button, Input } from "./ui";
import { AttendanceStatus } from "../db";
import { SessionWithCourse, setSessionNote, updateSession } from "../db/repo";
import { useTheme } from "../theme/ThemeContext";
import { radius, spacing, weight } from "../theme/tokens";

export interface EditSessionSheetRef {
  open: (session: SessionWithCourse) => void;
}

export const EditSessionSheet = forwardRef<
  EditSessionSheetRef,
  { onSaved?: () => void }
>(function EditSessionSheet({ onSaved }, ref) {
  const { colors, mode } = useTheme();
  const bs = useRef<BottomSheetModal>(null);
  const toast = useToast();
  const [session, setSession] = useState<SessionWithCourse | null>(null);
  const [note, setNote] = useState("");
  const [location, setLocation] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [status, setStatus] = useState<AttendanceStatus>("unmarked");

  useImperativeHandle(ref, () => ({
    open: (s: SessionWithCourse) => {
      setSession(s);
      setNote(s.note ?? "");
      setLocation(s.location ?? "");
      setStart(s.start_time);
      setEnd(s.end_time);
      setStatus(s.status);
      bs.current?.present();
    },
  }));

  const snapPoints = useMemo(() => ["85%"], []);

  const save = useCallback(async () => {
    if (!session) return;
    try {
      await updateSession(session.id, {
        location: location || null,
        start_time: start,
        end_time: end,
        status,
      });
      await setSessionNote(session.id, note.slice(0, 250));
      toast.show("Saved", "success");
      onSaved?.();
      bs.current?.dismiss();
    } catch (e) {
      toast.show("Save failed", "error");
    }
  }, [session, location, start, end, status, note, toast, onSaved]);

  return (
    <BottomSheetModal
      ref={bs}
      snapPoints={snapPoints}
      handleIndicatorStyle={{ backgroundColor: colors.borderStrong }}
      backgroundStyle={{ backgroundColor: colors.surface }}
      backdropComponent={(props) => (
        <BottomSheetBackdrop
          {...props}
          appearsOnIndex={0}
          disappearsOnIndex={-1}
          opacity={0.4}
        />
      )}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
    >
      <BottomSheetScrollView
        contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg }}
      >
        {session && (
          <>
            <View>
              <Text
                style={{ color: colors.onSurface, fontSize: 24, fontWeight: weight.bold, letterSpacing: -0.3 }}
              >
                {session.course_name}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>
                {session.course_code ? `${session.course_code} · ` : ""}
                {session.course_faculty ?? ""}
              </Text>
            </View>

            <View style={{ gap: 10 }}>
              <Text style={{ color: colors.onSurface, fontWeight: weight.semibold, fontSize: 14 }}>
                Attendance
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <AttendancePill
                  label="Present"
                  status="present"
                  current={status}
                  onPress={setStatus}
                  color={colors.attendancePresent}
                />
                <AttendancePill
                  label="Absent"
                  status="absent"
                  current={status}
                  onPress={setStatus}
                  color={colors.attendanceAbsent}
                />
                <AttendancePill
                  label="Cancelled"
                  status="cancelled"
                  current={status}
                  onPress={setStatus}
                  color={colors.attendanceCancelled}
                />
              </View>
            </View>

            <View style={{ flexDirection: "row", gap: 12 }}>
              <TimeField label="Start time" value={start} onChange={setStart} testID="edit-start-time" />
              <TimeField label="End time" value={end} onChange={setEnd} testID="edit-end-time" />
            </View>

            <Input
              label="Location"
              placeholder="e.g. C204"
              value={location}
              onChangeText={setLocation}
              testID="edit-location-input"
            />

            <Input
              label="Quick note"
              placeholder="Bring calculator…"
              value={note}
              onChangeText={(t) => setNote(t.slice(0, 250))}
              multiline
              numberOfLines={3}
              helper={`${note.length}/250`}
              testID="edit-note-input"
              style={{ minHeight: 90, textAlignVertical: "top" }}
            />

            <Button
              label="Save changes"
              icon="checkmark"
              fullWidth
              onPress={save}
              testID="edit-save-button"
            />
          </>
        )}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

function AttendancePill({
  label,
  status,
  current,
  onPress,
  color,
}: {
  label: string;
  status: AttendanceStatus;
  current: AttendanceStatus;
  onPress: (s: AttendanceStatus) => void;
  color: string;
}) {
  const { colors } = useTheme();
  const active = current === status;
  return (
    <Pressable
      onPress={() => onPress(status)}
      testID={`edit-attendance-${status}`}
      style={({ pressed }) => ({
        flex: 1,
        height: 44,
        borderRadius: radius.pill,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: active ? color : colors.surfaceTertiary,
        borderWidth: 1,
        borderColor: active ? color : colors.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text
        style={{
          color: active ? "#FFF" : colors.onSurfaceTertiary,
          fontWeight: weight.semibold,
          fontSize: 13,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
