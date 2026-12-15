package io.github.wahabtobibello.adonis4

import com.intellij.openapi.components.PersistentStateComponent
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.State
import com.intellij.openapi.components.Storage
import com.intellij.openapi.project.Project

@Service(Service.Level.PROJECT)
@State(
    name = "Adonis4UseNavigatorSettings",
    storages = [Storage("adonis4UseNavigator.xml")],
)
class AdonisSettingsState : PersistentStateComponent<AdonisSettingsState.State> {
    data class State(
        var autoGenerateTypes: Boolean = false,
        var addToGitExclude: Boolean = true,
    )

    private var currentState = State()

    override fun getState(): State = currentState

    override fun loadState(state: State) {
        currentState = state
    }

    companion object {
        fun getInstance(project: Project): AdonisSettingsState =
            project.getService(AdonisSettingsState::class.java)
    }
}
