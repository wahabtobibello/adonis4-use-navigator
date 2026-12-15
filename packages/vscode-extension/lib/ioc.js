const fs = require('fs');
const path = require('path');

const CORE_BINDINGS = {
  Model: {
    modulePath: '@adonisjs/lucid/src/Lucid/Model',
    entryFile: '@adonisjs/lucid/src/Lucid/Model/index.js',
    typeExpr: "typeof import('@adonisjs/lucid/src/Lucid/Model')",
  },
  BaseExceptionHandler: {
    modulePath: '@adonisjs/framework/src/Exception/BaseHandler',
    entryFile: '@adonisjs/framework/src/Exception/BaseHandler.js',
    typeExpr: "typeof import('@adonisjs/framework/src/Exception/BaseHandler')",
  },
  Route: {
    modulePath: '@adonisjs/framework/src/Route/Manager',
    entryFile: '@adonisjs/framework/src/Route/Manager.js',
    typeExpr: "typeof import('@adonisjs/framework/src/Route/Manager')",
  },
  Factory: {
    modulePath: '@adonisjs/lucid/src/Factory',
    entryFile: '@adonisjs/lucid/src/Factory/index.js',
    typeExpr: "typeof import('@adonisjs/lucid/src/Factory')",
  },
  Drive: {
    modulePath: '@adonisjs/drive/src/DriveManager',
    entryFile: '@adonisjs/drive/src/DriveManager/index.js',
    typeExpr: "typeof import('@adonisjs/drive/src/DriveManager')",
  },
  Validator: {
    modulePath: '@adonisjs/validator/src/Validator',
    entryFile: '@adonisjs/validator/src/Validator/index.js',
    typeExpr: "typeof import('@adonisjs/validator/src/Validator')",
  },
  Config: {
    modulePath: '@adonisjs/framework/src/Config',
    entryFile: '@adonisjs/framework/src/Config/index.js',
    typeExpr: "InstanceType<typeof import('@adonisjs/framework/src/Config')>",
  },
  Env: {
    modulePath: '@adonisjs/framework/src/Env',
    entryFile: '@adonisjs/framework/src/Env/index.js',
    typeExpr: "InstanceType<typeof import('@adonisjs/framework/src/Env')>",
  },
  Event: {
    modulePath: '@adonisjs/framework/src/Event',
    entryFile: '@adonisjs/framework/src/Event/index.js',
    typeExpr: "InstanceType<typeof import('@adonisjs/framework/src/Event')>",
  },
  Encryption: {
    modulePath: '@adonisjs/framework/src/Encryption',
    entryFile: '@adonisjs/framework/src/Encryption/index.js',
    typeExpr:
      "InstanceType<typeof import('@adonisjs/framework/src/Encryption')>",
  },
  Hash: {
    modulePath: '@adonisjs/framework/src/Hash/Facade',
    entryFile: '@adonisjs/framework/src/Hash/Facade.js',
    typeExpr:
      "InstanceType<typeof import('@adonisjs/framework/src/Hash/Facade')>",
  },
  Logger: {
    modulePath: '@adonisjs/framework/src/Logger/Facade',
    entryFile: '@adonisjs/framework/src/Logger/Facade.js',
    typeExpr:
      "InstanceType<typeof import('@adonisjs/framework/src/Logger/Facade')>",
  },
  Helpers: {
    modulePath: '@adonisjs/ignitor/src/Helpers',
    entryFile: '@adonisjs/ignitor/src/Helpers/index.js',
    typeExpr:
      "InstanceType<typeof import('@adonisjs/ignitor/src/Helpers')>",
  },
  Database: {
    modulePath: '@adonisjs/lucid/src/Database/Manager',
    entryFile: '@adonisjs/lucid/src/Database/Manager.js',
    extraCheck: '@adonisjs/lucid/src/Database/index.js',
    typeExpr:
      "InstanceType<typeof import('@adonisjs/lucid/src/Database/Manager')> & InstanceType<typeof import('@adonisjs/lucid/src/Database')>",
  },
  Redis: {
    modulePath: '@adonisjs/redis/src/Redis',
    entryFile: '@adonisjs/redis/src/Redis/index.js',
    typeExpr: "InstanceType<typeof import('@adonisjs/redis/src/Redis')>",
  },
  'Test/Suite': {
    modulePath: '@adonisjs/vow/src/Suite',
    entryFile: '@adonisjs/vow/src/Suite/index.js',
    typeExpr: 'any',
  },
};

function readAdonisPackage(pkgPath) {
  try {
    if (!fs.existsSync(pkgPath)) {
      return null;
    }
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (
      !pkg ||
      typeof pkg.autoload !== 'object' ||
      pkg.autoload === null ||
      Array.isArray(pkg.autoload)
    ) {
      return null;
    }
    const deps = {
      ...(pkg.dependencies || {}),
      ...(pkg.devDependencies || {}),
    };
    const isAdonis = Boolean(
      pkg['adonis-version'] || deps['@adonisjs/framework'],
    );
    if (!isAdonis) {
      return null;
    }
    return {
      rootDir: path.dirname(pkgPath),
      autoload: pkg.autoload,
    };
  } catch (error) {
    return null;
  }
}

