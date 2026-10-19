/**
 * androidx.compose.material3 subset used by the app.
 *
 *   MaterialTheme.colorScheme.primary -> MaterialTheme.colorScheme.primary
 *   Scaffold(topBar = { … }) { padding -> … } -> <Scaffold topBar={() => …}>{(padding) => …}</Scaffold>
 *   Button(onClick = {}) { Text("x") } -> <Button onClick={() => {}}><Text text="x" /></Button>
 */
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import React, { useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, Switch as RNSwitch, View } from 'react-native';
import { Column, Row, Box, Spacer } from './foundation/layout';
import { Icon, type ImageVector } from './image';
import { compositionLocalOf, CompositionLocalProvider, remember, mutableStateOf } from './runtime';
import { FontWeight, LocalContentColor, LocalTextStyle, Text, TextStyle } from './text';
import { BasicTextField, type BasicTextFieldProps } from './textinput';
import { Alignment, Arrangement, PaddingValues, paddingValues } from './ui/Alignment';
import {
  BorderStroke,
  CircleShape,
  Color,
  RoundedCornerShape,
  type Brush,
  type ComposeColor,
  type Shape,
} from './ui/graphics';
import { Modifier, type ModifierImpl } from './ui/Modifier';

// ---------------------------------------------------------------- ColorScheme

export interface ColorScheme {
  primary: ComposeColor;
  onPrimary: ComposeColor;
  primaryContainer: ComposeColor;
  onPrimaryContainer: ComposeColor;
  inversePrimary: ComposeColor;
  secondary: ComposeColor;
  onSecondary: ComposeColor;
  secondaryContainer: ComposeColor;
  onSecondaryContainer: ComposeColor;
  tertiary: ComposeColor;
  onTertiary: ComposeColor;
  tertiaryContainer: ComposeColor;
  onTertiaryContainer: ComposeColor;
  background: ComposeColor;
  onBackground: ComposeColor;
  surface: ComposeColor;
  onSurface: ComposeColor;
  surfaceVariant: ComposeColor;
  onSurfaceVariant: ComposeColor;
  surfaceTint: ComposeColor;
  inverseSurface: ComposeColor;
  inverseOnSurface: ComposeColor;
  error: ComposeColor;
  onError: ComposeColor;
  errorContainer: ComposeColor;
  onErrorContainer: ComposeColor;
  outline: ComposeColor;
  outlineVariant: ComposeColor;
  scrim: ComposeColor;
  surfaceBright: ComposeColor;
  surfaceContainer: ComposeColor;
  surfaceContainerHigh: ComposeColor;
  surfaceContainerHighest: ComposeColor;
  surfaceContainerLow: ComposeColor;
  surfaceContainerLowest: ComposeColor;
  surfaceDim: ComposeColor;
}

const c = Color;

export function lightColorScheme(p: Partial<ColorScheme> = {}): ColorScheme {
  const primary = p.primary ?? c(0xff6750a4);
  return {
    primary,
    onPrimary: c(0xffffffff),
    primaryContainer: c(0xffeaddff),
    onPrimaryContainer: c(0xff21005d),
    inversePrimary: c(0xffd0bcff),
    secondary: c(0xff625b71),
    onSecondary: c(0xffffffff),
    secondaryContainer: c(0xffe8def8),
    onSecondaryContainer: c(0xff1d192b),
    tertiary: c(0xff7d5260),
    onTertiary: c(0xffffffff),
    tertiaryContainer: c(0xffffd8e4),
    onTertiaryContainer: c(0xff31111d),
    background: c(0xfffffbfe),
    onBackground: c(0xff1c1b1f),
    surface: c(0xfffffbfe),
    onSurface: c(0xff1c1b1f),
    surfaceVariant: c(0xffe7e0ec),
    onSurfaceVariant: c(0xff49454f),
    surfaceTint: primary,
    inverseSurface: c(0xff313033),
    inverseOnSurface: c(0xfff4eff4),
    error: c(0xffb3261e),
    onError: c(0xffffffff),
    errorContainer: c(0xfff9dedc),
    onErrorContainer: c(0xff410e0b),
    outline: c(0xff79747e),
    outlineVariant: c(0xffcac4d0),
    scrim: c(0xff000000),
    surfaceBright: c(0xfffef7ff),
    surfaceContainer: c(0xfff3edf7),
    surfaceContainerHigh: c(0xffece6f0),
    surfaceContainerHighest: c(0xffe6e0e9),
    surfaceContainerLow: c(0xfff7f2fa),
    surfaceContainerLowest: c(0xffffffff),
    surfaceDim: c(0xffded8e1),
    ...p,
  };
}

