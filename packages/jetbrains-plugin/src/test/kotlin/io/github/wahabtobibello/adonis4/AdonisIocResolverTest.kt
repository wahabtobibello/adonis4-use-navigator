package io.github.wahabtobibello.adonis4

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.file.Files
import java.nio.file.Path
import kotlin.io.path.createDirectories
import kotlin.io.path.readText
import kotlin.io.path.writeText

class AdonisIocResolverTest {
    private fun withFixture(block: (repoDir: Path, apiDir: Path) -> Unit) {
        val repoDir = Files.createTempDirectory("adonis4-jb-test-")
        try {
            val apiDir = repoDir.resolve("api")
            apiDir.resolve("app/Services/Kyc").createDirectories()
            apiDir.resolve("app/Helpers/Nested").createDirectories()
            apiDir.resolve("app-onit-replica/Services").createDirectories()
            apiDir.resolve("start").createDirectories()
            apiDir.resolve("test").createDirectories()
            apiDir.resolve("node_modules/@adonisjs/lucid/src/Database").createDirectories()
            apiDir.resolve("node_modules/@adonisjs/framework/src/Config").createDirectories()

            apiDir.resolve("package.json").writeText(
                """
                {
                  "name": "fixture-api",
                  "adonis-version": "4.1.0",
                  "autoload": {
                    "App": "./app",
                    "OnitReplica": "./app-onit-replica"
                  }
                }
                """.trimIndent(),
            )
            apiDir.resolve("app/Services/Kyc/KycSubmissionService.js")
                .writeText("module.exports = { decide() {} };\n")
            apiDir.resolve("app/Helpers/Nested/index.js")
                .writeText("module.exports = {};\n")
            apiDir.resolve("app-onit-replica/Services/SyncService.js")
                .writeText("module.exports = {};\n")
            apiDir.resolve("node_modules/@adonisjs/lucid/src/Database/Manager.js")
                .writeText("class DatabaseManager {}\nmodule.exports = DatabaseManager;\n")
            apiDir.resolve("node_modules/@adonisjs/lucid/src/Database/index.js")
                .writeText("class Database {}\nmodule.exports = Database;\n")
            apiDir.resolve("node_modules/@adonisjs/framework/src/Config/index.js")
                .writeText("class Config {}\nmodule.exports = Config;\n")

            block(repoDir, apiDir)
        } finally {
            repoDir.toFile().deleteRecursively()
        }
    }

    @Test
    fun `finds adonis roots and resolves namespaces, index files, and core bindings`() {
        withFixture { repoDir, apiDir ->
            val roots = AdonisIocResolver.findAdonisRoots(repoDir)
            assertEquals(1, roots.size)
            assertEquals(apiDir.toAbsolutePath().normalize(), roots[0].rootDir)

            val nearest = AdonisIocResolver.findNearestAdonisRoot(
                apiDir.resolve("app/Services/Kyc/KycSubmissionService.js"),
            )
            assertNotNull(nearest)
            assertEquals(apiDir.toAbsolutePath().normalize(), nearest!!.rootDir)

            assertEquals(
                apiDir.resolve("app/Services/Kyc/KycSubmissionService.js").toAbsolutePath().normalize(),
                AdonisIocResolver.resolveSpecifier("App/Services/Kyc/KycSubmissionService", roots[0]),
            )
            assertEquals(
                apiDir.resolve("app/Helpers/Nested/index.js").toAbsolutePath().normalize(),
                AdonisIocResolver.resolveSpecifier("App/Helpers/Nested", roots[0]),
            )
            assertEquals(
                apiDir.resolve("app-onit-replica/Services/SyncService.js").toAbsolutePath().normalize(),
                AdonisIocResolver.resolveSpecifier("OnitReplica/Services/SyncService", roots[0]),
            )
            assertEquals(
                apiDir.resolve("node_modules/@adonisjs/lucid/src/Database/Manager.js").toAbsolutePath().normalize(),
                AdonisIocResolver.resolveSpecifier("Database", roots[0]),
            )
            assertEquals(
                apiDir.resolve("node_modules/@adonisjs/framework/src/Config/index.js").toAbsolutePath().normalize(),
                AdonisIocResolver.resolveSpecifier("Config", roots[0]),
            )
            assertNull(AdonisIocResolver.resolveSpecifier("App/Does/Not/Exist", roots[0]))
        }
    }

    @Test
    fun `generates dts, non-destructive jsconfig, and updates git exclude`() {
        withFixture { repoDir, apiDir ->
            val roots = AdonisIocResolver.findAdonisRoots(repoDir)
            repoDir.resolve(".git/info").createDirectories()

            val first = AdonisIocResolver.syncWorkspaceFiles(apiDir, roots[0].autoload, addToGitExclude = true)
            assertTrue(first.dtsChanged)
            assertTrue(first.jsconfigCreated)
            assertTrue(first.gitExcludeUpdated)

            val dtsText = first.dtsPath.readText()
            assertTrue(
                dtsText.contains(
                    "declare function use(id: 'App/Services/Kyc/KycSubmissionService'): typeof import('./app/Services/Kyc/KycSubmissionService');",
                ),
            )
            assertTrue(dtsText.contains("declare function use(id: 'Database'):"))

            val excludeText = repoDir.resolve(".git/info/exclude").readText()
            assertTrue(excludeText.contains("api/jsconfig.json"))
            assertTrue(excludeText.contains("api/.adonis-ioc.d.ts"))

            first.jsconfigPath.writeText("{\"custom\":true}\n")
            val second = AdonisIocResolver.syncWorkspaceFiles(apiDir, roots[0].autoload, addToGitExclude = true)
            assertFalse(second.dtsChanged)
            assertFalse(second.jsconfigCreated)
            assertFalse(second.gitExcludeUpdated)
            assertEquals("{\"custom\":true}\n", first.jsconfigPath.readText())
        }
    }
}
