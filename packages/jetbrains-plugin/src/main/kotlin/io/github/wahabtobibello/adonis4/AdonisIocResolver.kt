package io.github.wahabtobibello.adonis4

import com.google.gson.JsonObject
import com.google.gson.JsonParser
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.Paths
import kotlin.io.path.exists
import kotlin.io.path.isDirectory
import kotlin.io.path.isRegularFile
import kotlin.io.path.readText
import kotlin.io.path.writeText

data class AdonisRoot(
    val rootDir: Path,
    val autoload: Map<String, String>,
)

data class CoreBinding(
    val id: String,
    val entryFile: String,
    val extraCheck: String? = null,
    val typeExpr: String,
)

data class IocModule(
    val id: String,
    val relImport: String,
)

data class SyncResult(
    val dtsPath: Path,
    val dtsChanged: Boolean,
    val jsconfigPath: Path,
    val jsconfigCreated: Boolean,
    val gitExcludeUpdated: Boolean,
)

data class GitRepoInfo(
    val workTreeRoot: Path,
    val commonGitDir: Path,
)

object AdonisIocResolver {
    val CORE_BINDINGS: List<CoreBinding> = listOf(
        CoreBinding(
            id = "Model",
            entryFile = "@adonisjs/lucid/src/Lucid/Model/index.js",
            typeExpr = "typeof import('@adonisjs/lucid/src/Lucid/Model')",
        ),
        CoreBinding(
            id = "BaseExceptionHandler",
            entryFile = "@adonisjs/framework/src/Exception/BaseHandler.js",
            typeExpr = "typeof import('@adonisjs/framework/src/Exception/BaseHandler')",
        ),
        CoreBinding(
            id = "Route",
            entryFile = "@adonisjs/framework/src/Route/Manager.js",
            typeExpr = "typeof import('@adonisjs/framework/src/Route/Manager')",
        ),
        CoreBinding(
            id = "Factory",
            entryFile = "@adonisjs/lucid/src/Factory/index.js",
            typeExpr = "typeof import('@adonisjs/lucid/src/Factory')",
        ),
        CoreBinding(
            id = "Drive",
            entryFile = "@adonisjs/drive/src/DriveManager/index.js",
            typeExpr = "typeof import('@adonisjs/drive/src/DriveManager')",
        ),
        CoreBinding(
            id = "Validator",
            entryFile = "@adonisjs/validator/src/Validator/index.js",
            typeExpr = "typeof import('@adonisjs/validator/src/Validator')",
        ),
        CoreBinding(
            id = "Config",
            entryFile = "@adonisjs/framework/src/Config/index.js",
            typeExpr = "InstanceType<typeof import('@adonisjs/framework/src/Config')>",
        ),
        CoreBinding(
            id = "Env",
            entryFile = "@adonisjs/framework/src/Env/index.js",
            typeExpr = "InstanceType<typeof import('@adonisjs/framework/src/Env')>",
        ),
        CoreBinding(
            id = "Event",
            entryFile = "@adonisjs/framework/src/Event/index.js",
            typeExpr = "InstanceType<typeof import('@adonisjs/framework/src/Event')>",
        ),
        CoreBinding(
            id = "Encryption",
            entryFile = "@adonisjs/framework/src/Encryption/index.js",
            typeExpr = "InstanceType<typeof import('@adonisjs/framework/src/Encryption')>",
        ),
        CoreBinding(
            id = "Hash",
            entryFile = "@adonisjs/framework/src/Hash/Facade.js",
            typeExpr = "InstanceType<typeof import('@adonisjs/framework/src/Hash/Facade')>",
        ),
        CoreBinding(
            id = "Logger",
            entryFile = "@adonisjs/framework/src/Logger/Facade.js",
            typeExpr = "InstanceType<typeof import('@adonisjs/framework/src/Logger/Facade')>",
        ),
        CoreBinding(
            id = "Helpers",
            entryFile = "@adonisjs/ignitor/src/Helpers/index.js",
            typeExpr = "InstanceType<typeof import('@adonisjs/ignitor/src/Helpers')>",
        ),
        CoreBinding(
            id = "Database",
            entryFile = "@adonisjs/lucid/src/Database/Manager.js",
            extraCheck = "@adonisjs/lucid/src/Database/index.js",
            typeExpr = "InstanceType<typeof import('@adonisjs/lucid/src/Database/Manager')> & InstanceType<typeof import('@adonisjs/lucid/src/Database')>",
        ),
        CoreBinding(
            id = "Redis",
            entryFile = "@adonisjs/redis/src/Redis/index.js",
            typeExpr = "InstanceType<typeof import('@adonisjs/redis/src/Redis')>",
        ),
        CoreBinding(
            id = "Test/Suite",
            entryFile = "@adonisjs/vow/src/Suite/index.js",
            typeExpr = "any",
        ),
    )

