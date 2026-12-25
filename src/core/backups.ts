import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export interface DiscoveredDirectory {
  path: string;
  source: "env" | "custom" | "default-candidate";
  exists: boolean;
  fileCount: number;
  totalBytes: number;
  vehicleShareFiles: string[];
  lastModifiedAt?: string;
}

export interface BackupFileEntry {
  relativePath: string;
  sizeBytes: number;
  sha256: string;
}

export interface BackupManifest {
  id: string;
  createdAt: string;
  sourceDir: string;
  label: string;
  notes?: string;
  fileCount: number;
  totalBytes: number;
  files: BackupFileEntry[];
}

export interface IntegrityResult {
  backupId: string;
  valid: boolean;
  checkedFiles: number;
  missingFiles: string[];
  corruptedFiles: string[];
  extraFiles: string[];
}

export function getMcpHomeDir(): string {
  return (
    process.env.SAVE_GARAGE_MCP_HOME ||
    path.join(os.homedir(), ".save-garage-mcp")
  );
}

export function getDefaultBackupRoot(): string {
  return path.join(getMcpHomeDir(), "backups");
}

function getCandidateSaveGarageDirs(): Array<{
  dir: string;
  source: "env" | "default-candidate";
}> {
  const home = os.homedir();
  const candidates: Array<{ dir: string; source: "env" | "default-candidate" }> =
    [];

  if (process.env.SAVE_GARAGE_DIR) {
    candidates.push({
      dir: path.resolve(process.env.SAVE_GARAGE_DIR),
      source: "env",
    });
  }

  const platform = os.platform();
  if (platform === "darwin") {
    candidates.push(
      {
        dir: path.join(home, "Library", "Application Support", "SaveGarage"),
        source: "default-candidate",
      },
      {
        dir: path.join(home, "Library", "Application Support", "Save Garage"),
        source: "default-candidate",
      },
      {
        dir: path.join(home, "Library", "Application Support", "save-garage"),
        source: "default-candidate",
      },
      {
        dir: path.join(home, "Documents", "SaveGarage"),
        source: "default-candidate",
      },
      {
        dir: path.join(home, "Documents", "Save Garage"),
        source: "default-candidate",
      },
      {
        dir: path.join(home, ".save-garage"),
        source: "default-candidate",
      }
    );
  } else if (platform === "win32") {
    const appData = process.env.APPDATA || path.join(home, "AppData", "Roaming");
    const localAppData =
      process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
    candidates.push(
      { dir: path.join(appData, "SaveGarage"), source: "default-candidate" },
      { dir: path.join(localAppData, "SaveGarage"), source: "default-candidate" },
      { dir: path.join(appData, "Save Garage"), source: "default-candidate" },
      { dir: path.join(localAppData, "Save Garage"), source: "default-candidate" },
      { dir: path.join(home, "Documents", "SaveGarage"), source: "default-candidate" },
      { dir: path.join(home, "Documents", "Save Garage"), source: "default-candidate" }
    );
  } else {
    candidates.push(
      { dir: path.join(home, ".config", "SaveGarage"), source: "default-candidate" },
      { dir: path.join(home, ".config", "save-garage"), source: "default-candidate" },
      { dir: path.join(home, ".local", "share", "SaveGarage"), source: "default-candidate" },
      { dir: path.join(home, ".local", "share", "save-garage"), source: "default-candidate" },
      { dir: path.join(home, "SaveGarage"), source: "default-candidate" },
      { dir: path.join(home, "Save Garage"), source: "default-candidate" }
    );
  }

  return candidates;
}

async function walkFiles(
  rootDir: string,
  currentDir = rootDir,
  maxFiles = 5000
): Promise<Array<{ fullPath: string; relativePath: string; sizeBytes: number; mtimeMs: number }>> {
  const results: Array<{
    fullPath: string;
    relativePath: string;
    sizeBytes: number;
    mtimeMs: number;
  }> = [];

  const entries = await fs.readdir(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    if (results.length >= maxFiles) break;
    if (entry.isSymbolicLink()) continue; // never follow symlinks during save operations
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      const nested = await walkFiles(rootDir, fullPath, maxFiles - results.length);
      results.push(...nested);
    } else if (entry.isFile()) {
      const stat = await fs.stat(fullPath);
      results.push({
        fullPath,
        relativePath: path.relative(rootDir, fullPath).split(path.sep).join("/"),
        sizeBytes: stat.size,
        mtimeMs: stat.mtimeMs,
      });
    }
  }
  return results;
}

