/**
 * Compose text: Text, TextStyle, FontWeight, FontFamily, AnnotatedString, …
 *
 *   Text(text = "x", style = UI.typo.b1.style(color = …), modifier = …)
 *   -> <Text text="x" style={UI.typo.b1.style({ color: … })} modifier={…} />
 *   TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold) -> TextStyle({ fontSize: 16, fontWeight: FontWeight.Bold })
 *   style.copy(color = c)                                    -> style.copy({ color: c })
 *   buildAnnotatedString { append("a"); withStyle(SpanStyle(color = c)) { append("b") } }
 *   -> buildAnnotatedString((b) => { b.append('a'); b.withStyle(SpanStyle({ color: c }), () => b.append('b')); })
 */
import React, { type ReactNode } from 'react';
import { Text as RNText, type TextStyle as RNTextStyle } from 'react-native';
import { compositionLocalOf } from './compositionLocal';
import { Color, type ComposeColor, type TextUnit } from './ui/graphics';
import { Modifier, type ModifierImpl } from './ui/Modifier';
import { ModifiedView } from './ui/ModifiedView';

// ---------------------------------------------------------------- fonts

export class FontWeight {
  private constructor(readonly weight: number) {}

  static readonly Thin = new FontWeight(100);
  static readonly ExtraLight = new FontWeight(200);
  static readonly Light = new FontWeight(300);
  static readonly Normal = new FontWeight(400);
  static readonly Medium = new FontWeight(500);
  static readonly SemiBold = new FontWeight(600);
  static readonly Bold = new FontWeight(700);
  static readonly ExtraBold = new FontWeight(800);
  static readonly Black = new FontWeight(900);

  static of(weight: number): FontWeight {
    return new FontWeight(weight);
  }

  equals(o: unknown): boolean {
    return o instanceof FontWeight && o.weight === this.weight;
  }
}

export enum FontStyle {
  Normal = 'normal',
  Italic = 'italic',
}

export interface Font {
  readonly name: string;
  readonly weight: FontWeight;
  readonly style: FontStyle;
}

/** `Font(R.font.raleway_bold, FontWeight.Bold)` */
export function Font(name: string, weight: FontWeight = FontWeight.Normal, style: FontStyle = FontStyle.Normal): Font {
  return { name, weight, style };
}

export class FontFamilyImpl {
  constructor(
    readonly fonts: readonly Font[],
    /** ascent / unitsPerEm, used for BaselineShift */
    readonly ascentRatio = 0.93,
  ) {}

  /** Android's font matching: exact weight, else nearest (prefer heavier above 400, lighter below). */
  resolve(weight: FontWeight, style: FontStyle): string | undefined {
    const candidates = this.fonts.filter((f) => f.style === style);
    const pool = candidates.length > 0 ? candidates : this.fonts;
    if (pool.length === 0) return undefined;
    const exact = pool.find((f) => f.weight.weight === weight.weight);
    if (exact) return exact.name;
    return pool
      .slice()
      .sort((a, b) => Math.abs(a.weight.weight - weight.weight) - Math.abs(b.weight.weight - weight.weight))[0].name;
  }
}

export type FontFamily = FontFamilyImpl;

/** `FontFamily(Font(…), Font(…))` */
export const FontFamily = Object.assign(
  (...fonts: Font[]): FontFamilyImpl => {
    const isRaleway = fonts.some((f) => f.name.startsWith('raleway'));
    const isOpenSans = fonts.some((f) => f.name.startsWith('opensans'));
    return new FontFamilyImpl(fonts, isRaleway ? 0.94 : isOpenSans ? 1.0688 : 0.93);
  },
  {
    Default: new FontFamilyImpl([]),
    SansSerif: new FontFamilyImpl([]),
    Serif: new FontFamilyImpl([]),
    Monospace: new FontFamilyImpl([Font('monospace')]),
  },
);

export enum TextAlign {
  Left = 'Left',
  Right = 'Right',
  Center = 'Center',
  Justify = 'Justify',
  Start = 'Start',
  End = 'End',
}

/** Compose `TextAlign` → RN `textAlign` (LTR only: Start = left, End = right). */
const RN_TEXT_ALIGN: Record<TextAlign, NonNullable<RNTextStyle['textAlign']>> = {
  [TextAlign.Left]: 'left',
  [TextAlign.Right]: 'right',
  [TextAlign.Center]: 'center',
  [TextAlign.Justify]: 'justify',
  [TextAlign.Start]: 'left',
  [TextAlign.End]: 'right',
};

export enum TextOverflow {
  Clip = 'clip',
  Ellipsis = 'tail',
  Visible = 'visible',
}

export enum TextDecoration {
  None = 'none',
  Underline = 'underline',
  LineThrough = 'line-through',
}

