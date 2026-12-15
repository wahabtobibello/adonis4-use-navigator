const assert = require('assert');
const fs = require('fs');
const Module = require('module');
const os = require('os');
const path = require('path');

const ioc = require('../lib/ioc');

const origLoad = Module._load;
Module._load = (req, parent, isMain) =>
  req === 'vscode' ? {} : origLoad(req, parent, isMain);
const { CALL_PATTERN } = require('../extension');

function mkFixture() {
  const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'adonis4-test-'));
  const apiDir = path.join(repoDir, 'api');
  fs.mkdirSync(path.join(apiDir, 'app', 'Services', 'Kyc'), {
    recursive: true,
  });
  fs.mkdirSync(path.join(apiDir, 'app', 'Models'), { recursive: true });
  fs.mkdirSync(path.join(apiDir, 'app', 'Helpers', 'Nested'), {
    recursive: true,
  });
  fs.mkdirSync(path.join(apiDir, 'app-onit-replica', 'Services'), {
    recursive: true,
  });
  fs.mkdirSync(path.join(apiDir, 'start'), { recursive: true });
  fs.mkdirSync(path.join(apiDir, 'test'), { recursive: true });
  fs.mkdirSync(path.join(apiDir, 'node_modules', '@adonisjs', 'lucid', 'src', 'Database'), {
    recursive: true,
  });
  fs.mkdirSync(path.join(apiDir, 'node_modules', '@adonisjs', 'framework', 'src', 'Config'), {
    recursive: true,
  });

  fs.writeFileSync(
    path.join(apiDir, 'package.json'),
    JSON.stringify({
      name: 'fixture-api',
      'adonis-version': '4.1.0',
      autoload: {
        App: './app',
        OnitReplica: './app-onit-replica',
      },
    }),
  );

  fs.writeFileSync(
    path.join(apiDir, 'app', 'Services', 'Kyc', 'KycSubmissionService.js'),
    'module.exports = { decide() {} };\n',
  );
  fs.writeFileSync(
    path.join(apiDir, 'app', 'Models', 'User.js'),
    'module.exports = class User {};\n',
  );
  fs.writeFileSync(
    path.join(apiDir, 'app', 'Helpers', 'Nested', 'index.js'),
    'module.exports = {};\n',
  );
  fs.writeFileSync(
    path.join(apiDir, 'app-onit-replica', 'Services', 'SyncService.js'),
    'module.exports = {};\n',
  );
  fs.writeFileSync(
    path.join(apiDir, 'node_modules', '@adonisjs', 'lucid', 'src', 'Database', 'Manager.js'),
    'class DatabaseManager {}\nmodule.exports = DatabaseManager;\n',
  );
  fs.writeFileSync(
    path.join(apiDir, 'node_modules', '@adonisjs', 'lucid', 'src', 'Database', 'index.js'),
    'class Database {}\nmodule.exports = Database;\n',
  );
  fs.writeFileSync(
    path.join(apiDir, 'node_modules', '@adonisjs', 'framework', 'src', 'Config', 'index.js'),
    'class Config {}\nmodule.exports = Config;\n',
  );

  return { repoDir, apiDir };
}

