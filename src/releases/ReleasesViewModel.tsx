import * as Effect from 'effect/Effect';
import { LaunchedEffect, mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { toImmutableList } from '@ivy/kotlin/collections';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { ReleaseInfo } from './ReleaseInfo';
import { ReleasesContentParser } from './ReleasesContentParser';
import { ReleasesDataSource } from './ReleasesDataSource';
import type { ReleasesEvent } from './ReleasesEvent';
import { ReleasesState } from './ReleasesState';

// @Stable
// @HiltViewModel
export class ReleasesViewModel extends ComposeViewModel<ReleasesState, ReleasesEvent> {
  static readonly make = viewModelFactory(
    () => [ReleasesDataSource, ReleasesContentParser] as const,
    (releasesDataSource, releasesContentParser) => new ReleasesViewModel(releasesDataSource, releasesContentParser),
  );
  static readonly deps = viewModelDeps(() => [ReleasesDataSource, ReleasesContentParser]);

  constructor(
    private readonly releasesDataSource: ReleasesDataSource,
    private readonly releasesContentParser: ReleasesContentParser,
  ) {
    super();
  }

  private readonly loadingMessage = 'Loading...';
  private readonly releaseState = mutableStateOf<ReleasesState>(
    ReleasesState.Loading({ loadingMessage: this.loadingMessage }),
  );

  /** @Composable */
  override uiState(): ReleasesState {
    LaunchedEffect([], () => this.fetchReleaseInfo());

    return this.releaseState.value;
  }

  override onEvent(event: ReleasesEvent): void {
    switch (event._tag) {
      case 'OnTryAgainClick':
        this.onTryAgainClick();
        break;
    }
  }

  private onTryAgainClick(): void {
    this.releaseState.value = ReleasesState.Loading({ loadingMessage: this.loadingMessage });

    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        yield* this.fetchReleaseInfo();
      }),
    );
  }

  private fetchReleaseInfo(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const response = yield* this.releasesDataSource.fetchReleaseInfo();

      if (response == null) {
        this.releaseState.value = ReleasesState.Error({ errorMessage: 'Error' });
        return;
      }

      const releaseInfo = toImmutableList(
        response.map((it) =>
          ReleaseInfo({
            releaseName: it.releaseName,
            releaseUrl: it.releaseUrl,
            releaseDate: this.releasesContentParser.toReleaseDate(it.releaseDate),
            releaseCommits: this.releasesContentParser.toCommitsList(it.commits),
          }),
        ),
      );

      this.releaseState.value = ReleasesState.Success({ releasesInfo: releaseInfo });
    });
  }
}
