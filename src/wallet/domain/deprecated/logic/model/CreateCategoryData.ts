import type { Color } from '@ivy/compose/ui/graphics';

export interface CreateCategoryData {
  readonly name: string;
  readonly color: Color;
  readonly icon: string | null;
}

export function CreateCategoryData(p: CreateCategoryData): CreateCategoryData {
  return p;
}
