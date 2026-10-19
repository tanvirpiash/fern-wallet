export type SearchEvent = SearchEvent.Search;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace SearchEvent {
  export interface Search {
    readonly _tag: 'Search';
    readonly query: string;
  }

  export function Search(p: Omit<Search, '_tag'>): Search {
    return { _tag: 'Search', ...p };
  }
}