export function darkColorScheme(p: Partial<ColorScheme> = {}): ColorScheme {
  const primary = p.primary ?? c(0xffd0bcff);
  return {
    primary,
    onPrimary: c(0xff381e72),
    primaryContainer: c(0xff4f378b),
    onPrimaryContainer: c(0xffeaddff),
    inversePrimary: c(0xff6750a4),
    secondary: c(0xffccc2dc),
    onSecondary: c(0xff332d41),
    secondaryContainer: c(0xff4a4458),
    onSecondaryContainer: c(0xffe8def8),
    tertiary: c(0xffefb8c8),
    onTertiary: c(0xff492532),
    tertiaryContainer: c(0xff633b48),
    onTertiaryContainer: c(0xffffd8e4),
    background: c(0xff1c1b1f),
    onBackground: c(0xffe6e1e5),
    surface: c(0xff1c1b1f),
    onSurface: c(0xffe6e1e5),
    surfaceVariant: c(0xff49454f),
    onSurfaceVariant: c(0xffcac4d0),
    surfaceTint: primary,
    inverseSurface: c(0xffe6e1e5),
    inverseOnSurface: c(0xff313033),
    error: c(0xfff2b8b5),
    onError: c(0xff601410),
    errorContainer: c(0xff8c1d18),
    onErrorContainer: c(0xfff9dedc),
    outline: c(0xff938f99),
    outlineVariant: c(0xff49454f),
    scrim: c(0xff000000),
    surfaceBright: c(0xff3b383e),
    surfaceContainer: c(0xff211f26),
    surfaceContainerHigh: c(0xff2b2930),
    surfaceContainerHighest: c(0xff36343b),
    surfaceContainerLow: c(0xff1d1b20),
    surfaceContainerLowest: c(0xff0f0d13),
    surfaceDim: c(0xff141218),
    ...p,
  };
}

/** `contentColorFor(backgroundColor)` */
export function contentColorFor(scheme: ColorScheme, background: ComposeColor): ComposeColor {
  const pairs: [keyof ColorScheme, keyof ColorScheme][] = [
    ['primary', 'onPrimary'],
    ['secondary', 'onSecondary'],
    ['tertiary', 'onTertiary'],
    ['background', 'onBackground'],
    ['error', 'onError'],
    ['primaryContainer', 'onPrimaryContainer'],
    ['secondaryContainer', 'onSecondaryContainer'],
    ['tertiaryContainer', 'onTertiaryContainer'],
    ['errorContainer', 'onErrorContainer'],
    ['inverseSurface', 'inverseOnSurface'],
    ['surface', 'onSurface'],
    ['surfaceVariant', 'onSurfaceVariant'],
    ['surfaceBright', 'onSurface'],
    ['surfaceContainer', 'onSurface'],
    ['surfaceContainerHigh', 'onSurface'],
    ['surfaceContainerHighest', 'onSurface'],
    ['surfaceContainerLow', 'onSurface'],
    ['surfaceContainerLowest', 'onSurface'],
    ['surfaceDim', 'onSurface'],
  ];
  for (const [bg, fg] of pairs) if (scheme[bg].equals(background)) return scheme[fg];
  return Color.Unspecified;
}

// ---------------------------------------------------------------- Typography & Shapes

export interface Typography {
  displayLarge: TextStyle;
  displayMedium: TextStyle;
  displaySmall: TextStyle;
  headlineLarge: TextStyle;
  headlineMedium: TextStyle;
  headlineSmall: TextStyle;
  titleLarge: TextStyle;
  titleMedium: TextStyle;
  titleSmall: TextStyle;
  bodyLarge: TextStyle;
  bodyMedium: TextStyle;
  bodySmall: TextStyle;
  labelLarge: TextStyle;
  labelMedium: TextStyle;
  labelSmall: TextStyle;
}

const ts = (fontSize: number, lineHeight: number, weight: FontWeight, letterSpacing: number) =>
  new TextStyle({ fontSize, lineHeight, fontWeight: weight, letterSpacing });

export function Typography(p: Partial<Typography> = {}): Typography {
  return {
    displayLarge: ts(57, 64, FontWeight.Normal, -0.25),
    displayMedium: ts(45, 52, FontWeight.Normal, 0),
    displaySmall: ts(36, 44, FontWeight.Normal, 0),
    headlineLarge: ts(32, 40, FontWeight.Normal, 0),
    headlineMedium: ts(28, 36, FontWeight.Normal, 0),
    headlineSmall: ts(24, 32, FontWeight.Normal, 0),
    titleLarge: ts(22, 28, FontWeight.Normal, 0),
    titleMedium: ts(16, 24, FontWeight.Medium, 0.15),
    titleSmall: ts(14, 20, FontWeight.Medium, 0.1),
    bodyLarge: ts(16, 24, FontWeight.Normal, 0.5),
    bodyMedium: ts(14, 20, FontWeight.Normal, 0.25),
    bodySmall: ts(12, 16, FontWeight.Normal, 0.4),
    labelLarge: ts(14, 20, FontWeight.Medium, 0.1),
    labelMedium: ts(12, 16, FontWeight.Medium, 0.5),
    labelSmall: ts(11, 16, FontWeight.Medium, 0.5),
    ...p,
  };
}

export interface Shapes {
  extraSmall: Shape;
  small: Shape;
  medium: Shape;
  large: Shape;
  extraLarge: Shape;
}

export function Shapes(p: Partial<Shapes> = {}): Shapes {
  return {
    extraSmall: RoundedCornerShape(4),
    small: RoundedCornerShape(8),
    medium: RoundedCornerShape(12),
    large: RoundedCornerShape(16),
    extraLarge: RoundedCornerShape(28),
    ...p,
  };
}

const LocalColorScheme = compositionLocalOf<ColorScheme>(() => lightColorScheme());
const LocalTypography = compositionLocalOf<Typography>(() => Typography());
const LocalShapes = compositionLocalOf<Shapes>(() => Shapes());