async function sha256File(filePath: string): Promise<string> {
  const buf = await fs.readFile(filePath);
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function assertSafeSourceDir(resolvedDir: string): void {
  const root = path.parse(resolvedDir).root;
  const home = path.resolve(os.homedir());
  if (resolvedDir === root || resolvedDir === home) {
    throw new Error(
      `Refusing to operate on top-level directory "${resolvedDir}". Point to a specific Save Garage or save slot directory.`
    );
  }
}

export async function discoverSaveDirectories(
  customPath?: string
): Promise<DiscoveredDirectory[]> {
  const toCheck: Array<{ dir: string; source: "env" | "custom" | "default-candidate" }> =
    [];
  const seen = new Set<string>();

  if (customPath) {
    const resolved = path.resolve(customPath);
    seen.add(resolved);
    toCheck.push({ dir: resolved, source: "custom" });
  }

  for (const candidate of getCandidateSaveGarageDirs()) {
    const resolved = path.resolve(candidate.dir);
    if (!seen.has(resolved)) {
      seen.add(resolved);
      toCheck.push({ dir: resolved, source: candidate.source });
    }
  }

  const results: DiscoveredDirectory[] = [];
  for (const item of toCheck) {
    try {
      const stat = await fs.stat(item.dir);
      if (!stat.isDirectory()) {
        results.push({
          path: item.dir,
          source: item.source,
          exists: false,
          fileCount: 0,
          totalBytes: 0,
          vehicleShareFiles: [],
        });
        continue;
      }
      const files = await walkFiles(item.dir);
      let totalBytes = 0;
      let latestMtime = 0;
      const vehicleShareFiles: string[] = [];

      for (const f of files) {
        totalBytes += f.sizeBytes;
        if (f.mtimeMs > latestMtime) latestMtime = f.mtimeMs;
        if (f.relativePath.endsWith(".sgvehicle.json")) {
          vehicleShareFiles.push(f.relativePath);
        }
      }

      results.push({
        path: item.dir,
        source: item.source,
        exists: true,
        fileCount: files.length,
        totalBytes,
        vehicleShareFiles,
        lastModifiedAt: latestMtime ? new Date(latestMtime).toISOString() : undefined,
      });
    } catch {
      results.push({
        path: item.dir,
        source: item.source,
        exists: false,
        fileCount: 0,
        totalBytes: 0,
        vehicleShareFiles: [],
      });
    }
  }

  return results;
}

function slugifyLabel(label: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return slug || "snapshot";
}

export async function createSaveBackup(options: {
  sourceDir: string;
  label?: string;
  notes?: string;
  backupRoot?: string;
}): Promise<BackupManifest> {
  const resolvedSource = path.resolve(options.sourceDir);
  assertSafeSourceDir(resolvedSource);

  const stat = await fs.stat(resolvedSource).catch(() => null);
  if (!stat || !stat.isDirectory()) {
    throw new Error(`Source directory does not exist or is not a directory: ${resolvedSource}`);
  }

  const files = await walkFiles(resolvedSource);
  if (files.length === 0) {
    throw new Error(`Source directory is empty; nothing to back up: ${resolvedSource}`);
  }

  const backupRoot = path.resolve(options.backupRoot ?? getDefaultBackupRoot());
  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  const label = options.label?.trim() || path.basename(resolvedSource);
  const shortRand = crypto.randomBytes(3).toString("hex");
  const id = `${stamp}_${slugifyLabel(label)}_${shortRand}`;

  const backupDir = path.join(backupRoot, id);
  const filesRoot = path.join(backupDir, "files");
  await fs.mkdir(filesRoot, { recursive: true });

  const manifestFiles: BackupFileEntry[] = [];
  let totalBytes = 0;

  for (const file of files) {
    const destPath = path.join(filesRoot, ...file.relativePath.split("/"));
    await fs.mkdir(path.dirname(destPath), { recursive: true });
    await fs.copyFile(file.fullPath, destPath);
    const sha256 = await sha256File(destPath);
    manifestFiles.push({
      relativePath: file.relativePath,
      sizeBytes: file.sizeBytes,
      sha256,
    });
    totalBytes += file.sizeBytes;
  }

  const manifest: BackupManifest = {
    id,
    createdAt: now.toISOString(),
    sourceDir: resolvedSource,
    label,
    ...(options.notes?.trim() ? { notes: options.notes.trim() } : {}),
    fileCount: manifestFiles.length,
    totalBytes,
    files: manifestFiles,
  };

  await fs.writeFile(
    path.join(backupDir, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );

  return manifest;
}

export async function listSaveBackups(
  backupRoot?: string
): Promise<BackupManifest[]> {
  const root = path.resolve(backupRoot ?? getDefaultBackupRoot());
  const entries = await fs.readdir(root, { withFileTypes: true }).catch(() => []);
  const manifests: BackupManifest[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const manifestPath = path.join(root, entry.name, "manifest.json");
    try {
      const raw = await fs.readFile(manifestPath, "utf8");
      const parsed = JSON.parse(raw) as BackupManifest;
      manifests.push(parsed);
    } catch {
      // skip incomplete or non-manifest directories
    }
  }

  manifests.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return manifests;
}

function assertSafeBackupId(backupId: string): void {
  if (!/^[a-zA-Z0-9._-]+$/.test(backupId) || backupId.includes("..")) {
    throw new Error(`Invalid backup ID: "${backupId}"`);
  }
}

export async function verifyBackupIntegrity(
  backupId: string,
  backupRoot?: string
): Promise<IntegrityResult> {
  assertSafeBackupId(backupId);
  const root = path.resolve(backupRoot ?? getDefaultBackupRoot());
  const backupDir = path.join(root, backupId);
  const manifestPath = path.join(backupDir, "manifest.json");
  const filesRoot = path.join(backupDir, "files");

  const raw = await fs.readFile(manifestPath, "utf8");
  const manifest = JSON.parse(raw) as BackupManifest;

  const missingFiles: string[] = [];
  const corruptedFiles: string[] = [];
  const expectedSet = new Set<string>();

  for (const entry of manifest.files) {
    expectedSet.add(entry.relativePath);
    const fullPath = path.join(filesRoot, ...entry.relativePath.split("/"));
    try {
      const actualHash = await sha256File(fullPath);
      if (actualHash !== entry.sha256) {
        corruptedFiles.push(entry.relativePath);
      }
    } catch {
      missingFiles.push(entry.relativePath);
    }
  }

  const actualFiles = await walkFiles(filesRoot).catch(() => []);
  const extraFiles = actualFiles
    .map((f) => f.relativePath)
    .filter((rel) => !expectedSet.has(rel));

  return {
    backupId,
    valid:
      missingFiles.length === 0 &&
      corruptedFiles.length === 0 &&
      extraFiles.length === 0,
    checkedFiles: manifest.files.length,
    missingFiles,
    corruptedFiles,
    extraFiles,
  };
}

export async function restoreSaveBackup(options: {
  backupId: string;
  targetDir?: string;
  backupRoot?: string;
  createSafetyBackup?: boolean;
}): Promise<{
  restoredBackupId: string;
  targetDir: string;
  restoredFiles: number;
  safetyBackupId?: string;
}> {
  assertSafeBackupId(options.backupId);
  const root = path.resolve(options.backupRoot ?? getDefaultBackupRoot());
  const backupDir = path.join(root, options.backupId);
  const manifestRaw = await fs.readFile(
    path.join(backupDir, "manifest.json"),
    "utf8"
  );
  const manifest = JSON.parse(manifestRaw) as BackupManifest;

  const integrity = await verifyBackupIntegrity(options.backupId, root);
  if (!integrity.valid) {
    throw new Error(
      `Backup "${options.backupId}" failed SHA-256 integrity verification (missing: ${integrity.missingFiles.length}, corrupted: ${integrity.corruptedFiles.length}, extra: ${integrity.extraFiles.length}). Refusing to restore.`
    );
  }

  const targetDir = path.resolve(options.targetDir ?? manifest.sourceDir);
  assertSafeSourceDir(targetDir);

  let safetyBackupId: string | undefined;
  const shouldCreateSafety = options.createSafetyBackup ?? true;
  if (shouldCreateSafety) {
    const existing = await walkFiles(targetDir).catch(() => []);
    if (existing.length > 0) {
      const safety = await createSaveBackup({
        sourceDir: targetDir,
        label: `pre-restore-${manifest.label}`,
        notes: `Automatic safety snapshot created before restoring backup ${options.backupId}`,
        backupRoot: root,
      });
      safetyBackupId = safety.id;
    }
  }

  await fs.mkdir(targetDir, { recursive: true });
  const filesRoot = path.join(backupDir, "files");

  for (const entry of manifest.files) {
    const src = path.join(filesRoot, ...entry.relativePath.split("/"));
    const dest = path.join(targetDir, ...entry.relativePath.split("/"));
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.copyFile(src, dest);
  }

  return {
    restoredBackupId: options.backupId,
    targetDir,
    restoredFiles: manifest.files.length,
    safetyBackupId,
  };
}
