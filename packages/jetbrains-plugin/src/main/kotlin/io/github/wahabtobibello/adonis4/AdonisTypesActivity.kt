package io.github.wahabtobibello.adonis4

import com.intellij.notification.NotificationGroupManager
import com.intellij.notification.NotificationType
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.startup.ProjectActivity
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.openapi.vfs.VirtualFileManager
import com.intellij.openapi.vfs.newvfs.BulkFileListener
import com.intellij.openapi.vfs.newvfs.events.VFileCreateEvent
import com.intellij.openapi.vfs.newvfs.events.VFileDeleteEvent
import com.intellij.openapi.vfs.newvfs.events.VFileEvent
import com.intellij.openapi.vfs.newvfs.events.VFileMoveEvent
import com.intellij.openapi.vfs.newvfs.events.VFilePropertyChangeEvent
import com.intellij.util.Alarm
import java.nio.file.Paths

object AdonisTypesSyncHelper {
    fun syncProject(project: Project): Int {
        val basePath = project.basePath ?: return 0
        val settings = AdonisSettingsState.getInstance(project).state
        val roots = AdonisIocResolver.findAdonisRoots(Paths.get(basePath))
        for (root in roots) {
            val result = AdonisIocResolver.syncWorkspaceFiles(
                rootDir = root.rootDir,
                autoload = root.autoload,
                addToGitExclude = settings.addToGitExclude,
            )
            val refreshTargets = mutableListOf(result.dtsPath)
            if (result.jsconfigCreated) refreshTargets.add(result.jsconfigPath)
            if (result.dtsChanged || result.jsconfigCreated) {
                LocalFileSystem.getInstance().refreshNioFiles(refreshTargets)
            }
        }
        return roots.size
    }
}

class GenerateAdonisIocTypesAction : AnAction() {
    override fun actionPerformed(e: AnActionEvent) {
        val project = e.project ?: return
        ApplicationManager.getApplication().executeOnPooledThread {
            val count = AdonisTypesSyncHelper.syncProject(project)
            NotificationGroupManager.getInstance()
                .getNotificationGroup("AdonisJS 4 Use Navigator")
                ?.createNotification(
                    "AdonisJS 4 IoC types generated for $count root(s).",
                    NotificationType.INFORMATION,
                )
                ?.notify(project)
        }
    }
}

class AdonisTypesStartupActivity : ProjectActivity {
    override suspend fun execute(project: Project) {
        if (AdonisSettingsState.getInstance(project).state.autoGenerateTypes) {
            AdonisTypesSyncHelper.syncProject(project)
        }

        val alarm = Alarm(Alarm.ThreadToUse.POOLED_THREAD, project)
        project.messageBus.connect(project).subscribe(
            VirtualFileManager.VFS_CHANGES,
            object : BulkFileListener {
                override fun after(events: MutableList<out VFileEvent>) {
                    if (!AdonisSettingsState.getInstance(project).state.autoGenerateTypes) return
                    val hasRelevantChange = events.any { ev ->
                        val isStructural = ev is VFileCreateEvent ||
                            ev is VFileDeleteEvent ||
                            ev is VFileMoveEvent ||
                            (ev is VFilePropertyChangeEvent && ev.propertyName == com.intellij.openapi.vfs.VirtualFile.PROP_NAME)
                        isStructural && ev.path.endsWith(".js")
                    }
                    if (hasRelevantChange) {
                        alarm.cancelAllRequests()
                        alarm.addRequest({ AdonisTypesSyncHelper.syncProject(project) }, 300)
                    }
                }
            },
        )
    }
}
