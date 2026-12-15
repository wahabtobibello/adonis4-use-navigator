package io.github.wahabtobibello.adonis4

import com.intellij.openapi.options.Configurable
import com.intellij.openapi.project.Project
import com.intellij.ui.components.JBCheckBox
import com.intellij.util.ui.FormBuilder
import javax.swing.JComponent

class AdonisSettingsConfigurable(private val project: Project) : Configurable {
    private var autoGenerateCheckBox: JBCheckBox? = null
    private var gitExcludeCheckBox: JBCheckBox? = null

    override fun getDisplayName(): String = "AdonisJS 4 Use Navigator"

    override fun createComponent(): JComponent {
        val state = AdonisSettingsState.getInstance(project).state
        val autoBox = JBCheckBox(
            "Automatically generate .adonis-ioc.d.ts and jsconfig.json",
            state.autoGenerateTypes,
        )
        val excludeBox = JBCheckBox(
            "Add generated files to local .git/info/exclude",
            state.addToGitExclude,
        )
        autoGenerateCheckBox = autoBox
        gitExcludeCheckBox = excludeBox

        return FormBuilder.createFormBuilder()
            .addComponent(autoBox)
            .addComponent(excludeBox)
            .addComponentFillVertically(javax.swing.JPanel(), 0)
            .panel
    }

    override fun isModified(): Boolean {
        val state = AdonisSettingsState.getInstance(project).state
        return autoGenerateCheckBox?.isSelected != state.autoGenerateTypes ||
            gitExcludeCheckBox?.isSelected != state.addToGitExclude
    }

    override fun apply() {
        val state = AdonisSettingsState.getInstance(project).state
        val nextAuto = autoGenerateCheckBox?.isSelected ?: false
        val nextExclude = gitExcludeCheckBox?.isSelected ?: true
        state.autoGenerateTypes = nextAuto
        state.addToGitExclude = nextExclude

        if (nextAuto) {
            AdonisTypesSyncHelper.syncProject(project)
        }
    }

    override fun reset() {
        val state = AdonisSettingsState.getInstance(project).state
        autoGenerateCheckBox?.isSelected = state.autoGenerateTypes
        gitExcludeCheckBox?.isSelected = state.addToGitExclude
    }
}