// NOTE: `Object.defineProperties`, not `Object.assign` — `assign` would invoke the getters once at module load (reading a
// composition local outside render, which throws) instead of copying them as live accessors.
export const MaterialTheme = Object.defineProperties(
  function MaterialTheme({
    colorScheme,
    typography,
    shapes,
    children,
  }: {
    colorScheme?: ColorScheme;
    typography?: Typography;
    shapes?: Shapes;
    children?: ReactNode;
  }): ReactNode {
    const cs = colorScheme ?? LocalColorScheme.current;
    const ty = typography ?? LocalTypography.current;
    const sh = shapes ?? LocalShapes.current;
    return (
      <CompositionLocalProvider
        values={[
          LocalColorScheme.provides(cs),
          LocalTypography.provides(ty),
          LocalShapes.provides(sh),
          LocalTextStyle.provides(ty.bodyLarge),
        ]}
      >
        {children}
      </CompositionLocalProvider>
    );
  },
  {
    colorScheme: { get: (): ColorScheme => LocalColorScheme.current },
    typography: { get: (): Typography => LocalTypography.current },
    shapes: { get: (): Shapes => LocalShapes.current },
  },
) as ((props: {
  colorScheme?: ColorScheme;
  typography?: Typography;
  shapes?: Shapes;
  children?: ReactNode;
}) => ReactNode) & {
  readonly colorScheme: ColorScheme;
  readonly typography: Typography;
  readonly shapes: Shapes;
};

// ---------------------------------------------------------------- Surface

export interface SurfaceProps {
  modifier?: ModifierImpl;
  shape?: Shape;
  color?: ComposeColor;
  contentColor?: ComposeColor;
  tonalElevation?: number;
  shadowElevation?: number;
  border?: { width: number; brush: ComposeColor };
  onClick?: () => void;
  enabled?: boolean;
  children?: ReactNode;
}

export function Surface({
  modifier = Modifier,
  shape = RoundedCornerShape(0),
  color,
  contentColor,
  shadowElevation = 0,
  border,
  onClick,
  enabled = true,
  children,
}: SurfaceProps): ReactNode {
  const scheme = MaterialTheme.colorScheme;
  const bg = color ?? scheme.surface;
  const fg = contentColor ?? contentColorFor(scheme, bg);
  let m = modifier;
  if (shadowElevation > 0) m = m.shadow(shadowElevation, shape, false);
  m = m.clip(shape).background(bg, shape);
  if (border) m = m.border(border.width, border.brush, shape);
  if (onClick) m = m.clickable(onClick, enabled);
  return (
    <CompositionLocalProvider values={[LocalContentColor.provides(fg.isSpecified ? fg : LocalContentColor.current)]}>
      <Box modifier={m} propagateMinConstraints>
        {children}
      </Box>
    </CompositionLocalProvider>
  );
}

// ---------------------------------------------------------------- Scaffold & app bars

export function Scaffold({
  modifier = Modifier,
  topBar,
  bottomBar,
  floatingActionButton,
  snackbarHost,
  containerColor,
  contentColor,
  children,
}: {
  modifier?: ModifierImpl;
  topBar?: () => ReactNode;
  bottomBar?: () => ReactNode;
  floatingActionButton?: () => ReactNode;
  snackbarHost?: () => ReactNode;
  floatingActionButtonPosition?: unknown;
  containerColor?: ComposeColor;
  contentColor?: ComposeColor;
  children: (padding: PaddingValues) => ReactNode;
}): ReactNode {
  const scheme = MaterialTheme.colorScheme;
  const bg = containerColor ?? scheme.background;
  return (
    <Surface modifier={modifier} color={bg} contentColor={contentColor ?? contentColorFor(scheme, bg)}>
      <Column modifier={Modifier.fillMaxSize()}>
        {topBar ? topBar() : null}
        <Box modifier={Modifier.weight(1).fillMaxWidth()}>{children(new PaddingValues(0, 0, 0, 0))}</Box>
        {bottomBar ? bottomBar() : null}
      </Column>
      {floatingActionButton ? (
        <Box modifier={Modifier.align(Alignment.BottomEnd).padding(16).navigationBarsPadding()}>
          {floatingActionButton()}
        </Box>
      ) : null}
      {snackbarHost ? <Box modifier={Modifier.align(Alignment.BottomCenter)}>{snackbarHost()}</Box> : null}
    </Surface>
  );
}

export interface TopAppBarColors {
  containerColor?: ComposeColor;
  titleContentColor?: ComposeColor;
  navigationIconContentColor?: ComposeColor;
  actionIconContentColor?: ComposeColor;
}

export const TopAppBarDefaults = {
  topAppBarColors: (p: TopAppBarColors = {}): TopAppBarColors => p,
  centerAlignedTopAppBarColors: (p: TopAppBarColors = {}): TopAppBarColors => p,
};

