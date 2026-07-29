# Attendance+ — Product Requirements Document

## Overview
Attendance+ is a **completely offline** Expo (React Native) app that helps a single student track
class attendance across a semester. No login, no cloud sync, no analytics — every byte of data stays
on-device.

## Non-functional principles
- 100% offline: no network requests after install; the app runs with airplane mode enabled.
- Zero permissions requested at launch. Photos permission requested only when the user attaches an image.
- Premium Material 3-inspired UI with light + dark + system themes.
- Data persistence via `expo-sqlite` (native) with a JS in-memory fallback on web preview.
- Test IDs on every interactive element; toasts (not Alert) for feedback.

## Feature list

### Onboarding (first launch)
1. **Welcome** — hero image + Get Started CTA.
2. **Create Semester** — name, number, start/end date pickers.
3. **Academic Calendar** — add holidays (short/long/exam/event) with date ranges. Skippable.
4. **Add Courses** — routes to full course editor; multiple courses can be added. Skippable.
5. **Finish** — regenerates all class sessions and marks onboarding done.

### Today (main dashboard)
- Contextual greeting ("Good Morning") + full formatted date + active semester chip + overall
  attendance chip.
- Horizontal 7-day date picker with the current day highlighted.
- Timetable cards for the selected date showing course name / code / faculty, meta chips (time,
  location), quick note, three attendance buttons (Present / Absent / Cancelled) with the exact
  semantic colors from the spec.
- Toggle-off on same status. Haptic feedback on marking.
- Edit button → Bottom Sheet (Gorhom) for full session edit: time, location, quick note (250 chars
  cap with counter), attendance.
- Empty state illustration + "No classes scheduled today" copy + Add Course CTA.
- FAB → new course editor.

### Academic Calendar
- Monthly grid, Material 3 style — day numbers with color dots per event type.
- Semester name/duration in the header, "Add Holiday" pill CTA.
- Legend showing all 5 semantic calendar colors.
- Tapping a day opens a Bottom Sheet with holidays and classes for that date.

### Courses
- Premium cards per course showing name, code, faculty, attendance % ring, weekly schedule chips,
  attendance breakdown (present / absent / cancelled).
- FAB → course editor.
- Tap card → course detail screen.

### Course editor
- Basics: name, code, credits, faculty, target attendance (default 75%).
- "Same location for every class" toggle. When enabled, only one location field is shown.
- Weekly schedule builder: multiple entries. Each entry has a weekday chip row, start/end time
  pickers, optional per-entry location.
- Save regenerates sessions for the whole semester automatically, preserving already-marked sessions.
- Delete removes the course, its schedule, sessions, and cleans up on-disk resource files.

### Course detail
- Attendance stats (Present / Absent / Cancelled / % vs target).
- Weekly schedule summary.
- Course resources:
  - Attach files (PDF / DOCX / PPT / TXT / any type) via document picker → copied to app documents.
  - Attach images via image library → copied to app documents.
  - Attach links (auto-detected as YouTube / Google Drive / Website).
  - Rename, delete (auto-removes local file), open (`Linking.openURL`).

### Holiday editor
- Name + optional description, holiday type (Short / Long / Exam / Event), start/end dates.
- Adding a Short/Long holiday regenerates all sessions so the affected days no longer produce
  classes.

### AI (placeholder)
- Illustration + "Offline AI Assistant" title + "Coming Soon" badge and description.
- No AI code, no dependencies, no network.

### Profile
- Avatar with initial, name, roll / department.
- Edit profile drawer with name / roll / phone / email / institute / department fields (all stored
  locally in the `user_profile` table).
- Attendance summary card (Present / Absent / Overall %).
- Semester history with the active semester badge.
- Settings rows:
  - Theme (light / dark / system) — cycles on tap; persisted via `@/src/utils/storage`.
  - Export backup — writes JSON of every table to the documents dir and opens the share sheet.
  - Restore backup — picks a JSON file, validates the Attendance+ signature, wipes tables and
    re-inserts everything, then regenerates sessions.
  - Reset app — wipes DB and returns to onboarding.
  - Privacy — reassurance toast.
  - About — version dialog.

## Data model (SQLite)
- `semester` — active semester + history.
- `course` — per-semester course metadata.
- `weekly_schedule` — course × weekday × start/end/location.
- `class_session` — auto-generated cross product of `semester` date range × `weekly_schedule`, minus
  blocking holidays. Stores per-session status + free-text note.
- `holiday` — per-semester dated events with a `type` used to pick the calendar color.
- `resource` — per-course files (with a local `file_uri`) and links (`link_url` + `link_kind`).
- `user_profile` — singleton (`id = 1`) with student details.

## Web preview note
The Metro dev server cannot resolve the `.wasm` file expo-sqlite requires on web, and the container
does not send the SharedArrayBuffer headers. To keep the browser preview functional, `src/db/index.web.ts`
implements a tiny in-memory shim that pattern-matches the SQL our repo issues. Native builds still
use real SQLite for on-device persistence.