    private val CORE_BY_ID: Map<String, CoreBinding> = CORE_BINDINGS.associateBy { it.id }

    fun readAdonisPackage(pkgPath: Path): AdonisRoot? {
        return try {
            if (!pkgPath.isRegularFile()) return null
            val root = JsonParser.parseString(pkgPath.readText()).asJsonObject
            val autoloadEl = root.get("autoload") ?: return null
            if (!autoloadEl.isJsonObject) return null

            val deps = root.getAsJsonObject("dependencies")
            val devDeps = root.getAsJsonObject("devDependencies")
            val hasAdonis = root.has("adonis-version") ||
                (deps?.has("@adonisjs/framework") == true) ||
                (devDeps?.has("@adonisjs/framework") == true)
            if (!hasAdonis) return null

            val autoload = linkedMapOf<String, String>()
            for ((ns, value) in autoloadEl.asJsonObject.entrySet()) {
                if (value.isJsonPrimitive && value.asJsonPrimitive.isString) {
                    autoload[ns] = value.asString
                }
            }
            if (autoload.isEmpty()) return null
            AdonisRoot(rootDir = pkgPath.parent.toAbsolutePath().normalize(), autoload = autoload)
        } catch (_: Exception) {
            null
        }
    }

    fun findAdonisRoots(workspaceRoot: Path): List<AdonisRoot> {
        val roots = mutableListOf<AdonisRoot>()
        val seen = mutableSetOf<Path>()

        readAdonisPackage(workspaceRoot.resolve("package.json"))?.let {
            if (seen.add(it.rootDir)) roots.add(it)
        }

        try {
            Files.list(workspaceRoot).use { stream ->
                stream.filter { it.isDirectory() }
                    .forEach { child ->
                        val name = child.fileName.toString()
                        if (name == "node_modules" || name.startsWith(".")) return@forEach
                        readAdonisPackage(child.resolve("package.json"))?.let {
                            if (seen.add(it.rootDir)) roots.add(it)
                        }
                    }
            }
        } catch (_: Exception) {
            // Ignore unreadable directories.
        }

        return roots
    }

    fun findNearestAdonisRoot(filePath: Path): AdonisRoot? {
        var current: Path? = filePath.toAbsolutePath().normalize().parent
        while (current != null) {
            readAdonisPackage(current.resolve("package.json"))?.let { return it }
            current = current.parent
        }
        return null
    }

    fun resolveSpecifier(specifier: String, adonisRoot: AdonisRoot): Path? {
        if (specifier.isBlank()) return null
        val rootDir = adonisRoot.rootDir

        for ((namespace, relDir) in adonisRoot.autoload) {
            if (specifier == namespace || specifier.startsWith("$namespace/")) {
                val subPath = if (specifier == namespace) "" else specifier.substring(namespace.length + 1)
                val basePath = rootDir.resolve(relDir).resolve(subPath).normalize()
                val candidates = if (subPath.endsWith(".js")) {
                    listOf(basePath)
                } else {
                    listOf(
                        Paths.get("$basePath.js"),
                        basePath.resolve("index.js"),
                    )
                }
                for (candidate in candidates) {
                    if (candidate.isRegularFile()) return candidate
                }
            }
        }

        CORE_BY_ID[specifier]?.let { core ->
            val target = rootDir.resolve("node_modules").resolve(core.entryFile).normalize()
            if (target.isRegularFile()) return target
        }

        return null
    }