function findAdonisRoots(workspaceRoot) {
  const roots = [];
  const seen = new Set();

  const direct = readAdonisPackage(path.join(workspaceRoot, 'package.json'));
  if (direct && !seen.has(direct.rootDir)) {
    seen.add(direct.rootDir);
    roots.push(direct);
  }

  try {
    const entries = fs.readdirSync(workspaceRoot, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) {
        continue;
      }
      const childRoot = readAdonisPackage(
        path.join(workspaceRoot, entry.name, 'package.json'),
      );
      if (childRoot && !seen.has(childRoot.rootDir)) {
        seen.add(childRoot.rootDir);
        roots.push(childRoot);
      }
    }
  } catch (error) {
    // Ignore unreadable workspace folders.
  }

  return roots;
}

function findNearestAdonisRoot(filePath) {
  let currentDir = path.dirname(filePath);
  while (currentDir) {
    const candidate = readAdonisPackage(path.join(currentDir, 'package.json'));
    if (candidate) {
      return candidate;
    }
    const parent = path.dirname(currentDir);
    if (parent === currentDir) {
      break;
    }
    currentDir = parent;
  }
  return null;
}

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function resolveIocSpecifier(specifier, adonisRoot) {
  if (!specifier || !adonisRoot) {
    return null;
  }

  const { rootDir, autoload } = adonisRoot;

  for (const [namespace, relDir] of Object.entries(autoload)) {
    if (specifier === namespace || specifier.startsWith(`${namespace}/`)) {
      const subPath =
        specifier === namespace ? '' : specifier.slice(namespace.length + 1);
      const basePath = path.resolve(rootDir, relDir, subPath);
      const candidates = subPath.endsWith('.js')
        ? [basePath]
        : [`${basePath}.js`, path.join(basePath, 'index.js')];

      for (const candidate of candidates) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return candidate;
        }
      }
    }
  }

  const core = CORE_BINDINGS[specifier];
  if (core) {
    const target = path.join(rootDir, 'node_modules', core.entryFile);
    if (fs.existsSync(target) && fs.statSync(target).isFile()) {
      return target;
    }
  }

  return null;
}

function walkJsFiles(dir, baseDir, results = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    return results;
  }

  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkJsFiles(fullPath, baseDir, results);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      results.push(path.relative(baseDir, fullPath));
    }
  }
  return results;
}

function collectAutoloadModules(rootDir, autoload) {
  const modules = new Map();

  for (const [namespace, relDir] of Object.entries(autoload)) {
    const absDir = path.resolve(rootDir, relDir);
    if (!fs.existsSync(absDir)) {
      continue;
    }
    const relDirFromRoot = toPosix(path.relative(rootDir, absDir));
    const files = walkJsFiles(absDir, absDir);

    for (const relFile of files) {
      const relPosix = toPosix(relFile);
      const noExt = relPosix.slice(0, -3);
      const id = `${namespace}/${noExt}`;
      const importBase = relDirFromRoot.startsWith('.')
        ? relDirFromRoot
        : `./${relDirFromRoot}`;
      const relImport = `${importBase}/${noExt}`;

      if (!modules.has(id)) {
        modules.set(id, { id, relImport });
      }

      if (noExt.endsWith('/index')) {
        const folderId = `${namespace}/${noExt.slice(0, -'/index'.length)}`;
        if (!modules.has(folderId)) {
          modules.set(folderId, { id: folderId, relImport });
        }
      }
    }
  }

  return [...modules.values()].sort((a, b) => a.id.localeCompare(b.id));
}

function generateDtsContent(rootDir, autoload) {
  const lines = [
    '// Auto-generated by adonis4-use-navigator. Do not commit.',
    '',
  ];

  const modules = collectAutoloadModules(rootDir, autoload);
  for (const mod of modules) {
    lines.push(
      `declare function use(id: '${mod.id}'): typeof import('${mod.relImport}');`,
    );
  }

  lines.push('');

  for (const [id, core] of Object.entries(CORE_BINDINGS)) {
    const entryExists = fs.existsSync(
      path.join(rootDir, 'node_modules', core.entryFile),
    );
    const extraExists =
      !core.extraCheck ||
      fs.existsSync(path.join(rootDir, 'node_modules', core.extraCheck));
    if (entryExists && extraExists) {
      lines.push(`declare function use(id: '${id}'): ${core.typeExpr};`);
    }
  }

  lines.push('declare function use(id: string): any;');
  lines.push('');

  return lines.join('\n');
}

