import { Canvas } from '@ivy/compose/foundation/canvas';
import { composable, mutableStateOf, remember } from '@ivy/compose/runtime';
import { Paint, type DrawScope } from '@ivy/compose/ui/DrawScope';
import { Offset, StrokeCap, type ComposeColor, type Dp, type TextUnit } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { Timber } from '@ivy/android/util/Log';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import { first, getOrNull, lastOrNull, maxOfOrNull, minByOrNull, minOfOrNull } from '@ivy/kotlin/collections';
import { nn } from '@ivy/kotlin/Kotlin';
import { pow, sqrt } from '@ivy/kotlin/math';
import { lerp } from '@ivy/legacy/utils/UIExt';
import { Gray, Ivy } from '@ivy/wallet/ui/theme/IvyColors';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface Value {
  readonly x: number;
  readonly y: number;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function Value(p: Value): Value {
  return p;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface Function {
  readonly values: readonly Value[];
  readonly color: ComposeColor;
  readonly colorDown: ComposeColor | null;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function Function(p: Omit<Function, 'colorDown'> & { colorDown?: ComposeColor | null }): Function {
  return { colorDown: null, ...p };
}

/** `Function.determineLineColor(valueStart, valueEnd)` */
export function determineLineColor(self: Function, valueStart: number, valueEnd: number): ComposeColor {
  if (self.colorDown != null) {
    return valueStart <= valueEnd ? self.color : self.colorDown;
  } else {
    return self.color;
  }
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface TapEvent {
  readonly functionIndex: number;
  readonly valueIndex: number;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function TapEvent(p: TapEvent): TapEvent {
  return p;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface FunctionPoint {
  readonly functionIndex: number;
  readonly valueIndex: number;
  readonly point: Offset;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function FunctionPoint(p: FunctionPoint): FunctionPoint {
  return p;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
function yValues(min: number, max: number): number[] {
  const center = (min + max) / 2;
  const centerTop = (center + max) / 2;
  const centerBottom = (center + min) / 2;

  return [max, centerTop, center, centerBottom, min];
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
function drawTappedPoint(
  self: DrawScope,
  functions: readonly Function[],
  tapEvent: TapEvent | null,
  chartWidth: number,
  chartHeight: number,
  minY: number,
  maxY: number,
): void {
  if (tapEvent != null) {
    const it = tapEvent;
    const tappedValues = getOrNull(functions, it.functionIndex)?.values ?? null;
    if (tappedValues == null) return;
    // `values[valueIndex]` throws IndexOutOfBoundsException like Kotlin `get`
    const tappedValue = tappedValues[it.valueIndex];
    if (tappedValue === undefined) throw new Error(`IndexOutOfBoundsException: Index ${it.valueIndex}`);
    const radius = self.toPx(8);

    self.drawCircle({
      color: Ivy,
      radius: radius,
      center: new Offset(
        calculateXCoordinate(functions[it.functionIndex].values, it.valueIndex, chartWidth),
        calculateYCoordinate(
          maxY,
          minY,
          tappedValue.y,
          chartHeight,
          0, // TODO: Fix
          0, // TODO: Fix
        ) - self.toPx(4), // marginFromX //TODO: FIX
      ),
    });
  }
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
function drawFunctions(
  self: DrawScope,
  _chartWidth: number,
  lineDistance: number,
  chartHeight: number,
  offsetLeft: number = 0,
  offsetTop: number = 0,
  offsetBottom: number = 0,
  cellSize: number,
  maxY: number,
  minY: number,
  functions: readonly Function[],
): FunctionPoint[] {
  // Add some kind of a "Padding" for the initial point where the line starts.
  const lineWidth = self.toPx(3);
  const _marginFromX = self.toPx(4);

  return functions.flatMap((func, index) =>
    drawFunction(
      self,
      func,
      index,
      minY,
      maxY,
      chartHeight,
      cellSize,
      lineDistance,
      lineWidth,
      offsetLeft,
      offsetTop,
      offsetBottom,
    ),
  );
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
function drawFunction(
  self: DrawScope,
  func: Function,
  functionIndex: number,
  minY: number,
  maxY: number,
  chartHeight: number,
  _cellSize: number,
  lineDistance: number,
  lineWidth: number,
  offsetLeft: number,
  offsetTop: number,
  offsetBottom: number,
): FunctionPoint[] {
  const points: FunctionPoint[] = [];

  let currentX = offsetLeft;
  const values = func.values;
  const totalRecords = values.length;

  values.forEach((value, index) => {
    if (totalRecords >= index + 2) {
      const valueStart = value.y;
      const valueEnd = values[index + 1].y;

      const pointStart = new Offset(
        currentX,
        calculateYCoordinate(maxY, minY, valueStart, chartHeight, offsetTop, offsetBottom),
      );
      const pointEnd = new Offset(
        currentX + lineDistance,
        calculateYCoordinate(maxY, minY, valueEnd, chartHeight, offsetTop, offsetBottom),
      );

      if (index === 0) {
        points.push(
          FunctionPoint({
            functionIndex: functionIndex,
            valueIndex: index,
            point: pointStart,
          }),
        );
      }

      points.push(
        FunctionPoint({
          functionIndex: functionIndex,
          valueIndex: index + 1,
          point: pointEnd,
        }),
      );

      self.drawLine({
        start: pointStart,
        end: pointEnd,
        color: determineLineColor(func, valueStart, valueEnd),
        strokeWidth: lineWidth,
        // NOTE(port): `PathEffect.cornerPathEffect(8.dp.toPx())` is not supported by the runtime (no-op on a
        // single straight segment anyway).
        pathEffect: null,
        cap: StrokeCap.Round,
      });
    }

    currentX += lineDistance;
  });

  return points;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
function calculateXCoordinate(values: readonly Value[], valueIndex: number, chartWidth: number): number {
  const totalRecords = values.length;
  const lineDistance = chartWidth / (totalRecords + 1);

  return lineDistance * valueIndex + lineDistance;
}

function calculateYCoordinate(
  max: number,
  min: number,
  value: number,
  chartHeight: number,
  offsetTop: number,
  offsetBottom: number,
): number {
  // Lerp: (start + x * (end - start)) = value
  // x * (end - start) = value - start
  // x = (value - start) / (end - start)
  const yPercent = (value - min) / (max - min);

  return lerp(offsetTop, chartHeight - offsetBottom, 1 - yPercent);
}

/** `Offset.distance(point2)` */
function distance(self: Offset, point2: Offset): number {
  return sqrt(pow(point2.x - self.x, 2) + pow(point2.y - self.y, 2));
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyLineChart = composable(function IvyLineChart({
  modifier = Modifier,
  height = 300,
  functions,
  title,
  xLabel,
  yLabel,
  onTap = () => {},
}: {
  modifier?: ModifierImpl;
  height?: Dp;
  functions: readonly Function[];
  title: string;
  xLabel: (x: number) => string;
  yLabel: (y: number) => string;
  onTap?: (event: TapEvent) => void;
}) {
  // NOTE(port): hoisted above the early return (rules of hooks).
  const tapEvent = remember(() => mutableStateOf<TapEvent | null>(null));

  const allValues = functions.flatMap((it) => it.values);
  if (allValues.length === 0) return null;

  const maxY = nn(maxOfOrNull(allValues, (it) => it.y));
  const minY = nn(minOfOrNull(allValues, (it) => it.y));

  const onTapInternal = (event: TapEvent) => {
    tapEvent.value = event;
    onTap(event);
  };

  return (
    <IvyChart
      modifier={modifier.fillMaxWidth().height(height).clip(UI.shapes.r2).border(2, Gray, UI.shapes.r2)}
      title={title}
      allValues={allValues}
      xLabel={xLabel}
      yLabel={yLabel}
      maxY={maxY}
      minY={minY}
      functions={functions}
      tapEvent={tapEvent.value}
      onTap={onTapInternal}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
const IvyChart = composable(function IvyChart({
  modifier,
  title,
  allValues,
  xLabel,
  yLabel,
  maxY,
  minY,
  functions,
  tapEvent,
  onTap,
}: {
  modifier: ModifierImpl;
  title: string;
  allValues: readonly Value[];
  xLabel: (x: number) => string;
  yLabel: (y: number) => string;
  maxY: number;
  minY: number;
  functions: readonly Function[];
  tapEvent: TapEvent | null;
  onTap: (event: TapEvent) => void;
}) {
  // NOTE(port): Kotlin keeps `points` in a `mutableStateOf` written from the draw block. Draw blocks run
  // during render here, so a non-observable holder is used (it's only read by the tap handler).
  const points = remember(() => ({ value: [] as FunctionPoint[] }));

  const xLabelColor = UI.colors.pureInverse;

  return (
    <Canvas
      modifier={modifier.pointerInput(null, (scope) => {
        scope.detectTapGestures({
          onTap: (clickPoint) => {
            const click = new Offset(clickPoint.x, clickPoint.y);
            const targetPoint = minByOrNull(points.value, (it) => distance(click, it.point));
            if (targetPoint == null) return;

            Timber.i(`points.size = ${points.value.length}`);

            onTap(
              TapEvent({
                functionIndex: targetPoint.functionIndex,
                valueIndex: targetPoint.valueIndex,
              }),
            );
          },
        });
      })}
      onDraw={(self) => {
        const chartWidth = self.size.width;
        const chartHeight = self.size.height;

        const offsetCellsLeft = 2;
        const offsetCellsRight = 1;

        const totalRecords = first(functions).values.length;
        const xDistance = chartWidth / (totalRecords + offsetCellsLeft + offsetCellsRight);

        const cellSize = xDistance;
        const offsetTop = cellSize * 3;
        const offsetBottom = cellSize;

        drawTitle(self, title, cellSize, chartWidth);

        drawXLabels(
          self,
          cellSize,
          offsetCellsLeft * cellSize,
          offsetCellsRight * cellSize,
          xDistance,
          chartHeight,
          allValues,
          xLabel,
          xLabelColor,
        );

        drawYValues(self, minY, maxY, offsetTop, chartHeight, offsetBottom, yLabel, cellSize);

        grid(self, chartWidth, chartHeight, cellSize);

        points.value = drawFunctions(
          self,
          chartWidth,
          xDistance,
          chartHeight,
          offsetCellsLeft * cellSize,
          offsetTop,
          offsetBottom,
          cellSize,
          maxY,
          minY,
          functions,
        );

        drawTappedPoint(self, functions, tapEvent, chartWidth, chartHeight, minY, maxY);
      }}
    />
  );
});

/** `DrawScope.drawTitle(title, cellSize, chartWidth)` */
export function drawTitle(self: DrawScope, title: string, cellSize: number, chartWidth: number): void {
  drawText(self, title, chartWidth / 2, cellSize + self.toPx(4), undefined, 16);
}

/** `DrawScope.drawYValues(…)` */
export function drawYValues(
  self: DrawScope,
  minY: number,
  maxY: number,
  offsetTop: number,
  chartHeight: number,
  offsetBottom: number,
  yLabel: (y: number) => string,
  cellSize: number,
): void {
  const yValuesList = yValues(minY, maxY);

  const coordsMinY = chartHeight - offsetBottom;
  const coordsMaxY = offsetTop;

  const centerY = (coordsMinY + coordsMaxY) / 2;
  const centerTopY = (centerY + coordsMaxY) / 2;
  const centerBottomY = (centerY + coordsMinY) / 2;

  const yCoords = [coordsMaxY, centerTopY, centerY, centerBottomY, coordsMinY];

  yValuesList.forEach((value, index) => {
    drawText(self, yLabel(value), cellSize, yCoords[index], Gray, 12);
  });
}

/** `DrawScope.drawXLabels(…)` */
export function drawXLabels(
  self: DrawScope,
  cellSize: number,
  offsetLeft: number,
  _offsetRight: number,
  lineDistance: number,
  chartHeight: number,
  allValues: readonly Value[],
  xLabel: (x: number) => string,
  textColor: ComposeColor,
): void {
  Array.from(new Set(allValues.map((it) => it.x))).forEach((x, index) => {
    drawText(self, xLabel(x), offsetLeft + index * lineDistance, chartHeight - cellSize / 2, textColor, 12);
  });
}

/** `DrawScope.drawText(text, x, y, textColor = Gray, textSize)` */
export function drawText(
  self: DrawScope,
  text: string,
  x: number,
  y: number,
  textColor: ComposeColor = Gray,
  textSize: TextUnit,
): void {
  const textPaint = new Paint();
  textPaint.isAntiAlias = true;
  // NOTE(port): `TextUnit.toPx()` — sp ~ dp here (font scale not applied).
  textPaint.textSize = self.toPx(textSize);
  textPaint.color = textColor.toArgb();

  // NOTE(port): `TextPaint.measureText` isn't available in the runtime; drawing at `x - textWidth / 2f`
  // with left alignment is replaced by center alignment at `x`, which is equivalent.
  textPaint.textAlign = 'CENTER';

  self.drawIntoCanvas((it) => {
    it.nativeCanvas.drawText(text, x, y, textPaint);
  });
}

function grid(
  self: DrawScope,
  chartWidth: number,
  chartHeight: number,
  cellSize: number, // 24.dp
): void {
  verticalLineXS(chartWidth, cellSize).forEach((x) => {
    self.drawLine({
      color: Gray,
      start: new Offset(x, 0),
      end: new Offset(x, chartHeight),
    });
  });

  horizontalLineYS(chartHeight, cellSize).forEach((y) => {
    self.drawLine({
      color: Gray,
      start: new Offset(0, y),
      end: new Offset(chartWidth, y),
    });
  });
}

function verticalLineXS(chartWidth: number, cellSize: number, accumulator: readonly number[] = []): number[] {
  const last = lastOrNull(accumulator);
  if (cellSize >= chartWidth || (last != null && last >= chartWidth)) {
    return [...accumulator];
  } else {
    // recurse
    const next = (last ?? 0) + cellSize;

    return verticalLineXS(chartWidth, cellSize, [...accumulator, next]);
  }
}

// tailrec
function horizontalLineYS(chartHeight: number, cellSize: number, accumulator: readonly number[] = []): number[] {
  const last = lastOrNull(accumulator);
  if (cellSize >= chartHeight || (last != null && last <= 0)) {
    return [...accumulator];
  } else {
    // recurse
    const next = (last ?? chartHeight) - cellSize;

    return horizontalLineYS(chartHeight, cellSize, [...accumulator, next]);
  }
}

// @Preview Preview_IvyChart omitted