    fun collectAutoloadModules(rootDir: Path, autoload: Map<String, String>): List<IocModule> {
        val modules = linkedMapOf<String, IocModule>()

        for ((namespace, relDir) in autoload) {
            val absDir = rootDir.resolve(relDir).normalize()
            if (!absDir.isDirectory()) continue

            val relDirPosix = toPosix(rootDir.relativize(absDir))
            val importBase = if (relDirPosix.startsWith(".")) relDirPosix else "./$relDirPosix"

            Files.walk(absDir).use { stream ->
                stream
                    .filter { path ->
                        if (!path.isRegularFile() || !path.fileName.toString().endsWith(".js")) return@filter false
                        val rel = absDir.relativize(path)
                        for (i in 0 until rel.nameCount) {
                            val seg = rel.getName(i).toString()
                            if (seg == "node_modules" || seg.startsWith(".")) return@filter false
                        }
                        true
                    }
                    .forEach { file ->
                        val relPosix = toPosix(absDir.relativize(file))
                        val noExt = relPosix.removeSuffix(".js")
                        val id = "$namespace/$noExt"
                        val relImport = "$importBase/$noExt"
                        modules.putIfAbsent(id, IocModule(id, relImport))

                        if (noExt.endsWith("/index")) {
                            val folderId = "$namespace/${noExt.removeSuffix("/index")}"
                            modules.putIfAbsent(folderId, IocModule(folderId, relImport))
                        }
                    }
            }
        }

        return modules.values.sortedBy { it.id }
    }

    fun generateDtsContent(rootDir: Path, autoload: Map<String, String>): String {
        val lines = mutableListOf(
            "// Auto-generated by adonis4-use-navigator. Do not commit.",
            "",
        )

        for (mod in collectAutoloadModules(rootDir, autoload)) {
            lines.add("declare function use(id: '${mod.id}'): typeof import('${mod.relImport}');")
        }

        lines.add("")

        val nodeModules = rootDir.resolve("node_modules")
        for (core in CORE_BINDINGS) {
            val entryExists = nodeModules.resolve(core.entryFile).isRegularFile()
            val extraExists = core.extraCheck == null || nodeModules.resolve(core.extraCheck).isRegularFile()
            if (entryExists && extraExists) {
                lines.add("declare function use(id: '${core.id}'): ${core.typeExpr};")
            }
        }

        lines.add("declare function use(id: string): any;")
        lines.add("")

        return lines.joinToString("\n")
    }

    fun buildDefaultJsconfig(rootDir: Path, autoload: Map<String, String>): String {
        val include = linkedSetOf<String>()
        for (relDir in autoload.values) {
            val absDir = rootDir.resolve(relDir).normalize()
            val clean = toPosix(rootDir.relativize(absDir))
            if (clean.isNotEmpty() && !clean.startsWith("..")) {
                include.add("$clean/**/*")
            }
        }
        if (rootDir.resolve("start").isDirectory()) include.add("start/**/*")
        if (rootDir.resolve("test").isDirectory()) include.add("test/**/*")
        include.add(".adonis-ioc.d.ts")

        val includeJson = include.joinToString(",\n    ") { "\"$it\"" }
        return """
            |{
            |  "compilerOptions": {
            |    "module": "commonjs",
            |    "target": "es2020",
            |    "checkJs": false
            |  },
            |  "include": [
            |    $includeJson
            |  ],
            |  "exclude": [
            |    "node_modules"
            |  ]
            |}
            |""".trimMargin()
    }

