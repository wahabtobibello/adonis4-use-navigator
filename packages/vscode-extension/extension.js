const path = require('path');
const vscode = require('vscode');
const {
  findAdonisRoots,
  findNearestAdonisRoot,
  resolveIocSpecifier,
  syncWorkspaceFiles,
} = require('./lib/ioc');

const CALL_PATTERN =
  /\b(?:use|Factory\.model)\(\s*(['"])([^'"\n]+)\1\s*,?\s*\)/g;

function collectMatches(document) {
  const text = document.getText();
  const matches = [];
  CALL_PATTERN.lastIndex = 0;

  let match;
  while ((match = CALL_PATTERN.exec(text)) !== null) {
    const full = match[0];
    const quote = match[1];
    const specifier = match[2];
    const openQuoteOffset = full.indexOf(`${quote}${specifier}${quote}`);
    if (openQuoteOffset === -1) {
      continue;
    }

    const startOffset = match.index + openQuoteOffset + 1;
    const endOffset = startOffset + specifier.length;
    matches.push({
      specifier,
      range: new vscode.Range(
        document.positionAt(startOffset),
        document.positionAt(endOffset),
      ),
    });
  }

  return matches;
}

function getAllWorkspaceRoots() {
  const folders = vscode.workspace.workspaceFolders || [];
  const roots = [];
  const seen = new Set();

  for (const folder of folders) {
    if (folder.uri.scheme !== 'file') {
      continue;
    }
    for (const root of findAdonisRoots(folder.uri.fsPath)) {
      if (!seen.has(root.rootDir)) {
        seen.add(root.rootDir);
        roots.push(root);
      }
    }
  }

  return roots;
}

function getConfig() {
  const cfg = vscode.workspace.getConfiguration('adonis4UseNavigator');
  return {
    autoGenerateTypes: cfg.get('autoGenerateTypes', false),
    addToGitExclude: cfg.get('addToGitExclude', true),
  };
}

function activate(context) {
  const rootCache = new Map();
  let watchers = [];
  const timers = new Map();

  const resolveRootForDocument = (document) => {
    const filePath = document.uri.fsPath;
    for (const root of rootCache.values()) {
      const rel = path.relative(root.rootDir, filePath);
      if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
        return root;
      }
    }
    const nearest = findNearestAdonisRoot(filePath);
    if (nearest) {
      rootCache.set(nearest.rootDir, nearest);
    }
    return nearest;
  };

  const disposeWatchers = () => {
    for (const timer of timers.values()) {
      clearTimeout(timer);
    }
    timers.clear();
    for (const watcher of watchers) {
      watcher.dispose();
    }
    watchers = [];
  };

  const syncAllRoots = () => {
    const { addToGitExclude } = getConfig();
    const roots = getAllWorkspaceRoots();
    for (const root of roots) {
      rootCache.set(root.rootDir, root);
      syncWorkspaceFiles(root.rootDir, root.autoload, { addToGitExclude });
    }
    return roots;
  };

  const scheduleSync = (root) => {
    const existing = timers.get(root.rootDir);
    if (existing) {
      clearTimeout(existing);
    }
    const timer = setTimeout(() => {
      timers.delete(root.rootDir);
      const { addToGitExclude } = getConfig();
      syncWorkspaceFiles(root.rootDir, root.autoload, { addToGitExclude });
    }, 300);
    timers.set(root.rootDir, timer);
  };

  const startWatchers = (roots) => {
    disposeWatchers();
    for (const root of roots) {
      for (const relDir of Object.values(root.autoload)) {
        const absDir = path.resolve(root.rootDir, relDir);
        const watcher = vscode.workspace.createFileSystemWatcher(
          new vscode.RelativePattern(vscode.Uri.file(absDir), '**/*.js'),
        );
        watcher.onDidCreate(() => scheduleSync(root));
        watcher.onDidDelete(() => scheduleSync(root));
        watchers.push(watcher);
      }
    }
  };

  const applyAutoSyncSetting = () => {
    const { autoGenerateTypes } = getConfig();
    if (autoGenerateTypes) {
      const roots = syncAllRoots();
      startWatchers(roots);
    } else {
      disposeWatchers();
    }
  };

  const selector = { language: 'javascript', scheme: 'file' };

  const linkProvider = vscode.languages.registerDocumentLinkProvider(selector, {
    provideDocumentLinks(document) {
      const adonisRoot = resolveRootForDocument(document);
      if (!adonisRoot) {
        return [];
      }

      const links = [];
      for (const { specifier, range } of collectMatches(document)) {
        const target = resolveIocSpecifier(specifier, adonisRoot);
        if (target) {
          const link = new vscode.DocumentLink(range, vscode.Uri.file(target));
          link.tooltip = `Open ${path.relative(adonisRoot.rootDir, target)}`;
          links.push(link);
        }
      }
      return links;
    },
  });

  const defProvider = vscode.languages.registerDefinitionProvider(selector, {
    provideDefinition(document, position) {
      const adonisRoot = resolveRootForDocument(document);
      if (!adonisRoot) {
        return null;
      }

      for (const { specifier, range } of collectMatches(document)) {
        if (range.contains(position)) {
          const target = resolveIocSpecifier(specifier, adonisRoot);
          if (target) {
            return new vscode.Location(
              vscode.Uri.file(target),
              new vscode.Position(0, 0),
            );
          }
        }
      }
      return null;
    },
  });

  applyAutoSyncSetting();

  const configListener = vscode.workspace.onDidChangeConfiguration((event) => {
    if (event.affectsConfiguration('adonis4UseNavigator')) {
      applyAutoSyncSetting();
    }
  });

  const generateCommand = vscode.commands.registerCommand(
    'adonis4UseNavigator.generateTypes',
    () => {
      const synced = syncAllRoots();
      vscode.window.showInformationMessage(
        `AdonisJS 4 IoC types generated for ${synced.length} root(s).`,
      );
    },
  );

  context.subscriptions.push(
    linkProvider,
    defProvider,
    configListener,
    generateCommand,
    { dispose: disposeWatchers },
  );
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
  CALL_PATTERN,
  collectMatches,
};
