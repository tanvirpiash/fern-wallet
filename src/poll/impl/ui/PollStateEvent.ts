import type { ImmutableList } from '@ivy/kotlin/collections';

/** @Immutable */
export type PollUiState = PollUiState.Content | PollUiState.Voted;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace PollUiState {
  export interface Content {
    readonly _tag: 'Content';
    readonly poll: PollUi;
    readonly selectedIndex: number | null;
    readonly voteEnabled: boolean;
    readonly voteLoading: boolean;
  }

  export function Content(p: Omit<Content, '_tag'>): Content {
    return { _tag: 'Content', ...p };
  }

  export interface Voted {
    readonly _tag: 'Voted';
  }

  export const Voted: Voted = { _tag: 'Voted' };
}

export interface PollUi {
  readonly title: string;
  readonly description: string;
  readonly options: ImmutableList<string>;
}

export function PollUi(p: PollUi): PollUi {
  return p;
}

export type PollUiEvent = PollUiEvent.BackClick | PollUiEvent.SelectOption | PollUiEvent.VoteClick;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace PollUiEvent {
  export interface BackClick {
    readonly _tag: 'BackClick';
  }

  export const BackClick: BackClick = { _tag: 'BackClick' };

  export interface SelectOption {
    readonly _tag: 'SelectOption';
    readonly index: number;
  }

  export function SelectOption(p: Omit<SelectOption, '_tag'>): SelectOption {
    return { _tag: 'SelectOption', ...p };
  }

  export interface VoteClick {
    readonly _tag: 'VoteClick';
  }

  export const VoteClick: VoteClick = { _tag: 'VoteClick' };
}