function AppBar({
  title,
  modifier = Modifier,
  navigationIcon,
  actions,
  colors = {},
  centered,
}: {
  title: () => ReactNode;
  modifier?: ModifierImpl;
  navigationIcon?: () => ReactNode;
  actions?: () => ReactNode;
  colors?: TopAppBarColors;
  centered: boolean;
}): ReactNode {
  const scheme = MaterialTheme.colorScheme;
  const typo = MaterialTheme.typography;
  const bg = colors.containerColor ?? scheme.surface;
  return (
    <Surface modifier={modifier.fillMaxWidth()} color={bg}>
      <Row
        modifier={Modifier.statusBarsPadding().fillMaxWidth().height(64).padding({ horizontal: 4 })}
        verticalAlignment={Alignment.CenterVertically}
      >
        <CompositionLocalProvider
          values={[LocalContentColor.provides(colors.navigationIconContentColor ?? scheme.onSurface)]}
        >
          {navigationIcon ? navigationIcon() : <Spacer modifier={Modifier.width(12)} />}
        </CompositionLocalProvider>
        <Box
          modifier={Modifier.weight(1).padding({ horizontal: 12 })}
          contentAlignment={centered ? Alignment.Center : Alignment.CenterStart}
        >
          <CompositionLocalProvider
            values={[
              LocalContentColor.provides(colors.titleContentColor ?? scheme.onSurface),
              LocalTextStyle.provides(typo.titleLarge),
            ]}
          >
            {title()}
          </CompositionLocalProvider>
        </Box>
        <CompositionLocalProvider
          values={[LocalContentColor.provides(colors.actionIconContentColor ?? scheme.onSurfaceVariant)]}
        >
          <Row verticalAlignment={Alignment.CenterVertically}>{actions ? actions() : null}</Row>
        </CompositionLocalProvider>
      </Row>
    </Surface>
  );
}

export function TopAppBar(props: {
  title: () => ReactNode;
  modifier?: ModifierImpl;
  navigationIcon?: () => ReactNode;
  actions?: () => ReactNode;
  colors?: TopAppBarColors;
  scrollBehavior?: unknown;
}): ReactNode {
  return <AppBar {...props} centered={false} />;
}

export function CenterAlignedTopAppBar(props: {
  title: () => ReactNode;
  modifier?: ModifierImpl;
  navigationIcon?: () => ReactNode;
  actions?: () => ReactNode;
  colors?: TopAppBarColors;
  scrollBehavior?: unknown;
}): ReactNode {
  return <AppBar {...props} centered />;
}

// ---------------------------------------------------------------- Buttons

export interface ButtonColors {
  containerColor?: ComposeColor;
  contentColor?: ComposeColor;
  disabledContainerColor?: ComposeColor;
  disabledContentColor?: ComposeColor;
}

export const ButtonDefaults = {
  buttonColors: (p: ButtonColors = {}): ButtonColors => p,
  elevatedButtonColors: (p: ButtonColors = {}): ButtonColors => p,
  filledTonalButtonColors: (p: ButtonColors = {}): ButtonColors => p,
  outlinedButtonColors: (p: ButtonColors = {}): ButtonColors => p,
  textButtonColors: (p: ButtonColors = {}): ButtonColors => p,
  ContentPadding: paddingValues({ horizontal: 24, vertical: 8 }),
  TextButtonContentPadding: paddingValues({ horizontal: 12, vertical: 8 }),
  IconSize: 18,
  IconSpacing: 8,
};

type ButtonKind = 'filled' | 'elevated' | 'tonal' | 'outlined' | 'text';

export interface ButtonProps {
  onClick: () => void;
  modifier?: ModifierImpl;
  enabled?: boolean;
  shape?: Shape;
  colors?: ButtonColors;
  contentPadding?: PaddingValues;
  border?: { width: number; brush: ComposeColor } | null;
  elevation?: unknown;
  children?: ReactNode;
}

function BaseButton({
  kind,
  onClick,
  modifier = Modifier,
  enabled = true,
  shape = CircleShape,
  colors = {},
  contentPadding,
  border,
  children,
}: ButtonProps & { kind: ButtonKind }): ReactNode {
  const s = MaterialTheme.colorScheme;
  const defaults: Record<ButtonKind, { bg: ComposeColor; fg: ComposeColor }> = {
    filled: { bg: s.primary, fg: s.onPrimary },
    elevated: { bg: s.surfaceContainerLow, fg: s.primary },
    tonal: { bg: s.secondaryContainer, fg: s.onSecondaryContainer },
    outlined: { bg: Color.Transparent, fg: s.primary },
    text: { bg: Color.Transparent, fg: s.primary },
  };
  const d = defaults[kind];
  const bg = enabled
    ? (colors.containerColor ?? d.bg)
    : (colors.disabledContainerColor ??
      (kind === 'text' || kind === 'outlined' ? Color.Transparent : s.onSurface.copy({ alpha: 0.12 })));
  const fg = enabled
    ? (colors.contentColor ?? d.fg)
    : (colors.disabledContentColor ?? s.onSurface.copy({ alpha: 0.38 }));
  const padding =
    contentPadding ?? (kind === 'text' ? ButtonDefaults.TextButtonContentPadding : ButtonDefaults.ContentPadding);
  const b = border === undefined ? (kind === 'outlined' ? { width: 1, brush: s.outline } : null) : border;
  return (
    <Surface
      modifier={modifier
        .sizeIn({ minWidth: 58, minHeight: 40 })
        .then(kind === 'elevated' ? Modifier.shadow(1, shape, false) : Modifier)}
      shape={shape}
      color={bg}
      contentColor={fg}
      border={b ?? undefined}
      onClick={onClick}
      enabled={enabled}
    >
      <CompositionLocalProvider values={[LocalTextStyle.provides(MaterialTheme.typography.labelLarge)]}>
        <Row
          modifier={Modifier.defaultMinSize(58, 40).padding(padding)}
          horizontalArrangement={Arrangement.Center}
          verticalAlignment={Alignment.CenterVertically}
        >
          {children}
        </Row>
      </CompositionLocalProvider>
    </Surface>
  );
}

