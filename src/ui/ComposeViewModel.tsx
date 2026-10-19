/**
 * NOTE(port): the base class lives in the Compose runtime (`@ivy/compose/viewmodel`), since the
 * `ViewModelStore` / `screenScopedViewModel` machinery needs it. This file re-exports it under its Kotlin
 * package so `import com.ivy.ui.ComposeViewModel` maps 1:1.
 *
 * A simple base ViewModel utilizing Compose' reactivity.
 *
 * abstract class ComposeViewModel<UiState, UiEvent> : ViewModel() {
 *     /**
 *      * Optimized for Compose ui state.
 *      * Use only Compose primitives and immutable structures.
 *      * @return optimized for Compose ui state.
 *      *\/
 *     @Composable abstract fun uiState(): UiState
 *
 *     /**
 *      * Sends an event of an action that happened
 *      * in the UI to be processed in the ViewModel.
 *      *\/
 *     abstract fun onEvent(event: UiEvent)
 * }
 */
export { ComposeViewModel } from '@ivy/compose/viewmodel';
