# AdonisJS 4 Use Navigator

IDE navigation (`Cmd+Click` / `Ctrl+Click` / `F12` / `Cmd+B`) and opt-in TypeScript IntelliSense for AdonisJS 4 global `use('...')` and `Factory.model('...')` imports across **Antigravity IDE**, **Visual Studio Code**, and **JetBrains IDEs** (IntelliJ IDEA, WebStorm, PhpStorm, GoLand, PyCharm Pro).

---

## Why

AdonisJS 4 loads modules dynamically through the IoC container's global `use('App/...')` helper instead of static ES `import` / `require(...)`. Standard language servers cannot resolve those string literals, so clicking `use('App/Services/...')` or `Service.method()` does nothing out of the box.

This repository provides native plugins for all three editor families without modifying any application code or polluting git status.

---

## Features

- **Direct Go to File (`Cmd+Click` / `Ctrl+Click` / `F12` / `Cmd+B`):**
  - Resolves any namespace declared in your Adonis `package.json` `"autoload"` map (e.g. `App/...` -> `./app/...`, custom namespaces like `OnitReplica/...` -> `./app-onit-replica/...`), including directory `index.js` entry points and Prettier-wrapped multiline `use(\n  'App/...',\n)` calls.
  - Resolves `Factory.model('App/Models/...')` string literals directly to model files.
  - Resolves Adonis 4 core container bindings directly into `node_modules/@adonisjs/...` (`Database`, `Config`, `Event`, `Model`, `Route`, `Redis`, `Drive`, `Validator`, `Encryption`, `Hash`, `Env`, `Helpers`, `BaseExceptionHandler`, `Factory`, `Logger`).
- **Zero unsolicited writes by default:** String navigation works immediately on read-only workspaces.
- **Opt-in Method Click-Through & Autocomplete (`.adonis-ioc.d.ts` + `jsconfig.json`):**
  - On demand or when `autoGenerateTypes` is enabled, generates `.adonis-ioc.d.ts` (`declare function use(id: ...): typeof import(...)`) and a non-destructive `jsconfig.json` (only created if neither `jsconfig.json` nor `tsconfig.json` exists) so `Cmd+Click` on `MyService.myMethod()` jumps straight to the method implementation with full parameter hints and JSDoc hover docs.
  - Optionally (`addToGitExclude: true`, default) adds both generated files to your repository's local `.git/info/exclude` (supporting both standard `.git/` directories and linked git worktrees) so `git status` stays clean.

---

## Installation

### Antigravity IDE

**Option A — Open VSX (once published):**
Search for `AdonisJS 4 Use Navigator` (`wahabtobibello.adonis4-use-navigator`) in Extensions and click **Install**.

**Option B — Install `.vsix` from [GitHub Releases](https://github.com/wahabtobibello/adonis4-use-navigator/releases):**
1. Download `adonis4-use-navigator-0.1.0.vsix`.
2. Install via CLI or Extensions view (`...` -> **Install from VSIX...**):
   ```bash
   "/Applications/Antigravity IDE.app/Contents/Resources/app/bin/antigravity-ide" \
     --install-extension adonis4-use-navigator-0.1.0.vsix --force
   ```
3. Reload the window (`Cmd+Shift+P` -> **Developer: Reload Window**).

### Visual Studio Code

**Option A — VS Code Marketplace (once published):**
Search for `AdonisJS 4 Use Navigator` (`wahabtobibello.adonis4-use-navigator`) in Extensions and click **Install**.

**Option B — Install `.vsix` from [GitHub Releases](https://github.com/wahabtobibello/adonis4-use-navigator/releases):**
```bash
code --install-extension adonis4-use-navigator-0.1.0.vsix --force
```

### JetBrains IDEs (IntelliJ IDEA Ultimate, WebStorm, PhpStorm, GoLand, PyCharm Pro)

Compatible with build `242+` (2024.2 through 2026.3+); requires the bundled **JavaScript and TypeScript** plugin.

**Option A — JetBrains Marketplace (once approved):**
Open **Settings / Preferences -> Plugins -> Marketplace**, search for **AdonisJS 4 Use Navigator**, and click **Install**.

**Option B — Install Plugin from Disk via [GitHub Releases](https://github.com/wahabtobibello/adonis4-use-navigator/releases):**
1. Download `adonis4-use-navigator-jetbrains-0.1.0.zip` (do not unzip it).
2. In your JetBrains IDE, open **Settings / Preferences -> Plugins -> Gear icon -> Install Plugin from Disk...**.
3. Select `adonis4-use-navigator-jetbrains-0.1.0.zip` and restart the IDE if prompted.

---

## Opt-in Method Click-Through & Autocomplete

Clicking the string `'App/Services/UserService'` works immediately with zero configuration. To also enable **method-level Go to Definition** (e.g. clicking `decide` in `UserService.decide(...)`) and IntelliSense:

### VS Code / Antigravity IDE
- **One-time command:** Open Command Palette (`Cmd+Shift+P`) and run **`AdonisJS 4: Generate IoC Types (.adonis-ioc.d.ts)`**.
- **Automatic sync (recommended for daily Adonis repos):** Add to workspace `.vscode/settings.json` or User Settings:
  ```json
  {
    "adonis4UseNavigator.autoGenerateTypes": true,
    "adonis4UseNavigator.addToGitExclude": true
  }
  ```

### JetBrains IDEs
- **One-time action:** Run **Tools -> AdonisJS 4: Generate IoC Types (.adonis-ioc.d.ts)**.
- **Automatic sync:** Enable **Automatically generate `.adonis-ioc.d.ts` and `jsconfig.json`** under **Settings / Preferences -> Tools -> AdonisJS 4 Use Navigator**.

---

## How Autoload Discovery Works

The navigator locates your Adonis 4 `package.json` (at the workspace root or one level down, e.g. `api/package.json`) checking for `"autoload"` alongside `"adonis-version"` or `@adonisjs/framework`:

```json
{
  "adonis-version": "4.1.0",
  "autoload": {
    "App": "./app",
    "OnitReplica": "./app-onit-replica"
  }
}
```

Any namespace key in `"autoload"` is automatically supported for both string navigation and `.adonis-ioc.d.ts` overload generation.

---

## Repository Layout

```text
.
├── packages/
│   ├── vscode-extension/     # Antigravity IDE & VS Code extension (.vsix)
│   └── jetbrains-plugin/     # Native Kotlin plugin for JetBrains IDEs (.zip)
├── .github/workflows/
│   ├── ci.yml                # Build & unit tests on push / PR
│   └── release.yml           # GitHub Release + Open VSX / VSCE / JetBrains publish on v* tags
├── PUBLISHING.md             # Marketplace token setup and release process
└── README.md
```

---

## Local Development

### VS Code / Antigravity Extension
```bash
cd packages/vscode-extension
npm test
npm run package
```

### JetBrains Plugin
Requires JDK 21+ (`JAVA_HOME`).
```bash
cd packages/jetbrains-plugin
./gradlew test buildPlugin
```
The distributable ZIP is written to `packages/jetbrains-plugin/build/distributions/`.

---

## License

[MIT](LICENSE)