    fun findGitRepoInfo(startDir: Path): GitRepoInfo? {
        var current: Path? = startDir.toAbsolutePath().normalize()
        while (current != null) {
            val dotGit = current.resolve(".git")
            if (dotGit.exists()) {
                if (dotGit.isDirectory()) {
                    return GitRepoInfo(workTreeRoot = current, commonGitDir = dotGit)
                }
                if (dotGit.isRegularFile()) {
                    val match = Regex("""^gitdir:\s*(.+)$""", RegexOption.MULTILINE).find(dotGit.readText())
                    if (match != null) {
                        val gitDir = current.resolve(match.groupValues[1].trim()).normalize()
                        val commonDirFile = gitDir.resolve("commondir")
                        val commonGitDir = if (commonDirFile.isRegularFile()) {
                            gitDir.resolve(commonDirFile.readText().trim()).normalize()
                        } else {
                            gitDir
                        }
                        return GitRepoInfo(workTreeRoot = current, commonGitDir = commonGitDir)
                    }
                }
            }
            current = current.parent
        }
        return null
    }

    fun ensureGitExclude(
        rootDir: Path,
        fileNames: List<String> = listOf("jsconfig.json", ".adonis-ioc.d.ts"),
    ): Boolean {
        val gitInfo = findGitRepoInfo(rootDir) ?: return false
        val excludePath = gitInfo.commonGitDir.resolve("info").resolve("exclude")
        Files.createDirectories(excludePath.parent)

        val existingContent = if (excludePath.isRegularFile()) excludePath.readText() else ""
        val existingLines = existingContent.lineSequence().map { it.trim() }.toSet()

        val normalizedRoot = rootDir.toAbsolutePath().normalize()
        val relRoot = toPosix(gitInfo.workTreeRoot.relativize(normalizedRoot))
        val prefix = if (relRoot.isEmpty()) "" else "$relRoot/"
        val missing = fileNames.map { "$prefix$it" }.filter { it !in existingLines }
        if (missing.isEmpty()) return false

        val header = "# adonis4-use-navigator (local IDE types)"
        val toAppend = mutableListOf<String>()
        if (header !in existingLines) toAppend.add(header)
        toAppend.addAll(missing)

        val leadingNewline = if (existingContent.isNotEmpty() && !existingContent.endsWith("\n")) "\n" else ""
        val nextContent = existingContent + leadingNewline + toAppend.joinToString("\n") + "\n"
        excludePath.writeText(nextContent)
        return true
    }

    fun syncWorkspaceFiles(
        rootDir: Path,
        autoload: Map<String, String>,
        addToGitExclude: Boolean = true,
    ): SyncResult {
        val dtsPath = rootDir.resolve(".adonis-ioc.d.ts")
        val nextDts = generateDtsContent(rootDir, autoload)
        val existingDts = if (dtsPath.isRegularFile()) dtsPath.readText() else null
        val dtsChanged = existingDts != nextDts
        if (dtsChanged) {
            dtsPath.writeText(nextDts)
        }

        val jsconfigPath = rootDir.resolve("jsconfig.json")
        val tsconfigPath = rootDir.resolve("tsconfig.json")
        val jsconfigCreated = !jsconfigPath.exists() && !tsconfigPath.exists()
        if (jsconfigCreated) {
            jsconfigPath.writeText(buildDefaultJsconfig(rootDir, autoload))
        }

        val gitExcludeUpdated = if (addToGitExclude) ensureGitExclude(rootDir) else false

        return SyncResult(
            dtsPath = dtsPath,
            dtsChanged = dtsChanged,
            jsconfigPath = jsconfigPath,
            jsconfigCreated = jsconfigCreated,
            gitExcludeUpdated = gitExcludeUpdated,
        )
    }

    private fun toPosix(path: Path): String = path.toString().replace('\\', '/')
}
