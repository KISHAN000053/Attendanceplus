// Design tokens for Attendance+
// Mirrors /app/design_guidelines.json — do NOT change semantic colors.

export type ThemeMode = "light" | "dark";

export interface ColorTokens {
  surface: string;
  onSurface: string;
  surfaceSecondary: string;
  onSurfaceSecondary: string;
  surfaceTertiary: string;
  onSurfaceTertiary: string;
  surfaceInverse: string;
  onSurfaceInverse: string;
  brand: string;
  brandPrimary: string;
  onBrandPrimary: string;
  brandSecondary: string;
  onBrandSecondary: string;
  brandTertiary: string;
  onBrandTertiary: string;
  success: string;
  onSuccess: string;
  warning: string;
  onWarning: string;
  error: string;
  onError: string;
  info: string;
  onInfo: string;
  border: string;
  borderStrong: string;
  divider: string;
  calendarToday: string;
  calendarLongHoliday: string;
  calendarShortHoliday: string;
  calendarExam: string;
  calendarEvents: string;
  calendarPlanning: string;
  attendancePresent: string;
  attendanceAbsent: string;
  attendanceCancelled: string;
  // muted foreground for hint text etc.
  muted: string;
}

const light: ColorTokens = {
  surface: "#FAFAFA",
  onSurface: "#171717",
  surfaceSecondary: "#FFFFFF",
  onSurfaceSecondary: "#171717",
  surfaceTertiary: "#F4F4F5",
  onSurfaceTertiary: "#3F3F46",
  surfaceInverse: "#171717",
  onSurfaceInverse: "#FFFFFF",
  brand: "#171717",
  brandPrimary: "#171717",
  onBrandPrimary: "#FFFFFF",
  brandSecondary: "#3F3F46",
  onBrandSecondary: "#FFFFFF",
  brandTertiary: "#E4E4E7",
  onBrandTertiary: "#171717",
  success: "#10B981",
  onSuccess: "#FFFFFF",
  warning: "#F59E0B",
  onWarning: "#FFFFFF",
  error: "#EF4444",
  onError: "#FFFFFF",
  info: "#3B82F6",
  onInfo: "#FFFFFF",
  border: "#E4E4E7",
  borderStrong: "#A1A1AA",
  divider: "#F4F4F5",
  calendarToday: "#10B981",
  calendarLongHoliday: "#3B82F6",
  calendarShortHoliday: "#F59E0B",
  calendarExam: "#EF4444",
  calendarEvents: "#8B5CF6",
  calendarPlanning: "#06B6D4",
  attendancePresent: "#10B981",
  attendanceAbsent: "#EF4444",
  attendanceCancelled: "#9CA3AF",
  muted: "#71717A",
};

const dark: ColorTokens = {
  surface: "#09090B",
  onSurface: "#FAFAFA",
  surfaceSecondary: "#18181B",
  onSurfaceSecondary: "#FAFAFA",
  surfaceTertiary: "#27272A",
  onSurfaceTertiary: "#E4E4E7",
  surfaceInverse: "#FAFAFA",
  onSurfaceInverse: "#09090B",
  brand: "#FAFAFA",
  brandPrimary: "#FAFAFA",
  onBrandPrimary: "#09090B",
  brandSecondary: "#D4D4D8",
  onBrandSecondary: "#09090B",
  brandTertiary: "#3F3F46",
  onBrandTertiary: "#FAFAFA",
  success: "#34D399",
  onSuccess: "#064E3B",
  warning: "#FBBF24",
  onWarning: "#78350F",
  error: "#F87171",
  onError: "#7F1D1D",
  info: "#60A5FA",
  onInfo: "#1E3A8A",
  border: "#27272A",
  borderStrong: "#52525B",
  divider: "#18181B",
  calendarToday: "#34D399",
  calendarLongHoliday: "#60A5FA",
  calendarShortHoliday: "#FBBF24",
  calendarExam: "#F87171",
  calendarEvents: "#A78BFA",
  calendarPlanning: "#22D3EE",
  attendancePresent: "#34D399",
  attendanceAbsent: "#F87171",
  attendanceCancelled: "#9CA3AF",
  muted: "#A1A1AA",
};

export const palette = { light, dark };

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  xl: 24,
  pill: 999,
};

// System-font strategy: keep fontFamily undefined for full offline compatibility.
// Hierarchy comes from size + weight tokens applied at usage sites.
export const type = {
  display: undefined as unknown as string,
  displayBold: undefined as unknown as string,
  displayHeavy: undefined as unknown as string,
  body: undefined as unknown as string,
  bodyMedium: undefined as unknown as string,
  bodySemi: undefined as unknown as string,
};

export const weight = {
  regular: "400" as const,
  medium: "500" as const,
  semibold: "600" as const,
  bold: "700" as const,
};

export const shadow = (mode: ThemeMode) =>
  mode === "light"
    ? {
        shadowColor: "#000",
        shadowOpacity: 0.06,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 2,
      }
    : {
        shadowColor: "#000",
        shadowOpacity: 0.3,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 2,
      };
