import { Box, Row, Spacer } from '@ivy/compose/foundation/layout';
import { LazyRow, rememberLazyListState } from '@ivy/compose/foundation/lazy';
import { stringResource } from '@ivy/compose/resources';
import { composable, rememberCoroutineScope } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { CircleShape, type Color } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { IVY_COLOR_PICKER_COLORS_FREE, IVY_COLOR_PICKER_COLORS_PREMIUM } from '@ivy/design/IvyColorPicker';
import { dynamicContrast } from '@ivy/design/l0_system/Colors';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { IvyIcon } from '@ivy/design/l1_buildingBlocks/IvyIcon';
import { densityScope } from '@ivy/design/utils/Compose';
import '@ivy/design/utils/Compose';
import { TestingContext } from '@ivy/frp/test/TestingContext';
import { onScreenStart } from '@ivy/legacy/frp/OnScreenStart';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { navigation } from '@ivy/navigation/NavigationRoot';
import { R } from '@ivy/R';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
interface IvyColor {
  readonly color: Color;
  readonly premium: boolean;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
function IvyColor(p: IvyColor): IvyColor {
  return p;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
// NOTE(port): Kotlin receiver `ColumnScope` dropped; emits several children into the parent Column.
export const IvyColorPicker = composable(function IvyColorPicker({
  selectedColor,
  onColorSelected,
}: {
  selectedColor: Color;
  onColorSelected: (color: Color) => void;
}) {
  const freeIvyColors = IVY_COLOR_PICKER_COLORS_FREE.map((it) =>
    IvyColor({
      color: it,
      premium: false,
    }),
  );

  const premiumIvyColors = IVY_COLOR_PICKER_COLORS_PREMIUM.map((it) =>
    IvyColor({
      color: it,
      premium: true,
    }),
  );

  const ivyColors = [...freeIvyColors, ...premiumIvyColors];

  const listState = rememberLazyListState();
  const coroutineScope = rememberCoroutineScope();

  densityScope(() => {
    onScreenStart(() => {
      if (TestingContext.inTest) return; // listState.scrollToItem breaks the tests
      // java.lang.IllegalStateException: pending composition has not been applied

      const selectedColorIndex = ivyColors.findIndex((it) => it.color.equals(selectedColor));
      if (selectedColorIndex !== -1) {
        coroutineScope.launch(listState.scrollToItem(selectedColorIndex, 0));
      }
    });
  });

  // NOTE(port): unused in Kotlin too; `_` prefix marks them unused
  const _ivyContext = ivyWalletCtx();
  // NOTE(port): renamed from `navigation` to avoid shadowing the `navigation()` function
  const _navigation = navigation();

  return (
    <>
      <Text
        modifier={Modifier.padding({ horizontal: 32 })}
        text={stringResource(R.string.choose_color)}
        style={UI.typo.b2.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(16)} />

      <LazyRow modifier={Modifier.fillMaxWidth()} verticalAlignment={Alignment.CenterVertically} state={listState}>
        {(scope) => {
          scope.itemsCount(ivyColors.length, (index) => (
            <ColorItem
              index={index}
              ivyColor={ivyColors[index]}
              selectedColor={selectedColor}
              onSelected={(it) => {
                onColorSelected(it.color);
              }}
            />
          ));
        }}
      </LazyRow>
    </>
  );
});

const ColorItem = composable(function ColorItem({
  index,
  ivyColor,
  selectedColor,
  onSelected,
}: {
  index: number;
  ivyColor: IvyColor;
  selectedColor: Color;
  onSelected: (ivyColor: IvyColor) => void;
}) {
  const color = ivyColor.color;
  const selected = color.equals(selectedColor);

  const ivyContext = ivyWalletCtx();
  // NOTE(port): a LazyRow item lays out its emitted children horizontally in Compose; the runtime's item
  // wrapper is a vertical View, so the children are wrapped in a Row.
  return (
    <Row verticalAlignment={Alignment.CenterVertically}>
      {index === 0 ? <Spacer modifier={Modifier.width(24)} /> : null}

      <Box
        modifier={Modifier.clip(CircleShape)
          .size(48)
          .background(color, CircleShape)
          .thenIf(selected, (m) => m.border(4, dynamicContrast(color), CircleShape))
          .clickable(() => {
            onSelected(ivyColor);
          })
          // NOTE(port): Compose `Color.value` (packed ULong) -> ARGB int
          .testTag(`color_item_${ivyColor.color.toArgb()}`)}
        contentAlignment={Alignment.Center}
      >
        {ivyColor.premium && !ivyContext.isPremium ? (
          <IvyIcon icon={R.drawable.ic_custom_safe_s} tint={dynamicContrast(color)} />
        ) : null}
      </Box>

      <Spacer modifier={Modifier.width(selected ? 16 : 24)} />
    </Row>
  );
});