export const Button = (p: ButtonProps) => <BaseButton {...p} kind="filled" />;
export const ElevatedButton = (p: ButtonProps) => <BaseButton {...p} kind="elevated" />;
export const FilledTonalButton = (p: ButtonProps) => <BaseButton {...p} kind="tonal" />;
export const OutlinedButton = (p: ButtonProps) => <BaseButton {...p} kind="outlined" />;
export const TextButton = (p: ButtonProps) => <BaseButton {...p} kind="text" />;

export interface IconButtonColors {
  containerColor?: ComposeColor;
  contentColor?: ComposeColor;
}

export const IconButtonDefaults = {
  iconButtonColors: (p: IconButtonColors = {}): IconButtonColors => p,
  filledIconButtonColors: (p: IconButtonColors = {}): IconButtonColors => p,
  outlinedIconButtonColors: (p: IconButtonColors = {}): IconButtonColors => p,
  /** `IconButtonDefaults.outlinedIconButtonBorder(enabled)` */
  outlinedIconButtonBorder(enabled: boolean): BorderStroke {
    const c = MaterialTheme.colorScheme.outline;
    return new BorderStroke(1, enabled ? c : c.copy({ alpha: 0.12 }));
  },
};

export function IconButton({
  onClick,
  modifier = Modifier,
  enabled = true,
  colors = {},
  children,
}: {
  onClick: () => void;
  modifier?: ModifierImpl;
  enabled?: boolean;
  colors?: IconButtonColors;
  children?: ReactNode;
}): ReactNode {
  const fg = colors.contentColor ?? LocalContentColor.current;
  let m = modifier.size(48).clip(CircleShape);
  if (colors.containerColor) m = m.background(colors.containerColor, CircleShape);
  m = m.clickable(onClick, enabled);
  return (
    <CompositionLocalProvider values={[LocalContentColor.provides(enabled ? fg : fg.copy({ alpha: 0.38 }))]}>
      <Box modifier={m} contentAlignment={Alignment.Center}>
        {children}
      </Box>
    </CompositionLocalProvider>
  );
}

export function OutlinedIconButton(props: {
  onClick: () => void;
  modifier?: ModifierImpl;
  enabled?: boolean;
  colors?: IconButtonColors;
  border?: { width: number; brush: ComposeColor | Brush };
  shape?: Shape;
  children?: ReactNode;
}): ReactNode {
  const s = MaterialTheme.colorScheme;
  const shape = props.shape ?? CircleShape;
  return (
    <IconButton
      {...props}
      modifier={(props.modifier ?? Modifier).border(props.border?.width ?? 1, props.border?.brush ?? s.outline, shape)}
    >
      {props.children}
    </IconButton>
  );
}

export function FloatingActionButton({
  onClick,
  modifier = Modifier,
  shape = RoundedCornerShape(16),
  containerColor,
  contentColor,
  children,
}: {
  onClick: () => void;
  modifier?: ModifierImpl;
  shape?: Shape;
  containerColor?: ComposeColor;
  contentColor?: ComposeColor;
  elevation?: unknown;
  children?: ReactNode;
}): ReactNode {
  const s = MaterialTheme.colorScheme;
  const bg = containerColor ?? s.primaryContainer;
  return (
    <Surface
      modifier={modifier.shadow(6, shape, false)}
      shape={shape}
      color={bg}
      contentColor={contentColor ?? contentColorFor(s, bg)}
      onClick={onClick}
    >
      <Box modifier={Modifier.defaultMinSize(56, 56)} contentAlignment={Alignment.Center}>
        {children}
      </Box>
    </Surface>
  );
}

// ---------------------------------------------------------------- Cards

export interface CardColors {
  containerColor?: ComposeColor;
  contentColor?: ComposeColor;
}

export const CardDefaults = {
  cardColors: (p: CardColors = {}): CardColors => p,
  elevatedCardColors: (p: CardColors = {}): CardColors => p,
  outlinedCardColors: (p: CardColors = {}): CardColors => p,
  cardElevation: (_p: { defaultElevation?: number } = {}) => _p,
  shape: RoundedCornerShape(12),
};

interface CardProps {
  modifier?: ModifierImpl;
  shape?: Shape;
  colors?: CardColors;
  elevation?: { defaultElevation?: number };
  border?: { width: number; brush: ComposeColor };
  onClick?: () => void;
  enabled?: boolean;
  children?: ReactNode;
}

function BaseCard({
  kind,
  modifier = Modifier,
  shape = CardDefaults.shape,
  colors = {},
  elevation,
  border,
  onClick,
  enabled,
  children,
}: CardProps & { kind: 'filled' | 'elevated' | 'outlined' }): ReactNode {
  const s = MaterialTheme.colorScheme;
  const bg =
    colors.containerColor ??
    (kind === 'filled' ? s.surfaceContainerHighest : kind === 'elevated' ? s.surfaceContainerLow : s.surface);
  const b = border ?? (kind === 'outlined' ? { width: 1, brush: s.outlineVariant } : undefined);
  const shadow = elevation?.defaultElevation ?? (kind === 'elevated' ? 1 : 0);
  return (
    <Surface
      modifier={modifier}
      shape={shape}
      color={bg}
      contentColor={colors.contentColor ?? contentColorFor(s, bg)}
      shadowElevation={shadow}
      border={b}
      onClick={onClick}
      enabled={enabled}
    >
      <Column>{children}</Column>
    </Surface>
  );
}