function buildDefaultJsconfig(rootDir, autoload) {
  const includeSet = new Set();
  for (const relDir of Object.values(autoload)) {
    const clean = toPosix(
      path.relative(rootDir, path.resolve(rootDir, relDir)),
    );
    if (clean && !clean.startsWith('..')) {
      includeSet.add(`${clean}/**/*`);
    }
  }
  if (fs.existsSync(path.join(rootDir, 'start'))) {
    includeSet.add('start/**/*');
  }
  if (fs.existsSync(path.join(rootDir, 'test'))) {
    includeSet.add('test/**/*');
  }
  includeSet.add('.adonis-ioc.d.ts');

  return `${JSON.stringify(
    {
      compilerOptions: {
        module: 'commonjs',
        target: 'es2020',
        checkJs: false,
      },
      include: [...includeSet],
      exclude: ['node_modules'],
    },
    null,
    2,
  )}\n`;
}

function findGitRepoInfo(startDir) {
  let current = startDir;
  while (current) {
    const dotGit = path.join(current, '.git');
    if (fs.existsSync(dotGit)) {
      const stat = fs.statSync(dotGit);
      if (stat.isDirectory()) {
        return { workTreeRoot: current, commonGitDir: dotGit };
      }
      if (stat.isFile()) {
        const content = fs.readFileSync(dotGit, 'utf8');
        const match = content.match(/^gitdir:\s*(.+)$/m);
        if (match) {
          const gitDir = path.resolve(current, match[1].trim());
          const commonDirFile = path.join(gitDir, 'commondir');
          let commonGitDir = gitDir;
          if (fs.existsSync(commonDirFile)) {
            const relCommon = fs.readFileSync(commonDirFile, 'utf8').trim();
            commonGitDir = path.resolve(gitDir, relCommon);
          }
          return { workTreeRoot: current, commonGitDir };
        }
      }
    }
    const parent = path.dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }
  return null;
}

function ensureGitExclude(
  rootDir,
  fileNames = ['jsconfig.json', '.adonis-ioc.d.ts'],
) {
  const gitInfo = findGitRepoInfo(rootDir);
  if (!gitInfo) {
    return false;
  }

  const excludePath = path.join(gitInfo.commonGitDir, 'info', 'exclude');
  fs.mkdirSync(path.dirname(excludePath), { recursive: true });

  const existingContent = fs.existsSync(excludePath)
    ? fs.readFileSync(excludePath, 'utf8')
    : '';
  const existingLines = new Set(
    existingContent.split(/\r?\n/).map((line) => line.trim()),
  );

  const relRoot = toPosix(path.relative(gitInfo.workTreeRoot, rootDir));
  const prefix = relRoot ? `${relRoot}/` : '';
  const missingEntries = fileNames
    .map((name) => `${prefix}${name}`)
    .filter((entry) => !existingLines.has(entry));

  if (missingEntries.length === 0) {
    return false;
  }

  const blocks = [];
  if (!existingLines.has('# adonis4-use-navigator (local IDE types)')) {
    blocks.push('# adonis4-use-navigator (local IDE types)');
  }
  blocks.push(...missingEntries);

  const needsLeadingNewline =
    existingContent.length > 0 && !existingContent.endsWith('\n');
  const suffix = `${needsLeadingNewline ? '\n' : ''}${blocks.join('\n')}\n`;
  fs.appendFileSync(excludePath, suffix, 'utf8');
  return true;
}

function syncWorkspaceFiles(
  rootDir,
  autoload,
  { addToGitExclude = true } = {},
) {
  const dtsPath = path.join(rootDir, '.adonis-ioc.d.ts');
  const nextDts = generateDtsContent(rootDir, autoload);
  let dtsChanged = false;

  const existingDts = fs.existsSync(dtsPath)
    ? fs.readFileSync(dtsPath, 'utf8')
    : null;
  if (existingDts !== nextDts) {
    fs.writeFileSync(dtsPath, nextDts, 'utf8');
    dtsChanged = true;
  }

  const jsconfigPath = path.join(rootDir, 'jsconfig.json');
  const tsconfigPath = path.join(rootDir, 'tsconfig.json');
  let jsconfigCreated = false;
  if (!fs.existsSync(jsconfigPath) && !fs.existsSync(tsconfigPath)) {
    fs.writeFileSync(
      jsconfigPath,
      buildDefaultJsconfig(rootDir, autoload),
      'utf8',
    );
    jsconfigCreated = true;
  }

  let gitExcludeUpdated = false;
  if (addToGitExclude) {
    gitExcludeUpdated = ensureGitExclude(rootDir);
  }

  return {
    dtsPath,
    dtsChanged,
    jsconfigPath,
    jsconfigCreated,
    gitExcludeUpdated,
  };
}

module.exports = {
  CORE_BINDINGS,
  findAdonisRoots,
  findNearestAdonisRoot,
  resolveIocSpecifier,
  collectAutoloadModules,
  generateDtsContent,
  buildDefaultJsconfig,
  findGitRepoInfo,
  ensureGitExclude,
  syncWorkspaceFiles,
};
