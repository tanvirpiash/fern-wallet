/**
 * `Canvas(modifier) { draw… }` -> `<Canvas modifier={…} onDraw={(scope) => { scope.drawArc({…}) }} />`
 */
import React, { type ReactNode } from 'react';
import type { DrawScope } from '../ui/DrawScope';
import { Modifier, type ModifierImpl } from '../ui/Modifier';
import { DrawLayer, ModifiedView } from '../ui/ModifiedView';

export function Canvas({
  modifier = Modifier,
  onDraw,
}: {
  modifier?: ModifierImpl;
  onDraw: (scope: DrawScope) => void;
}): ReactNode {
  return (
    <ModifiedView
      modifier={modifier}
      leaf={() => <DrawLayer draw={onDraw} style={{ flexGrow: 1, alignSelf: 'stretch' }} />}
    />
  );
}