/** `BaselineShift(multiplier)` — raises glyphs by `multiplier * ascent` (Compose span semantics). */
export class BaselineShift {
  constructor(readonly multiplier: number) {}

  static readonly None = new BaselineShift(0);
  static readonly Superscript = new BaselineShift(0.5);
  static readonly Subscript = new BaselineShift(-0.5);
}

// ---------------------------------------------------------------- TextStyle

export interface TextStyleSpec {
  color?: ComposeColor;
  fontSize?: TextUnit;
  fontWeight?: FontWeight;
  fontStyle?: FontStyle;
  fontFamily?: FontFamilyImpl;
  letterSpacing?: TextUnit;
  lineHeight?: TextUnit;
  textAlign?: TextAlign;
  textDecoration?: TextDecoration;
  baselineShift?: BaselineShift;
  background?: ComposeColor;
}

export class TextStyle implements TextStyleSpec {
  readonly color?: ComposeColor;
  readonly fontSize?: TextUnit;
  readonly fontWeight?: FontWeight;
  readonly fontStyle?: FontStyle;
  readonly fontFamily?: FontFamilyImpl;
  readonly letterSpacing?: TextUnit;
  readonly lineHeight?: TextUnit;
  readonly textAlign?: TextAlign;
  readonly textDecoration?: TextDecoration;
  readonly baselineShift?: BaselineShift;
  readonly background?: ComposeColor;

  constructor(spec: TextStyleSpec = {}) {
    Object.assign(this, stripUndefined(spec));
  }

  copy(spec: TextStyleSpec): TextStyle {
    return new TextStyle({ ...this, ...stripUndefined(spec) });
  }

  /** `merge(other)` — `other`'s specified values win. */
  merge(other?: TextStyleSpec | null): TextStyle {
    if (!other) return this;
    return new TextStyle({ ...this, ...stripUndefined(other) });
  }

  plus(other: TextStyleSpec): TextStyle {
    return this.merge(other);
  }

  static readonly Default = new TextStyle();

  /** React Native style */
  toRN(): RNTextStyle {
    const s: { -readonly [K in keyof RNTextStyle]: RNTextStyle[K] } = { includeFontPadding: false };
    if (this.color && this.color.isSpecified) s.color = this.color.toRN();
    if (this.fontSize != null && !Number.isNaN(this.fontSize)) s.fontSize = this.fontSize;
    const weight = this.fontWeight ?? FontWeight.Normal;
    const fontStyle = this.fontStyle ?? FontStyle.Normal;
    const family = this.fontFamily?.resolve(weight, fontStyle);
    if (family) {
      s.fontFamily = family;
    } else {
      s.fontWeight = String(weight.weight) as RNTextStyle['fontWeight'];
      if (fontStyle === FontStyle.Italic) s.fontStyle = 'italic';
    }
    if (this.letterSpacing != null && !Number.isNaN(this.letterSpacing)) s.letterSpacing = this.letterSpacing;
    if (this.lineHeight != null && !Number.isNaN(this.lineHeight)) s.lineHeight = this.lineHeight;
    if (this.textAlign) s.textAlign = RN_TEXT_ALIGN[this.textAlign];
    if (this.textDecoration && this.textDecoration !== TextDecoration.None) s.textDecorationLine = this.textDecoration;
    if (this.background) s.backgroundColor = this.background.toRN();
    if (this.baselineShift && this.baselineShift.multiplier !== 0 && s.fontSize) {
      const ascent = this.fontFamily?.ascentRatio ?? 0.93;
      s.transform = [{ translateY: -this.baselineShift.multiplier * ascent * (s.fontSize as number) }];
    }
    return s;
  }
}

function stripUndefined<T extends object>(o: T): Partial<T> {
  const out: Partial<T> = {};
  for (const k of Object.keys(o) as (keyof T)[]) if (o[k] !== undefined) out[k] = o[k];
  return out;
}

/** `TextStyle(...)` call style */
export function textStyle(spec: TextStyleSpec): TextStyle {
  return new TextStyle(spec);
}

export const LocalTextStyle = compositionLocalOf<TextStyle>(() => TextStyle.Default);
export const LocalContentColor = compositionLocalOf<ComposeColor>(() => Color.Black);

// ---------------------------------------------------------------- AnnotatedString

export class SpanStyle {
  constructor(readonly spec: TextStyleSpec) {}
}

/** `SpanStyle(color = …, fontWeight = …)` */
export function spanStyle(spec: TextStyleSpec): SpanStyle {
  return new SpanStyle(spec);
}

interface Span {
  text: string;
  style?: TextStyleSpec;
  tag?: { tag: string; annotation: string };
}

export class AnnotatedString {
  constructor(readonly spans: readonly Span[]) {}

  get text(): string {
    return this.spans.map((s) => s.text).join('');
  }

  get length(): number {
    return this.text.length;
  }