export const Card = (p: CardProps) => <BaseCard {...p} kind="filled" />;
export const ElevatedCard = (p: CardProps) => <BaseCard {...p} kind="elevated" />;
export const OutlinedCard = (p: CardProps) => <BaseCard {...p} kind="outlined" />;

// ---------------------------------------------------------------- selection controls

export const SwitchDefaults = {
  colors: (
    p: {
      checkedThumbColor?: ComposeColor;
      checkedTrackColor?: ComposeColor;
      uncheckedThumbColor?: ComposeColor;
      uncheckedTrackColor?: ComposeColor;
    } = {},
  ) => p,
};

export function Switch({
  checked,
  onCheckedChange,
  modifier = Modifier,
  enabled = true,
  colors = {},
}: {
  checked: boolean;
  onCheckedChange: ((v: boolean) => void) | null;
  modifier?: ModifierImpl;
  enabled?: boolean;
  colors?: ReturnType<typeof SwitchDefaults.colors>;
}): ReactNode {
  const s = MaterialTheme.colorScheme;
  return (
    <Box modifier={modifier}>
      <RNSwitch
        value={checked}
        disabled={!enabled || !onCheckedChange}
        onValueChange={(v) => onCheckedChange?.(v)}
        thumbColor={(checked
          ? (colors.checkedThumbColor ?? s.onPrimary)
          : (colors.uncheckedThumbColor ?? s.outline)
        ).toRN()}
        trackColor={{
          true: (colors.checkedTrackColor ?? s.primary).toRN(),
          false: (colors.uncheckedTrackColor ?? s.surfaceContainerHighest).toRN(),
        }}
      />
    </Box>
  );
}

export function Checkbox({
  checked,
  onCheckedChange,
  modifier = Modifier,
  enabled = true,
}: {
  checked: boolean;
  onCheckedChange: ((v: boolean) => void) | null;
  modifier?: ModifierImpl;
  enabled?: boolean;
}): ReactNode {
  const s = MaterialTheme.colorScheme;
  const color = checked ? s.primary : s.onSurfaceVariant;
  return (
    <Box
      modifier={modifier
        .size(48)
        .clip(CircleShape)
        .clickable(() => onCheckedChange?.(!checked), enabled && !!onCheckedChange)}
      contentAlignment={Alignment.Center}
    >
      <Box
        modifier={Modifier.size(18)
          .clip(RoundedCornerShape(2))
          .background(checked ? color : Color.Transparent)
          .border(2, color, RoundedCornerShape(2))}
        contentAlignment={Alignment.Center}
      >
        {checked ? <Text text="✓" color={s.onPrimary} fontSize={13} fontWeight={FontWeight.Bold} /> : null}
      </Box>
    </Box>
  );
}

export function RadioButton({
  selected,
  onClick,
  modifier = Modifier,
  enabled = true,
}: {
  selected: boolean;
  onClick: (() => void) | null;
  modifier?: ModifierImpl;
  enabled?: boolean;
}): ReactNode {
  const s = MaterialTheme.colorScheme;
  const color = selected ? s.primary : s.onSurfaceVariant;
  return (
    <Box
      modifier={modifier
        .size(48)
        .clip(CircleShape)
        .clickable(() => onClick?.(), enabled && !!onClick)}
      contentAlignment={Alignment.Center}
    >
      <Box modifier={Modifier.size(20).border(2, color, CircleShape)} contentAlignment={Alignment.Center}>
        {selected ? <Box modifier={Modifier.size(10).background(color, CircleShape)} /> : null}
      </Box>
    </Box>
  );
}

// ---------------------------------------------------------------- dividers & progress

export function HorizontalDivider({
  modifier = Modifier,
  thickness = 1,
  color,
}: {
  modifier?: ModifierImpl;
  thickness?: number;
  color?: ComposeColor;
}): ReactNode {
  const c2 = color ?? MaterialTheme.colorScheme.outlineVariant;
  return <Box modifier={modifier.fillMaxWidth().height(thickness).background(c2)} />;
}

export const Divider = HorizontalDivider;

export function VerticalDivider({
  modifier = Modifier,
  thickness = 1,
  color,
}: {
  modifier?: ModifierImpl;
  thickness?: number;
  color?: ComposeColor;
}): ReactNode {
  const c2 = color ?? MaterialTheme.colorScheme.outlineVariant;
  return <Box modifier={modifier.fillMaxHeight().width(thickness).background(c2)} />;
}

export function CircularProgressIndicator({
  modifier = Modifier,
  color,
}: {
  modifier?: ModifierImpl;
  color?: ComposeColor;
  strokeWidth?: number;
  progress?: number;
}): ReactNode {
  const c2 = color ?? MaterialTheme.colorScheme.primary;
  return (
    <Box modifier={modifier} contentAlignment={Alignment.Center}>
      <ActivityIndicator color={c2.toRN()} size="large" />
    </Box>
  );
}

