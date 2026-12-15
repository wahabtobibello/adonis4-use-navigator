import org.jetbrains.intellij.platform.gradle.TestFrameworkType
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("java")
    id("org.jetbrains.kotlin.jvm") version "2.0.21"
    id("org.jetbrains.intellij.platform") version "2.2.1"
}

group = "io.github.wahabtobibello"
version = providers.gradleProperty("pluginVersion").get()

repositories {
    mavenCentral()
    intellijPlatform {
        defaultRepositories()
    }
}

dependencies {
    testImplementation("junit:junit:4.13.2")

    intellijPlatform {
        intellijIdeaUltimate("2024.2.4")
        bundledPlugin("JavaScript")
        testFramework(TestFrameworkType.Platform)
    }
}

tasks.withType<JavaCompile>().configureEach {
    options.release.set(21)
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_21)
    }
}

intellijPlatform {
    buildSearchableOptions = false

    pluginConfiguration {
        id = "io.github.wahabtobibello.adonis4usenavigator"
        name = "AdonisJS 4 Use Navigator"
        version = providers.gradleProperty("pluginVersion")
        description = """
            Direct Cmd+Click / Go to Definition navigation and opt-in TypeScript IntelliSense
            for AdonisJS 4 global use('...') and Factory.model('...') IoC container imports.
        """.trimIndent()

        vendor {
            name = "Wahab Bello"
            url = "https://github.com/wahabtobibello/adonis4-use-navigator"
        }

        ideaVersion {
            sinceBuild = "242"
            untilBuild = provider { null }
        }
    }

    publishing {
        token = providers.environmentVariable("JETBRAINS_TOKEN")
    }
}
