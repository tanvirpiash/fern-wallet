import { CircleShape, RoundedCornerShape, type Shape } from '@ivy/compose/ui/graphics';

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): `CornerBasedShape` -> `Shape`.
 */
export abstract class IvyShapes {
  abstract readonly r1: Shape;
  abstract readonly r1Top: Shape;
  abstract readonly r1Bot: Shape;

  abstract readonly r2: Shape;
  abstract readonly r2Top: Shape;
  abstract readonly r2Bot: Shape;

  abstract readonly r3: Shape;
  abstract readonly r3Top: Shape;
  abstract readonly r3Bot: Shape;

  abstract readonly r4: Shape;
  abstract readonly r4Top: Shape;
  abstract readonly r4Bot: Shape;

  readonly rFull: Shape = RoundedCornerShape.percent(50);
  readonly circle: Shape = CircleShape;
}