export function LinearProgressIndicator({
  progress,
  modifier = Modifier,
  color,
  trackColor,
}: {
  progress?: number | (() => number);
  modifier?: ModifierImpl;
  color?: ComposeColor;
  trackColor?: ComposeColor;
}): ReactNode {
  const s = MaterialTheme.colorScheme;
  const p = typeof progress === 'function' ? progress() : (progress ?? 0.3);
  return (
    <Box
      modifier={modifier
        .fillMaxWidth()
        .height(4)
        .clip(RoundedCornerShape(2))
        .background(trackColor ?? s.surfaceContainerHighest)}
    >
      <Box
        modifier={Modifier.fillMaxWidth(Math.max(0.0001, Math.min(1, p)))
          .height(4)
          .background(color ?? s.primary)}
      />
    </Box>
  );
}

// ---------------------------------------------------------------- ListItem

export const ListItemDefaults = {
  colors: (p: { containerColor?: ComposeColor; headlineColor?: ComposeColor; supportingColor?: ComposeColor } = {}) =>
    p,
};

export function ListItem({
  headlineContent,
  modifier = Modifier,
  overlineContent,
  supportingContent,
  leadingContent,
  trailingContent,
  colors = {},
}: {
  headlineContent: () => ReactNode;
  modifier?: ModifierImpl;
  overlineContent?: () => ReactNode;
  supportingContent?: () => ReactNode;
  leadingContent?: () => ReactNode;
  trailingContent?: () => ReactNode;
  colors?: ReturnType<typeof ListItemDefaults.colors>;
}): ReactNode {
  const s = MaterialTheme.colorScheme;
  const t = MaterialTheme.typography;
  return (
    <Surface modifier={modifier} color={colors.containerColor ?? s.surface}>
      <Row
        modifier={Modifier.fillMaxWidth().padding({ horizontal: 16, vertical: 8 }).heightIn(56)}
        verticalAlignment={Alignment.CenterVertically}
      >
        {leadingContent ? (
          <>
            {leadingContent()}
            <Spacer modifier={Modifier.width(16)} />
          </>
        ) : null}
        <Column modifier={Modifier.weight(1)}>
          {overlineContent ? (
            <CompositionLocalProvider
              values={[LocalTextStyle.provides(t.labelSmall), LocalContentColor.provides(s.onSurfaceVariant)]}
            >
              {overlineContent()}
            </CompositionLocalProvider>
          ) : null}
          <CompositionLocalProvider
            values={[
              LocalTextStyle.provides(t.bodyLarge),
              LocalContentColor.provides(colors.headlineColor ?? s.onSurface),
            ]}
          >
            {headlineContent()}
          </CompositionLocalProvider>
          {supportingContent ? (
            <CompositionLocalProvider
              values={[
                LocalTextStyle.provides(t.bodyMedium),
                LocalContentColor.provides(colors.supportingColor ?? s.onSurfaceVariant),
              ]}
            >
              {supportingContent()}
            </CompositionLocalProvider>
          ) : null}
        </Column>
        {trailingContent ? (
          <>
            <Spacer modifier={Modifier.width(16)} />
            {trailingContent()}
          </>
        ) : null}
      </Row>
    </Surface>
  );
}

// ---------------------------------------------------------------- TextField

export function TextField({
  label,
  placeholder,
  modifier = Modifier,
  ...rest
}: BasicTextFieldProps & { label?: () => ReactNode; placeholder?: string | (() => ReactNode) }): ReactNode {
  const s = MaterialTheme.colorScheme;
  return (
    <Column
      modifier={modifier.clip(RoundedCornerShape({ topStart: 4, topEnd: 4 })).background(s.surfaceContainerHighest)}
    >
      {label ? (
        <Box modifier={Modifier.padding({ start: 16, top: 8, end: 16 })}>
          <CompositionLocalProvider
            values={[
              LocalTextStyle.provides(MaterialTheme.typography.bodySmall),
              LocalContentColor.provides(s.onSurfaceVariant),
            ]}
          >
            {label()}
          </CompositionLocalProvider>
        </Box>
      ) : null}
      <BasicTextField
        {...rest}
        placeholder={typeof placeholder === 'string' ? placeholder : undefined}
        placeholderColor={s.onSurfaceVariant.toRN()}
        modifier={Modifier.fillMaxWidth().padding({ horizontal: 16, vertical: 12 })}
        textStyle={(rest.textStyle ?? MaterialTheme.typography.bodyLarge).copy({ color: s.onSurface })}
      />
      <Box modifier={Modifier.fillMaxWidth().height(1).background(s.onSurfaceVariant)} />
    </Column>
  );
}

export const OutlinedTextField = TextField;

// ---------------------------------------------------------------- AlertDialog

