import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const projectRoot = process.cwd();
const tempRoot = path.join(os.tmpdir(), "english-daily-next-build");
const tempProjectRoot = path.join(tempRoot, "workspace");

function removeIfExists(targetPath) {
  fs.rmSync(targetPath, { recursive: true, force: true });
}

function ensureDirectory(targetPath) {
  fs.mkdirSync(targetPath, { recursive: true });
}

function getFilesystemType(cwdPath) {
  if (process.platform !== "win32") {
    return "";
  }

  const drive = path.parse(cwdPath).root.replace(/\\+$/, "");
  if (!drive) {
    return "";
  }

  const result = spawnSync("cmd.exe", ["/d", "/s", "/c", `fsutil fsinfo volumeinfo ${drive}`], {
    encoding: "utf8",
  });

  if (result.status !== 0) {
    return "";
  }

  const match = result.stdout.match(/File System Name\s*:\s*(.+)/i);
  return match ? match[1].trim() : "";
}

function shouldSkipRelativePath(relativePath) {
  if (!relativePath) {
    return false;
  }

  const normalized = relativePath.replace(/\\/g, "/");
  return [
    ".git",
    ".next",
    ".npm-cache",
    "legacy-app",
    "tools/local-server",
  ].some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`));
}

function copyProject(sourceDir, targetDir, relativePath = "") {
  if (shouldSkipRelativePath(relativePath)) {
    return;
  }

  const sourcePath = relativePath ? path.join(sourceDir, relativePath) : sourceDir;
  const targetPath = relativePath ? path.join(targetDir, relativePath) : targetDir;
  const stats = fs.statSync(sourcePath);

  if (stats.isDirectory()) {
    ensureDirectory(targetPath);
    for (const entry of fs.readdirSync(sourcePath)) {
      copyProject(sourceDir, targetDir, path.join(relativePath, entry));
    }
    return;
  }

  ensureDirectory(path.dirname(targetPath));
  fs.copyFileSync(sourcePath, targetPath);
}

function runNextBuild(cwdPath) {
  const nextCli = path.join(cwdPath, "node_modules", "next", "dist", "bin", "next");
  const result = spawnSync(process.execPath, [nextCli, "build"], {
    cwd: cwdPath,
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });

  return result.status ?? 1;
}

function copyBuildArtifactsBack(sourceDir, targetDir) {
  removeIfExists(path.join(targetDir, ".next"));
  fs.cpSync(path.join(sourceDir, ".next"), path.join(targetDir, ".next"), {
    recursive: true,
    force: true,
  });
}

const filesystemType = getFilesystemType(projectRoot);

if (filesystemType && filesystemType.toLowerCase() !== "exfat") {
  process.exit(runNextBuild(projectRoot));
}

console.log(
  `Detected ${filesystemType || "an unsupported"} filesystem for ${projectRoot}. ` +
  "Running the production build from a temporary NTFS workspace."
);

removeIfExists(tempRoot);
ensureDirectory(tempProjectRoot);
copyProject(projectRoot, tempProjectRoot);

const status = runNextBuild(tempProjectRoot);

if (status === 0) {
  copyBuildArtifactsBack(tempProjectRoot, projectRoot);
}

process.exit(status);
