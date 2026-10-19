import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { Toaster } from '@ivy/base/Toaster';
import { mutableStateOf, remember } from '@ivy/compose/runtime';
import { toImmutableList } from '@ivy/kotlin/collections';
import { checkNotNull } from '@ivy/kotlin/Kotlin';
import { Navigation } from '@ivy/navigation/Navigation';
import { Poll, PollId, PollOption, PollOptionId } from '@ivy/poll/data/model/PollModel';
import { VoteUseCase } from '@ivy/poll/impl/domain/VoteUseCase';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { PollUi, PollUiState, type PollUiEvent } from './PollStateEvent';

// @Stable
// @HiltViewModel
export class PollViewModel extends ComposeViewModel<PollUiState, PollUiEvent> {
  static readonly make = viewModelFactory(
    () => [VoteUseCase, Toaster, Navigation] as const,
    (voteUseCase, toaster, navigation) => new PollViewModel(voteUseCase, toaster, navigation),
  );
  static readonly deps = viewModelDeps(() => [VoteUseCase, Toaster, Navigation]);

  constructor(
    private readonly voteUseCase: VoteUseCase,
    private readonly toaster: Toaster,
    private readonly navigation: Navigation,
  ) {
    super();
  }

  private readonly selectedIndex = mutableStateOf<number | null>(null);
  private readonly voteLoading = mutableStateOf(false);
  private readonly voted = mutableStateOf(false);

  private readonly poll = Poll({
    id: PollId.PaidIvy,
    title: 'How much are you willing to pay for Ivy Wallet?',
    description:
      'To continue to exist, Ivy Wallet needs maintenance.' +
      " Updating it requires effort and we can't do it for free.",
    options: [
      PollOption({
        id: PollOptionId('one_usd'),
        text: '$1/month + taxes "as-is" for maintenance',
      }),
      PollOption({
        id: PollOptionId('five_usd'),
        text: '$5/month + taxes for new features (e.g. google drive sync, AI, etc)',
      }),
      PollOption({
        id: PollOptionId('none'),
        text: "None, I'll uninstall.",
      }),
    ],
  });

  /** @Composable */
  override uiState(): PollUiState {
    // NOTE(port): `getPoll()` (a `remember` hook) is only called in the `else` branch in Kotlin; it's hoisted so the
    // hook runs on every composition (rules of hooks). Same result.
    const poll = this.getPoll();
    if (this.voted.value) {
      return PollUiState.Voted;
    }
    return PollUiState.Content({
      poll: poll,
      selectedIndex: this.selectedIndex.value,
      voteEnabled: this.selectedIndex.value != null,
      voteLoading: this.voteLoading.value,
    });
  }

  /** @Composable */
  private getPoll(): PollUi {
    return remember(
      () =>
        PollUi({
          title: this.poll.title,
          description: this.poll.description,
          options: toImmutableList(this.poll.options.map((it) => it.text)),
        }),
      [this.poll],
    );
  }

  override onEvent(event: PollUiEvent): void {
    switch (event._tag) {
      case 'SelectOption':
        this.selectedIndex.value = event.index;
        break;

      case 'VoteClick':
        this.handleVoteClick();
        break;
      case 'BackClick':
        this.navigation.back();
        break;
    }
  }

  private handleVoteClick(): void {
    const selectedIndex = checkNotNull(
      this.selectedIndex.value,
      () => 'Poll: Attempting to vote without selecting an option first',
    );

    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        this.voteLoading.value = true;
        const result = yield* this.voteUseCase.vote(this.poll.id, this.poll.options[selectedIndex].id);
        if (Result.isFailure(result)) {
          yield* this.toaster.show(`Error: ${result.failure}`);
        }
        if (Result.isSuccess(result)) {
          this.voted.value = true;
        }
        this.voteLoading.value = false;
      }),
    );
  }
}