function runTests() {
  const { repoDir, apiDir } = mkFixture();
  try {
    // 1. findAdonisRoots & findNearestAdonisRoot
    const roots = ioc.findAdonisRoots(repoDir);
    assert.strictEqual(roots.length, 1);
    assert.strictEqual(roots[0].rootDir, apiDir);
    const nearest = ioc.findNearestAdonisRoot(
      path.join(apiDir, 'app', 'Models', 'User.js'),
    );
    assert.strictEqual(nearest.rootDir, apiDir);

    // 2. resolveIocSpecifier (autoload, index.js, and core bindings)
    assert.strictEqual(
      ioc.resolveIocSpecifier('App/Services/Kyc/KycSubmissionService', roots[0]),
      path.join(apiDir, 'app', 'Services', 'Kyc', 'KycSubmissionService.js'),
    );
    assert.strictEqual(
      ioc.resolveIocSpecifier('App/Helpers/Nested', roots[0]),
      path.join(apiDir, 'app', 'Helpers', 'Nested', 'index.js'),
    );
    assert.strictEqual(
      ioc.resolveIocSpecifier('OnitReplica/Services/SyncService', roots[0]),
      path.join(apiDir, 'app-onit-replica', 'Services', 'SyncService.js'),
    );
    assert.strictEqual(
      ioc.resolveIocSpecifier('Database', roots[0]),
      path.join(apiDir, 'node_modules', '@adonisjs', 'lucid', 'src', 'Database', 'Manager.js'),
    );
    assert.strictEqual(
      ioc.resolveIocSpecifier('Config', roots[0]),
      path.join(apiDir, 'node_modules', '@adonisjs', 'framework', 'src', 'Config', 'index.js'),
    );
    assert.strictEqual(
      ioc.resolveIocSpecifier('App/Missing/File', roots[0]),
      null,
    );

    // 3. generateDtsContent & syncWorkspaceFiles + no overwrite of existing jsconfig.json
    const dts = ioc.generateDtsContent(apiDir, roots[0].autoload);
    assert.ok(
      dts.includes(
        "declare function use(id: 'App/Services/Kyc/KycSubmissionService'): typeof import('./app/Services/Kyc/KycSubmissionService');",
      ),
    );
    assert.ok(
      dts.includes(
        "declare function use(id: 'OnitReplica/Services/SyncService'): typeof import('./app-onit-replica/Services/SyncService');",
      ),
    );
    assert.ok(dts.includes("declare function use(id: 'Database'):"));
    assert.ok(dts.includes('declare function use(id: string): any;'));

    fs.mkdirSync(path.join(repoDir, '.git', 'info'), { recursive: true });
    const firstSync = ioc.syncWorkspaceFiles(apiDir, roots[0].autoload, {
      addToGitExclude: true,
    });
    assert.strictEqual(firstSync.dtsChanged, true);
    assert.strictEqual(firstSync.jsconfigCreated, true);
    assert.strictEqual(firstSync.gitExcludeUpdated, true);

    const excludeText = fs.readFileSync(
      path.join(repoDir, '.git', 'info', 'exclude'),
      'utf8',
    );
    assert.ok(excludeText.includes('api/jsconfig.json'));
    assert.ok(excludeText.includes('api/.adonis-ioc.d.ts'));

    // Custom jsconfig.json must not be overwritten.
    fs.writeFileSync(path.join(apiDir, 'jsconfig.json'), '{"custom":true}\n');
    const secondSync = ioc.syncWorkspaceFiles(apiDir, roots[0].autoload, {
      addToGitExclude: true,
    });
    assert.strictEqual(secondSync.dtsChanged, false);
    assert.strictEqual(secondSync.jsconfigCreated, false);
    assert.strictEqual(secondSync.gitExcludeUpdated, false);
    assert.strictEqual(
      fs.readFileSync(path.join(apiDir, 'jsconfig.json'), 'utf8'),
      '{"custom":true}\n',
    );

    // 4. Linked worktree .git file with commondir
    const wtRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'adonis4-wt-'));
    try {
      const commonGit = path.join(repoDir, '.git');
      const wtGitDir = path.join(commonGit, 'worktrees', 'wt1');
      fs.mkdirSync(wtGitDir, { recursive: true });
      fs.writeFileSync(path.join(wtGitDir, 'commondir'), '../..\n');
      fs.writeFileSync(path.join(wtRoot, '.git'), `gitdir: ${wtGitDir}\n`);
      const wtSub = path.join(wtRoot, 'sub');
      fs.mkdirSync(wtSub, { recursive: true });
      const added = ioc.ensureGitExclude(wtSub, ['jsconfig.json']);
      assert.strictEqual(added, true);
      const updatedExclude = fs.readFileSync(
        path.join(commonGit, 'info', 'exclude'),
        'utf8',
      );
      assert.ok(updatedExclude.includes('sub/jsconfig.json'));
    } finally {
      fs.rmSync(wtRoot, { recursive: true, force: true });
    }

    // 5. Multiline & Factory.model regex matching
    const sample =
      "const Svc = use(\n  'App/Services/Kyc/KycSubmissionService',\n);\nconst User = Factory.model('App/Models/User');";
    const found = [];
    CALL_PATTERN.lastIndex = 0;
    let m;
    while ((m = CALL_PATTERN.exec(sample)) !== null) {
      found.push(m[2]);
    }
    assert.deepStrictEqual(found, [
      'App/Services/Kyc/KycSubmissionService',
      'App/Models/User',
    ]);

    console.log('All vscode-extension tests passed.');
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
  }
}

runTests();