export function AlertDialog({
  onDismissRequest,
  confirmButton,
  dismissButton,
  icon,
  title,
  text,
  modifier = Modifier,
  containerColor,
}: {
  onDismissRequest: () => void;
  confirmButton: () => ReactNode;
  dismissButton?: () => ReactNode;
  icon?: () => ReactNode;
  title?: () => ReactNode;
  text?: () => ReactNode;
  modifier?: ModifierImpl;
  containerColor?: ComposeColor;
}): ReactNode {
  const s = MaterialTheme.colorScheme;
  const t = MaterialTheme.typography;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onDismissRequest} statusBarTranslucent>
      <Pressable
        style={{
          flex: 1,
          backgroundColor: s.scrim.copy({ alpha: 0.32 }).toRN(),
          justifyContent: 'center',
          alignItems: 'center',
          padding: 24,
        }}
        onPress={onDismissRequest}
      >
        <Pressable onPress={() => undefined} style={{ width: '100%', maxWidth: 560 }}>
          <Surface
            modifier={modifier.fillMaxWidth()}
            shape={RoundedCornerShape(28)}
            color={containerColor ?? s.surfaceContainerHigh}
          >
            <Column modifier={Modifier.padding(24)}>
              {icon ? (
                <Box modifier={Modifier.fillMaxWidth().padding({ bottom: 16 })} contentAlignment={Alignment.Center}>
                  <CompositionLocalProvider values={[LocalContentColor.provides(s.secondary)]}>
                    {icon()}
                  </CompositionLocalProvider>
                </Box>
              ) : null}
              {title ? (
                <Box
                  modifier={Modifier.padding({ bottom: 16 }).align(
                    icon ? Alignment.CenterHorizontally : Alignment.Start,
                  )}
                >
                  <CompositionLocalProvider
                    values={[LocalTextStyle.provides(t.headlineSmall), LocalContentColor.provides(s.onSurface)]}
                  >
                    {title()}
                  </CompositionLocalProvider>
                </Box>
              ) : null}
              {text ? (
                <Box modifier={Modifier.padding({ bottom: 24 })}>
                  <CompositionLocalProvider
                    values={[LocalTextStyle.provides(t.bodyMedium), LocalContentColor.provides(s.onSurfaceVariant)]}
                  >
                    {text()}
                  </CompositionLocalProvider>
                </Box>
              ) : null}
              <Row modifier={Modifier.align(Alignment.End)} horizontalArrangement={Arrangement.spacedBy(8)}>
                {dismissButton ? dismissButton() : null}
                {confirmButton()}
              </Row>
            </Column>
          </Surface>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ---------------------------------------------------------------- Date / time pickers (native dialogs)

export class DatePickerState {
  private readonly selected = mutableStateOf<number | null>(null);

  constructor(initialSelectedDateMillis: number | null) {
    this.selected.value = initialSelectedDateMillis;
  }

  get selectedDateMillis(): number | null {
    return this.selected.value;
  }

  set selectedDateMillis(v: number | null) {
    this.selected.value = v;
  }
}

export function rememberDatePickerState(p: { initialSelectedDateMillis?: number | null } = {}): DatePickerState {
  return remember(() => new DatePickerState(p.initialSelectedDateMillis ?? null));
}

export class TimePickerState {
  private readonly h = mutableStateOf(0);
  private readonly m = mutableStateOf(0);

  constructor(
    initialHour: number,
    initialMinute: number,
    readonly is24hour: boolean,
  ) {
    this.h.value = initialHour;
    this.m.value = initialMinute;
  }

  get hour(): number {
    return this.h.value;
  }

  set hour(v: number) {
    this.h.value = v;
  }

  get minute(): number {
    return this.m.value;
  }

  set minute(v: number) {
    this.m.value = v;
  }
}

export function rememberTimePickerState(
  p: { initialHour?: number; initialMinute?: number; is24Hour?: boolean } = {},
): TimePickerState {
  return remember(() => new TimePickerState(p.initialHour ?? 0, p.initialMinute ?? 0, p.is24Hour ?? true));
}

export const DatePickerDefaults = { colors: (p: object = {}) => p };
export const TimePickerDefaults = { colors: (p: object = {}) => p };

/**
 * `DatePickerDialog(onDismissRequest, confirmButton) { DatePicker(state) }` — shows the native Android date dialog;
 * picking a date updates the state and invokes the confirm button's click, cancel invokes onDismissRequest.
 */
export function DatePickerDialog({
  onDismissRequest,
  onConfirm,
  state,
}: {
  onDismissRequest: () => void;
  /** called after the native dialog sets `state.selectedDateMillis` */
  onConfirm: () => void;
  state: DatePickerState;
  confirmButton?: () => ReactNode;
  dismissButton?: () => ReactNode;
  children?: ReactNode;
}): ReactNode {
  const [open] = useState(true);
  if (!open) return null;
  return (
    <DateTimePicker
      value={new Date(state.selectedDateMillis ?? Date.now())}
      mode="date"
      timeZoneName="UTC"
      onChange={(e: DateTimePickerEvent, date?: Date) => {
        if (e.type === 'set' && date) {
          state.selectedDateMillis = date.getTime();
          onConfirm();
        } else onDismissRequest();
      }}
    />
  );
}

export function DatePicker(_p: {
  state: DatePickerState;
  modifier?: ModifierImpl;
  showModeToggle?: boolean;
}): ReactNode {
  return null;
}

/** Native time dialog bound to a `TimePickerState`. */
export function TimePickerDialog({
  state,
  onConfirm,
  onDismissRequest,
}: {
  state: TimePickerState;
  onConfirm: () => void;
  onDismissRequest: () => void;
}): ReactNode {
  const d = new Date();
  d.setHours(state.hour, state.minute, 0, 0);
  return (
    <DateTimePicker
      value={d}
      mode="time"
      is24Hour={state.is24hour}
      onChange={(e: DateTimePickerEvent, date?: Date) => {
        if (e.type === 'set' && date) {
          state.hour = date.getHours();
          state.minute = date.getMinutes();
          onConfirm();
        } else onDismissRequest();
      }}
    />
  );
}

export function TimePicker(_p: { state: TimePickerState; modifier?: ModifierImpl; colors?: object }): ReactNode {
  return null;
}

// re-exports commonly imported alongside material3
export { Icon, Text, View };
export type { ImageVector };
