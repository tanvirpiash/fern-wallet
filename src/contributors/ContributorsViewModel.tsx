import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { LaunchedEffect, mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { toImmutableList } from '@ivy/kotlin/collections';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { Contributor } from './Contributor';
import type { ContributorsEvent } from './ContributorsEvent';
import { ContributorsResponse, ContributorsState, ProjectResponse } from './ContributorsState';
import { IvyWalletRepositoryDataSource } from './IvyWalletRepositoryDataSource';
import { ProjectRepositoryInfo } from './ProjectRepositoryInfo';

// @Stable
// @HiltViewModel
export class ContributorsViewModel extends ComposeViewModel<ContributorsState, ContributorsEvent> {
  static readonly make = viewModelFactory(
    () => [IvyWalletRepositoryDataSource] as const,
    (ivyWalletRepositoryDataSource) => new ContributorsViewModel(ivyWalletRepositoryDataSource),
  );
  static readonly deps = viewModelDeps(() => [IvyWalletRepositoryDataSource]);

  constructor(private readonly ivyWalletRepositoryDataSource: IvyWalletRepositoryDataSource) {
    super();
  }

  private readonly projectResponse = mutableStateOf<ProjectResponse>(ProjectResponse.Loading);
  private readonly contributorsResponse = mutableStateOf<ContributorsResponse>(ContributorsResponse.Loading);

  /** @Composable */
  override uiState(): ContributorsState {
    LaunchedEffect([], () =>
      Effect.gen({ self: this }, function* () {
        yield* this.fetchContributors();
        yield* this.fetchProjectInfo();
      }),
    );

    return ContributorsState({
      projectResponse: this.projectResponse.value,
      contributorsResponse: this.contributorsResponse.value,
    });
  }

  override onEvent(event: ContributorsEvent): void {
    switch (event._tag) {
      case 'TryAgainButtonClicked':
        this.onTryAgainButtonClicked();
        break;
    }
  }

  private onTryAgainButtonClicked(): void {
    this.contributorsResponse.value = ContributorsResponse.Loading;

    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        yield* this.fetchContributors();
      }),
    );
  }

  private fetchContributors(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const contributorsResult = yield* this.ivyWalletRepositoryDataSource.fetchContributors();

      this.contributorsResponse.value = Result.match(contributorsResult, {
        onFailure: (errorMessage): ContributorsResponse => ContributorsResponse.Error({ errorMessage: errorMessage }),
        onSuccess: (contributorsDto): ContributorsResponse => {
          const contributors = contributorsDto.map((it) =>
            Contributor({
              name: it.login ?? 'Anonymous',
              photoUrl: it.avatarUrl ?? '',
              contributionsCount: it.contributions.toString(),
              githubProfileUrl: it.link ?? '',
            }),
          );
          return ContributorsResponse.Success({ contributors: toImmutableList(contributors) });
        },
      });
    });
  }

  private fetchProjectInfo(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const responseInfo = yield* this.ivyWalletRepositoryDataSource.fetchRepositoryInfo();

      if (responseInfo != null) {
        const projectRepositoryInfo = ProjectRepositoryInfo({
          forks: responseInfo.forks.toString(),
          stars: responseInfo.stars.toString(),
          url: responseInfo.url,
        });

        this.projectResponse.value = ProjectResponse.Success({ projectInfo: projectRepositoryInfo });
      } else {
        this.projectResponse.value = ProjectResponse.Error;
      }
    });
  }
}
