// Course resource file handling — copy picked files into app documents dir,
// delete orphans when a course is removed, etc.

import type Ionicons from "@expo/vector-icons/Ionicons";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { Alert, Linking, Platform } from "react-native";

import { addResource, listResources, deleteResource as dbDeleteResource } from "../db/repo";
import { LinkKind } from "../db";

export const RESOURCE_DIR = `${FileSystem.documentDirectory}resources/`;

export async function ensureResourceDir() {
  const info = await FileSystem.getInfoAsync(RESOURCE_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(RESOURCE_DIR, { intermediates: true });
  }
}

function sanitize(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 120);
}

// Copy a source file into the app's documents dir (isolated per-course) and register in DB.
export async function pickAndAttachFile(courseId: number): Promise<boolean> {
  const res = await DocumentPicker.getDocumentAsync({
    type: [
      "application/pdf",
      "image/*",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "application/msword",
      "application/vnd.ms-powerpoint",
      "text/plain",
      "*/*",
    ],
    multiple: false,
    copyToCacheDirectory: true,
  });
  if (res.canceled) return false;
  const asset = res.assets?.[0];
  if (!asset) return false;
  await ensureResourceDir();
  const courseDir = `${RESOURCE_DIR}${courseId}/`;
  const courseInfo = await FileSystem.getInfoAsync(courseDir);
  if (!courseInfo.exists) await FileSystem.makeDirectoryAsync(courseDir, { intermediates: true });
  const filename = `${Date.now()}_${sanitize(asset.name || "file")}`;
  const dest = `${courseDir}${filename}`;
  await FileSystem.copyAsync({ from: asset.uri, to: dest });
  await addResource({
    course_id: courseId,
    kind: "file",
    name: asset.name || filename,
    mime: asset.mimeType ?? null,
    file_uri: dest,
    size: asset.size ?? null,
  });
  return true;
}

export async function pickAndAttachImage(courseId: number): Promise<boolean> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    if (!perm.canAskAgain) {
      Alert.alert(
        "Photos permission",
        "Enable Photos access in Settings to attach images.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Open Settings", onPress: () => Linking.openSettings() },
        ],
      );
    }
    return false;
  }
  const res = await ImagePicker.launchImageLibraryAsync({
    allowsEditing: false,
    quality: 0.9,
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
  });
  if (res.canceled) return false;
  const asset = res.assets?.[0];
  if (!asset) return false;
  await ensureResourceDir();
  const courseDir = `${RESOURCE_DIR}${courseId}/`;
  const info = await FileSystem.getInfoAsync(courseDir);
  if (!info.exists) await FileSystem.makeDirectoryAsync(courseDir, { intermediates: true });
  const ext = asset.uri.split(".").pop() || "jpg";
  const filename = `${Date.now()}_image.${ext}`;
  const dest = `${courseDir}${filename}`;
  await FileSystem.copyAsync({ from: asset.uri, to: dest });
  await addResource({
    course_id: courseId,
    kind: "file",
    name: asset.fileName || filename,
    mime: asset.mimeType ?? "image/jpeg",
    file_uri: dest,
    size: asset.fileSize ?? null,
  });
  return true;
}

export async function attachLink(input: {
  courseId: number;
  name: string;
  url: string;
}): Promise<boolean> {
  const url = input.url.trim();
  if (!url) return false;
  const linkKind: LinkKind = /youtu(be\.com|\.be)/i.test(url)
    ? "youtube"
    : /drive\.google\.com/i.test(url)
      ? "drive"
      : "website";
  await addResource({
    course_id: input.courseId,
    kind: "link",
    name: input.name.trim() || url,
    link_url: url,
    link_kind: linkKind,
  });
  return true;
}

// Delete a resource: if it's a file, remove from disk too.
export async function removeResource(id: number, fileUri: string | null) {
  if (fileUri) {
    try {
      const info = await FileSystem.getInfoAsync(fileUri);
      if (info.exists) await FileSystem.deleteAsync(fileUri, { idempotent: true });
    } catch (e) {
      // silent
    }
  }
  await dbDeleteResource(id);
}

// Clean up files on disk for a course (before deleting course row).
export async function cleanupCourseFiles(courseId: number) {
  const resources = await listResources(courseId);
  for (const r of resources) {
    if (r.file_uri) {
      try {
        const info = await FileSystem.getInfoAsync(r.file_uri);
        if (info.exists) await FileSystem.deleteAsync(r.file_uri, { idempotent: true });
      } catch (e) {
        // silent
      }
    }
  }
  const courseDir = `${RESOURCE_DIR}${courseId}/`;
  try {
    const info = await FileSystem.getInfoAsync(courseDir);
    if (info.exists) await FileSystem.deleteAsync(courseDir, { idempotent: true });
  } catch (e) {
    // silent
  }
}

export function openLink(url: string) {
  Linking.openURL(url).catch(() => {
    // silent
  });
}

// Format a byte size to human string.
export function humanSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "";
  const k = 1024;
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function resourceIcon(r: {
  kind: "file" | "link";
  mime: string | null;
  link_kind: LinkKind | null;
  name: string;
}): { name: keyof typeof Ionicons.glyphMap; color?: string } {
  if (r.kind === "link") {
    if (r.link_kind === "youtube") return { name: "logo-youtube" };
    if (r.link_kind === "drive") return { name: "cloud-outline" };
    return { name: "link-outline" };
  }
  const mime = r.mime?.toLowerCase() ?? "";
  const nameLower = r.name.toLowerCase();
  if (mime.includes("pdf") || nameLower.endsWith(".pdf")) return { name: "document-text" };
  if (mime.startsWith("image/")) return { name: "image" };
  if (mime.includes("word") || nameLower.endsWith(".docx") || nameLower.endsWith(".doc"))
    return { name: "document" };
  if (
    mime.includes("presentation") ||
    nameLower.endsWith(".pptx") ||
    nameLower.endsWith(".ppt")
  )
    return { name: "easel" };
  if (mime.startsWith("text/") || nameLower.endsWith(".txt")) return { name: "document-outline" };
  return { name: "document" };
}

// Platform-specific note.
export const HAS_SHARE = Platform.OS !== "web";
