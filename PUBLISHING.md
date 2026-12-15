# Publishing Guide

GitHub Releases (`v*` tags) are published automatically by [`.github/workflows/release.yml`](.github/workflows/release.yml). Publishing to **Open VSX**, **Visual Studio Marketplace**, and **JetBrains Marketplace** is wired into the same workflow and activates automatically as soon as the repository secrets below are configured.

---

## 1. Open VSX Registry (Antigravity IDE, VSCodium, Gitpod, Theia)

1. Sign in at <https://open-vsx.org/> with your GitHub account (`wahabtobibello`).
2. Complete the **Eclipse Contributor Agreement (ECA)** and create the `wahabtobibello` namespace:
   - Profile -> **Settings -> Access Tokens** -> generate a token (`OVSX_PAT`).
   - Claim namespace `wahabtobibello` (`npx ovsx create-namespace wahabtobibello -p "$OVSX_PAT"`).
3. Add GitHub Actions repository secret **`OVSX_PAT`** under **Settings -> Secrets and variables -> Actions**.

Manual publish command:
```bash
cd packages/vscode-extension
npm run package
npx ovsx publish adonis4-use-navigator-*.vsix -p "$OVSX_PAT"
```

---

## 2. Visual Studio Marketplace (VS Code)

1. Sign in at <https://marketplace.visualstudio.com/manage> and create publisher **`wahabtobibello`**.
2. Create an Azure DevOps Personal Access Token with **Marketplace -> Manage** scope (`VSCE_PAT`).
3. Add GitHub Actions repository secret **`VSCE_PAT`**.

Manual publish command:
```bash
cd packages/vscode-extension
npm run package
npx @vscode/vsce publish --packagePath adonis4-use-navigator-*.vsix -p "$VSCE_PAT"
```

---

## 3. JetBrains Marketplace (IntelliJ IDEA, WebStorm, PhpStorm, GoLand, PyCharm)

JetBrains requires an **initial manual upload** of the plugin ZIP for human review before automated `publishPlugin` uploads are accepted for that plugin ID (`io.github.wahabtobibello.adonis4usenavigator`).

1. Build the ZIP (or download it from GitHub Releases):
   ```bash
   cd packages/jetbrains-plugin
   ./gradlew buildPlugin
   ```
2. Sign in at <https://plugins.jetbrains.com/author/me>, click **Upload plugin**, and upload `packages/jetbrains-plugin/build/distributions/adonis4-use-navigator-jetbrains-*.zip`.
3. Once approved, create a permanent Hub token at **My Profile -> Tokens** (`JETBRAINS_TOKEN`) and add it as GitHub Actions repository secret **`JETBRAINS_TOKEN`**.

---

## 4. Cutting a New Release

1. Bump versions in:
   - `packages/vscode-extension/package.json` (`"version"`)
   - `packages/jetbrains-plugin/gradle.properties` (`pluginVersion`)
2. Commit and tag:
   ```bash
   git commit --signoff -m "chore(release): v0.1.1"
   git tag v0.1.1
   git push origin main v0.1.1
   ```
`.github/workflows/release.yml` builds both artifacts, creates the GitHub Release, and publishes to any marketplace whose token secret is configured.
