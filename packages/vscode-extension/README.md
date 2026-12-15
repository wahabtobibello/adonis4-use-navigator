# AdonisJS 4 Use Navigator

Direct `Cmd+Click` / `F12` navigation and opt-in IntelliSense for AdonisJS 4 global `use('...')` and `Factory.model('...')` imports across **VS Code** and **Antigravity IDE**.

## Features

- **Go to File (`Cmd+Click` / `F12`) immediately out of the box** — zero files written to your repo:
  - Resolves every namespace in your Adonis `package.json` `"autoload"` map (e.g. `App/...`, custom namespaces), directory `index.js` entry points, and Prettier multiline `use(\n  'App/...',\n)` calls.
  - Resolves `Factory.model('App/Models/...')`.
  - Resolves Adonis 4 core container bindings (`Database`, `Config`, `Event`, `Model`, `Route`, `Redis`, `Drive`, `Validator`, `Encryption`, `Hash`, `Env`, `Helpers`, `BaseExceptionHandler`, `Factory`, `Logger`) directly into `node_modules/@adonisjs/...`.
- **Opt-in method click-through & autocomplete:**
  - Run **`AdonisJS 4: Generate IoC Types (.adonis-ioc.d.ts)`** from the Command Palette, or set `"adonis4UseNavigator.autoGenerateTypes": true`, to generate `.adonis-ioc.d.ts` and a non-destructive `jsconfig.json`.
  - Generated files are automatically added to `.git/info/exclude` (configurable via `adonis4UseNavigator.addToGitExclude`).

## Source & JetBrains Support

Source code, release downloads, and the companion JetBrains plugin live at <https://github.com/wahabtobibello/adonis4-use-navigator>.