  toString(): string {
    return this.text;
  }

  getStringAnnotations(tag: string, start: number, end: number): { item: string; start: number; end: number }[] {
    const out: { item: string; start: number; end: number }[] = [];
    let offset = 0;
    for (const s of this.spans) {
      const sStart = offset;
      const sEnd = offset + s.text.length;
      if (s.tag && s.tag.tag === tag && sStart <= end && sEnd >= start)
        out.push({ item: s.tag.annotation, start: sStart, end: sEnd });
      offset = sEnd;
    }
    return out;
  }
}

export class AnnotatedStringBuilder {
  private readonly spans: Span[] = [];
  private readonly styleStack: TextStyleSpec[] = [];
  private readonly tagStack: { tag: string; annotation: string }[] = [];

  append(text: string | AnnotatedString): void {
    if (text instanceof AnnotatedString) {
      for (const s of text.spans) this.spans.push({ ...s, style: { ...this.currentStyle(), ...s.style } });
      return;
    }
    this.spans.push({ text, style: this.currentStyle(), tag: this.tagStack[this.tagStack.length - 1] });
  }

  withStyle(style: SpanStyle, block: () => void): void {
    this.styleStack.push(style.spec);
    try {
      block();
    } finally {
      this.styleStack.pop();
    }
  }

  pushStyle(style: SpanStyle): void {
    this.styleStack.push(style.spec);
  }

  pop(): void {
    if (this.tagStack.length > 0) this.tagStack.pop();
    else this.styleStack.pop();
  }

  pushStringAnnotation(tag: string, annotation: string): void {
    this.tagStack.push({ tag, annotation });
  }

  toAnnotatedString(): AnnotatedString {
    return new AnnotatedString(this.spans);
  }

  private currentStyle(): TextStyleSpec | undefined {
    if (this.styleStack.length === 0) return undefined;
    return Object.assign({}, ...this.styleStack);
  }
}

export function buildAnnotatedString(block: (b: AnnotatedStringBuilder) => void): AnnotatedString {
  const b = new AnnotatedStringBuilder();
  block(b);
  return b.toAnnotatedString();
}

// ---------------------------------------------------------------- Text

export interface TextProps extends TextStyleSpec {
  text: string | AnnotatedString;
  modifier?: ModifierImpl;
  style?: TextStyle;
  maxLines?: number;
  minLines?: number;
  overflow?: TextOverflow;
  softWrap?: boolean;
  onClick?: (offset: number) => void;
}

/**
 * Foundation/Material `Text`. Parameters override `style`, which overrides `LocalTextStyle`.
 * Default color comes from `LocalContentColor` like Material3.
 */
export function Text(props: TextProps): ReactNode {
  const { text, modifier = Modifier, style, maxLines, overflow, softWrap, onClick } = props;
  const local = LocalTextStyle.current;
  const contentColor = LocalContentColor.current;
  const merged = local.merge(style).merge({
    color: props.color,
    fontSize: props.fontSize,
    fontWeight: props.fontWeight,
    fontStyle: props.fontStyle,
    fontFamily: props.fontFamily,
    letterSpacing: props.letterSpacing,
    lineHeight: props.lineHeight,
    textAlign: props.textAlign,
    textDecoration: props.textDecoration,
    baselineShift: props.baselineShift,
  });
  const finalStyle = merged.color && merged.color.isSpecified ? merged : merged.copy({ color: contentColor });
  const rnStyle = finalStyle.toRN();
  const numberOfLines = softWrap === false ? 1 : maxLines != null && Number.isFinite(maxLines) ? maxLines : undefined;
  const ellipsizeMode =
    overflow === TextOverflow.Ellipsis ? 'tail' : overflow === TextOverflow.Clip ? 'clip' : undefined;

  const body =
    text instanceof AnnotatedString
      ? text.spans.map((s, i) => (
          <RNText key={i} style={s.style ? new TextStyle(s.style).toRN() : undefined}>
            {s.text}
          </RNText>
        ))
      : text;

  return (
    <ModifiedView
      modifier={modifier}
      leaf={() => (
        <RNText
          style={rnStyle}
          numberOfLines={numberOfLines}
          ellipsizeMode={ellipsizeMode}
          onPress={onClick ? () => onClick(0) : undefined}
        >
          {body}
        </RNText>
      )}
    />
  );
}

/** `ClickableText(text, onClick = { offset -> })` */
export function ClickableText(props: TextProps & { onClick: (offset: number) => void }): ReactNode {
  return <Text {...props} />;
}

/** `ProvideTextStyle(value) { }` */
export function ProvideTextStyle({ value, children }: { value: TextStyle; children?: ReactNode }): ReactNode {
  const merged = LocalTextStyle.current.merge(value);
  return <LocalTextStyle.context value={merged}>{children}</LocalTextStyle.context>;
}
