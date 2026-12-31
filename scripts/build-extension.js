/**
 * Build and package script for OpenPlate Browser Extension (Task 3.2)
 *
 * 1. Compiles TypeScript via `tsc -p extension/tsconfig.json`
 * 2. Flattens output into self-contained `extension/dist/`
 * 3. Rewrites ESM relative specifiers to include `.js` extensions for native browser module loading
 * 4. Copies manifest.json, HTML, and CSS assets
 */

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const ROOT_DIR = path.resolve(__dirname, "..");
const EXT_DIR = path.resolve(ROOT_DIR, "extension");
const DIST_DIR = path.resolve(EXT_DIR, "dist");
const RAW_EXT_SRC_DIST = path.resolve(DIST_DIR, "extension", "src");
const RAW_ENGINE_DIST = path.resolve(DIST_DIR, "src", "engine");

console.log("[OpenPlate] Compiling extension TypeScript...");
execSync("npx tsc -p extension/tsconfig.json", { cwd: ROOT_DIR, stdio: "inherit" });

console.log("[OpenPlate] Packaging extension files into extension/dist/...");

// Function to copy directory recursively
function copyDirRecursive(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// 1. Move compiled engine to extension/dist/engine
const targetEngineDir = path.join(DIST_DIR, "engine");
if (fs.existsSync(RAW_ENGINE_DIST)) {
  copyDirRecursive(RAW_ENGINE_DIST, targetEngineDir);
}

// 2. Move compiled extension modules to extension/dist/
if (fs.existsSync(RAW_EXT_SRC_DIST)) {
  const dirs = fs.readdirSync(RAW_EXT_SRC_DIST, { withFileTypes: true });
  for (const dir of dirs) {
    const srcPath = path.join(RAW_EXT_SRC_DIST, dir.name);
    const destPath = path.join(DIST_DIR, dir.name);
    if (dir.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// Remove raw subfolders
fs.rmSync(path.join(DIST_DIR, "extension"), { recursive: true, force: true });
fs.rmSync(path.join(DIST_DIR, "src"), { recursive: true, force: true });

// 3. Copy Static Assets (manifest.json, HTML, CSS, icons, siteHints.json)
fs.copyFileSync(path.join(EXT_DIR, "manifest.json"), path.join(DIST_DIR, "manifest.json"));

if (fs.existsSync(path.join(EXT_DIR, "icons"))) {
  copyDirRecursive(path.join(EXT_DIR, "icons"), path.join(DIST_DIR, "icons"));
}

if (fs.existsSync(path.join(EXT_DIR, "src", "dictionary", "siteHints.json"))) {
  const dictDest = path.join(DIST_DIR, "dictionary");
  if (!fs.existsSync(dictDest)) fs.mkdirSync(dictDest, { recursive: true });
  fs.copyFileSync(
    path.join(EXT_DIR, "src", "dictionary", "siteHints.json"),
    path.join(dictDest, "siteHints.json")
  );
}

fs.copyFileSync(
  path.join(EXT_DIR, "src", "popup", "popup.html"),
  path.join(DIST_DIR, "popup", "popup.html")
);
fs.copyFileSync(
  path.join(EXT_DIR, "src", "popup", "popup.css"),
  path.join(DIST_DIR, "popup", "popup.css")
);

fs.copyFileSync(
  path.join(EXT_DIR, "src", "options", "options.html"),
  path.join(DIST_DIR, "options", "options.html")
);
fs.copyFileSync(
  path.join(EXT_DIR, "src", "options", "options.css"),
  path.join(DIST_DIR, "options", "options.css")
);

if (fs.existsSync(path.join(EXT_DIR, "src", "welcome"))) {
  const welcomeDest = path.join(DIST_DIR, "welcome");
  if (!fs.existsSync(welcomeDest)) fs.mkdirSync(welcomeDest, { recursive: true });
  fs.copyFileSync(
    path.join(EXT_DIR, "src", "welcome", "welcome.html"),
    path.join(welcomeDest, "welcome.html")
  );
  fs.copyFileSync(
    path.join(EXT_DIR, "src", "welcome", "welcome.css"),
    path.join(welcomeDest, "welcome.css")
  );
}

if (fs.existsSync(path.join(EXT_DIR, "src", "styles"))) {
  copyDirRecursive(path.join(EXT_DIR, "src", "styles"), path.join(DIST_DIR, "styles"));
}

if (fs.existsSync(path.join(EXT_DIR, "fonts"))) {
  copyDirRecursive(path.join(EXT_DIR, "fonts"), path.join(DIST_DIR, "fonts"));
}

// 4. Post-process JS files to fix ES module imports with .js extensions and correct engine path
function fixImportsInFile(filePath) {
  let content = fs.readFileSync(filePath, "utf-8");

  // Inject configured web & API base URLs from environment if set
  const webUrl = (process.env.OPENPLATE_WEB_URL || "http://localhost:5173").replace(/\/+$/, "");
  const apiUrl = (process.env.OPENPLATE_API_URL || "http://localhost:3000").replace(/\/+$/, "");
  content = content.replace(/__OPENPLATE_WEB_URL__/g, webUrl);
  content = content.replace(/__OPENPLATE_API_URL__/g, apiUrl);

  // Fix path from ../../../src/engine to relative engine path
  // In context/contextBuilder.js: from "../../../src/engine" -> from "../engine/index.js"
  content = content.replace(/from\s+["'](\.\.\/)+src\/engine["']/g, 'from "../engine/index.js"');
  content = content.replace(/from\s+["'](\.\.\/)+src\/engine\/([^"']+)["']/g, 'from "../engine/$2.js"');

  // Add .js extension to any relative imports lacking an extension
  // e.g. from "./siteDictionary" -> from "./siteDictionary.js"
  // e.g. from "../storage/extensionStorage" -> from "../storage/extensionStorage.js"
  content = content.replace(
    /from\s+["'](\.[^"']+)["']/g,
    (match, importPath) => {
      if (importPath.endsWith(".js") || importPath.endsWith(".json")) {
        return match;
      }
      return `from "${importPath}.js"`;
    }
  );

  fs.writeFileSync(filePath, content, "utf-8");
}

function processDirectory(dir) {
  const files = fs.readdirSync(dir, { withFileTypes: true });
  for (const file of files) {
    const fullPath = path.join(dir, file.name);
    if (file.isDirectory()) {
      processDirectory(fullPath);
    } else if (file.name.endsWith(".js")) {
      fixImportsInFile(fullPath);
    }
  }
}

processDirectory(DIST_DIR);

// =============================================================================
// 5. Inject externally_connectable, host_permissions (API origin), and DEV key
// =============================================================================
// DEV-only stable RSA-2048 SPKI DER base64 key (generated via Node crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }))
// Keeps unpacked extension ID stable during local development; stripped from production builds.
const DEV_MANIFEST_KEY = // gitleaks:allow -- fixed RSA public key for the development extension manifest
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA5Lh/FGG7oE1Mv3prHhxQMtHflDEDYNuUUR3yP6078crHvy0ixy+jbaYPylKLHwUhUMxjx6jwLW3P8mKb9P8O9yFolkUyiFyFEj3kmdx4pvla8t6vPDKOeY3bIcs4kToG5Pc7J/C6FiDmnrytAHD7wPDzfU3DHP2Y8hspcOTfSwcYg92wRdpUutY244loxE92e9BDUYTl1oo8PPBE7kLkxCbRstI3OREWrP6JSWtP8iUeIAjDIflMqwFGPs1B+WQ+6Xq9bZbTwe1YxbUxbtuJngHOWD4wOKbDIFkZX4KcILtgRE2X0JvSOf4cTVXmd3godWXjmSaj5gQXc+Ys8jqHYQIDAQAB";

(function patchManifest() {
  const distManifestPath = path.join(DIST_DIR, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(distManifestPath, "utf-8"));

  const webUrl = (process.env.OPENPLATE_WEB_URL || "http://127.0.0.1:5173").replace(/\/+$/, "");
  const apiUrl = (process.env.OPENPLATE_API_URL || "http://localhost:3000").replace(/\/+$/, "");
  // Chrome does NOT accept "localhost" as an externally_connectable match pattern — use 127.0.0.1 for dev
  const webOrigin = webUrl.replace("localhost", "127.0.0.1");
  const matchPattern = webOrigin.endsWith("/*") ? webOrigin : `${webOrigin}/*`;

  manifest.externally_connectable = { matches: [matchPattern] };

  // C1: Backend CORS does not allow chrome-extension:// origins, so add ONE explicit API host permission (no wildcard)
  const apiOrigin = new URL(apiUrl).origin;
  manifest.host_permissions = [`${apiOrigin}/*`];

  // Production guard: fail if placeholder URLs remain; strip dev key
  const isProduction = (process.env.NODE_ENV || "").toLowerCase() === "production";
  if (!isProduction) {
    manifest.key = DEV_MANIFEST_KEY;
  } else {
    delete manifest.key;
    const rawWebUrl = process.env.OPENPLATE_WEB_URL || "";
    const rawApiUrl = process.env.OPENPLATE_API_URL || "";
    if (!rawWebUrl || rawWebUrl.includes("localhost") || rawWebUrl.includes("127.0.0.1")) {
      console.error("[OpenPlate] PRODUCTION BUILD ERROR: OPENPLATE_WEB_URL must be set to a real domain.");
      process.exit(1);
    }
    if (!rawApiUrl || rawApiUrl.includes("localhost") || rawApiUrl.includes("127.0.0.1")) {
      console.error("[OpenPlate] PRODUCTION BUILD ERROR: OPENPLATE_API_URL must be set to a real domain.");
      process.exit(1);
    }
    // Scan dist for leftover localhost references
    function scanForLocalhost(dir) {
      const files = fs.readdirSync(dir, { withFileTypes: true });
      for (const file of files) {
        const full = path.join(dir, file.name);
        if (file.isDirectory()) {
          scanForLocalhost(full);
        } else if (file.name.endsWith(".js") || file.name.endsWith(".html")) {
          const content = fs.readFileSync(full, "utf-8");
          if (content.includes("localhost") || content.includes("127.0.0.1")) {
            console.error(`[OpenPlate] PRODUCTION BUILD ERROR: localhost found in ${full}`);
            process.exit(1);
          }
        }
      }
    }
    scanForLocalhost(DIST_DIR);
  }

  fs.writeFileSync(distManifestPath, JSON.stringify(manifest, null, 2), "utf-8");
})();

console.log("[OpenPlate] Extension successfully built to extension/dist/");
console.log("             Load unpacked: chrome://extensions or edge://extensions -> " + DIST_DIR);
