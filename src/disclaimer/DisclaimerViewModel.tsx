import * as Effect from 'effect/Effect';
import { mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { LegalRepository } from '@ivy/data/repository/LegalRepository';
import { toImmutableList, type ImmutableList } from '@ivy/kotlin/collections';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { CheckboxViewState, DisclaimerViewEvent, DisclaimerViewState } from './DisclaimerViewState';

// @HiltViewModel
export class DisclaimerViewModel extends ComposeViewModel<DisclaimerViewState, DisclaimerViewEvent> {
  // NOTE(port): Expo Router (user decision 2026-10-19): the Kotlin `navigation: Navigation` dependency is gone;
  // navigation goes through `router`.
  static readonly make = viewModelFactory(
    () => [LegalRepository] as const,
    (legalRepo) => new DisclaimerViewModel(legalRepo),
  );
  static readonly deps = viewModelDeps(() => [LegalRepository]);

  // NOTE(port): the Kotlin `companion object` is at the end of the class; moved up because the
  // `checkboxes` field initializer reads it (TS2729).
  // companion object
  // LEGAL text - do NOT extract or translate
  static readonly LegalCheckboxes: ImmutableList<CheckboxViewState> = toImmutableList([
    CheckboxViewState({
      text:
        "I recognize this app is open-source and provided 'as-is' " +
        'with no warranties, explicit or implied. ' +
        'I fully accept all risks of errors, defects, or failures, ' +
        'using the app solely at my own risk.',
      checked: false,
    }),
    CheckboxViewState({
      text:
        'I understand there is no warranty for the accuracy, ' +
        'reliability, or completeness of my data. ' +
        'Manual data backup is my responsibility, and I agree to not hold ' +
        'the app liable for any data loss.',
      checked: false,
    }),
    CheckboxViewState({
      text:
        'I hereby release the app developers, contributors, ' +
        'and distributing company from any liability for ' +
        'claims, damages, legal fees, or losses, including those resulting ' +
        'from security breaches or data inaccuracies.',
      checked: false,
    }),
    CheckboxViewState({
      text:
        'I am aware and accept that the app may display misleading information ' +
        'or contain inaccuracies. ' +
        'I assume full responsibility for verifying the integrity ' +
        'of financial data and calculations before making ' +
        'any decisions based on app data.',
      checked: false,
    }),
  ]);

  constructor(private readonly legalRepo: LegalRepository) {
    super();
  }

  private readonly checkboxes = mutableStateOf<ImmutableList<CheckboxViewState>>(DisclaimerViewModel.LegalCheckboxes);

  // @Composable
  override uiState(): DisclaimerViewState {
    return DisclaimerViewState({
      checkboxes: this.checkboxes.value,
      agreeButtonEnabled: this.checkboxes.value.every((it) => it.checked),
    });
  }

  override onEvent(event: DisclaimerViewEvent): void {
    switch (event._tag) {
      case 'OnAgreeClick':
        this.handleAgreeClick();
        break;
      case 'OnCheckboxClick':
        this.handleCheckboxClick(event);
        break;
    }
  }

  private handleAgreeClick(): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        // NOTE(port): Kotlin then pops the Disclaimer (`navigation.back()`); here the root layout's guard leaves it once
        // the flag is stored (`useAppGate`).
        yield* this.legalRepo.setDisclaimerAccepted(/* accepted = */ true);
      }),
    );
  }

  private handleCheckboxClick(event: DisclaimerViewEvent.OnCheckboxClick): void {
    this.checkboxes.value = toImmutableList(
      this.checkboxes.value.map((item, index) => {
        if (index === event.index) {
          return {
            ...item,
            checked: !item.checked,
          };
        } else {
          return item;
        }
      }),
    );
  }
}
