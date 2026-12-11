#!/usr/bin/env node
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const MANIFESTS_DIR = path.join(ROOT, "manifests");
const DOCS_DIR = path.join(ROOT, "docs");

const ALLOWED_KINDS = new Set(["app", "widget", "workspace", "datasource", "webshop"]);
const ALLOWED_RUNTIMES = new Set(["native_bundled", "web_iframe", "external_browser", "declarative_json"]);
const ALLOWED_COMMERCE = new Set(["none", "physical_goods", "digital_goods"]);
const ALLOWED_PERMISSIONS = new Set([
  "ui:read",
  "storage:stats",
  "web:browse",
  "workspaces:write",
  "vfs:read",
  "vfs:write",
  "transfer:run",
  "vault:catalog",
  "projects:read",
  "projects:write",
  "contacts:read",
  "contacts:write",
  "notes:read",
  "notes:write",
]);

const entries = fs.readdirSync(MANIFESTS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory());
const items = [];
const errors = [];

for (const dir of entries.sort((a, b) => a.name.localeCompare(b.name))) {
  const mPath = path.join(MANIFESTS_DIR, dir.name, "manifest.json");
  if (!fs.existsSync(mPath)) {
    errors.push(`${dir.name}: missing manifest.json`);
    continue;
  }
  let m;
  try {
    m = JSON.parse(fs.readFileSync(mPath, "utf8"));
  } catch (err) {
    errors.push(`${dir.name}: invalid JSON (${err.message})`);
    continue;
  }

  // QA Gate 1: ID, folder match, kind & SemVer
  if (!m.id || !/^[a-z0-9][a-z0-9-]{2,48}$/.test(m.id) || m.id !== dir.name) {
    errors.push(`${dir.name}: id must match directory name and ^[a-z0-9][a-z0-9-]{2,48}$`);
  }
  if (!ALLOWED_KINDS.has(m.kind)) {
    errors.push(`${dir.name}: unsupported kind '${m.kind}'`);
  }
  if (!m.version || !/^\d+\.\d+\.\d+(-[a-zA-Z0-9.-]+)?$/.test(m.version)) {
    errors.push(`${dir.name}: version '${m.version}' is not valid semver`);
  }

  // QA Gate 2: Runtime mode & Store safety (no external arbitrary native code)
  if (!ALLOWED_RUNTIMES.has(m.runtimeMode)) {
    errors.push(`${dir.name}: invalid runtimeMode '${m.runtimeMode}'`);
  }
  if (m.runtimeMode === "native_bundled" && !m.firstParty) {
    errors.push(`${dir.name}: third-party modules cannot use native_bundled (use web_iframe or external_browser)`);
  }

  // QA Gate 3: HTTPS transport security
  if (m.runtimeMode === "web_iframe" || m.runtimeMode === "external_browser") {
    if (!m.entryUrl || !m.entryUrl.startsWith("https://")) {
      errors.push(`${dir.name}: entryUrl must use https://`);
    }
  }
  if (m.repoUrl && !m.repoUrl.startsWith("https://")) {
    errors.push(`${dir.name}: repoUrl must use https://`);
  }

  // QA Gate 4: Commerce classification (Apple 3.1.1 / Google Play)
  if (!ALLOWED_COMMERCE.has(m.commerceKind)) {
    errors.push(`${dir.name}: invalid commerceKind '${m.commerceKind}'`);
  }
  if (m.kind === "webshop" && m.commerceKind !== "physical_goods" && m.commerceKind !== "digital_goods") {
    errors.push(`${dir.name}: webshops must classify commerceKind as physical_goods or digital_goods`);
  }

  // QA Gate 5: Least-privilege permission scopes
  if (!Array.isArray(m.permissions) || m.permissions.length === 0) {
    errors.push(`${dir.name}: permissions array must declare at least one scope`);
  } else {
    for (const p of m.permissions) {
      if (!ALLOWED_PERMISSIONS.has(p)) {
        errors.push(`${dir.name}: unknown permission scope '${p}'`);
      }
    }
  }

  // Optional fields validation: nativeAppId & workspacePreset
  if (m.nativeAppId !== undefined && typeof m.nativeAppId !== "string") {
    errors.push(`${dir.name}: nativeAppId must be a string`);
  }
  if (m.workspacePreset !== undefined) {
    if (
      typeof m.workspacePreset !== "object" ||
      m.workspacePreset === null ||
      Array.isArray(m.workspacePreset)
    ) {
      errors.push(`${dir.name}: workspacePreset must be an object`);
    } else {
      const wp = m.workspacePreset;
      if (
        !Array.isArray(wp.installedApps) ||
        !wp.installedApps.every((x) => typeof x === "string")
      ) {
        errors.push(`${dir.name}: workspacePreset.installedApps must be an array of strings`);
      }
      if (
        !Array.isArray(wp.pinnedWidgets) ||
        !wp.pinnedWidgets.every((x) => typeof x === "string")
      ) {
        errors.push(`${dir.name}: workspacePreset.pinnedWidgets must be an array of strings`);
      }
      if (wp.color !== undefined && typeof wp.color !== "string") {
        errors.push(`${dir.name}: workspacePreset.color must be a string`);
      }
    }
  }

  items.push(m);
}

if (errors.length > 0) {
  console.error("Marketplace QA Gate Failures:\n - " + errors.join("\n - "));
  process.exit(1);
}

fs.mkdirSync(DOCS_DIR, { recursive: true });
fs.writeFileSync(path.join(DOCS_DIR, ".nojekyll"), "");

const indexPayload = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  centralHubUrl: "https://github.com/superskiller/skillpass-space",
  registryUrl: "https://superskiller.github.io/marketplace-registry/index.json",
  items,
};
const jsonText = JSON.stringify(indexPayload, null, 2) + "\n";
const sha256 = createHash("sha256").update(jsonText).digest("hex");

fs.writeFileSync(path.join(DOCS_DIR, "index.json"), jsonText, "utf8");
fs.writeFileSync(path.join(DOCS_DIR, "index.sha256"), `${sha256}  index.json\n`, "utf8");

console.log(`Validated ${items.length} marketplace manifests. SHA256=${sha256}`);
