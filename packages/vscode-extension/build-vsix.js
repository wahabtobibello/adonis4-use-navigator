const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const extRoot = __dirname;
const pkg = JSON.parse(
  fs.readFileSync(path.join(extRoot, 'package.json'), 'utf8'),
);

const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'adonis4-vsix-'));
const extStageDir = path.join(stageDir, 'extension');
const vsixName = `${pkg.name}-${pkg.version}.vsix`;
const vsixPath = path.join(extRoot, vsixName);

try {
  fs.mkdirSync(path.join(extStageDir, 'lib'), { recursive: true });

  for (const relFile of [
    'package.json',
    'README.md',
    'LICENSE',
    'extension.js',
    path.join('lib', 'ioc.js'),
  ]) {
    fs.copyFileSync(
      path.join(extRoot, relFile),
      path.join(extStageDir, relFile),
    );
  }

  const contentTypes = `<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension=".js" ContentType="application/javascript" />
  <Default Extension=".json" ContentType="application/json" />
  <Default Extension=".md" ContentType="text/markdown" />
  <Default Extension=".vsixmanifest" ContentType="text/xml" />
</Types>
`;
  fs.writeFileSync(path.join(stageDir, '[Content_Types].xml'), contentTypes);

  const vsixManifest = `<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
  <Metadata>
    <Identity Language="en-US" Id="${pkg.name}" Version="${pkg.version}" Publisher="${pkg.publisher}" />
    <DisplayName>${pkg.displayName}</DisplayName>
    <Description xml:space="preserve">${pkg.description}</Description>
    <Categories>Programming Languages,Other</Categories>
    <Tags>${(pkg.keywords || []).join(',')}</Tags>
    <License>extension/LICENSE</License>
  </Metadata>
  <Installation>
    <InstallationTarget Id="Microsoft.VisualStudio.Code" />
  </Installation>
  <Dependencies />
  <Assets>
    <Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE" Addressable="true" />
  </Assets>
</PackageManifest>
`;
  fs.writeFileSync(path.join(stageDir, 'extension.vsixmanifest'), vsixManifest);

  if (fs.existsSync(vsixPath)) {
    fs.unlinkSync(vsixPath);
  }

  execFileSync('/usr/bin/zip', ['-r', '-q', vsixPath, '.'], {
    cwd: stageDir,
  });

  console.log(`Built ${vsixPath}`);
} finally {
  fs.rmSync(stageDir, { recursive: true, force: true });
}
