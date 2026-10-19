export type AttributionItem = AttributionItem.Attribution | AttributionItem.Divider;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace AttributionItem {
  export interface Attribution {
    readonly _tag: 'Attribution';
    readonly name: string;
    readonly link: string;
  }

  export function Attribution(p: Omit<Attribution, '_tag'>): Attribution {
    return { _tag: 'Attribution', ...p };
  }

  export interface Divider {
    readonly _tag: 'Divider';
    readonly sectionName: string;
  }

  export function Divider(p: Omit<Divider, '_tag'>): Divider {
    return { _tag: 'Divider', ...p };
  }
}
