import { Theme } from '@ivy/base/legacy/Theme';
import { BaselineShift, Font, FontFamily, FontWeight, TextStyle } from '@ivy/compose/text';
import { RoundedCornerShape } from '@ivy/compose/ui/graphics';
import type { IvyDesign } from '@ivy/design/api/IvyDesign';
import type { IvyContext } from '@ivy/design/IvyContext';
import {
  Black,
  Gray,
  GrayOnLight,
  Green,
  GreenDark,
  GreenLight,
  IvyDark,
  IvyLight,
  MediumBlack,
  MediumWhite,
  Orange,
  OrangeDark,
  OrangeLight,
  Purple,
  Red,
  RedDark,
  RedLight,
  TrueBlack,
  White,
} from '@ivy/design/l0_system/Colors';
import type { IvyColors } from '@ivy/design/l0_system/IvyColors';
import { IvyShapes } from '@ivy/design/l0_system/IvyShapes';
import type { IvyTypography } from '@ivy/design/l0_system/IvyTypography';
import { R } from '@ivy/R';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export abstract class IvyWalletDesign implements IvyDesign {
  static readonly OPEN_SANS_BASELINE_SHIFT = 0.075;
  static readonly RALEWAY_BASELINE_SHIFT = 0.2;

  abstract context(): IvyContext;

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  typography(): IvyTypography {
    const openSans = FontFamily(
      Font(R.font.opensans_regular, FontWeight.Normal),
      Font(R.font.opensans_regular, FontWeight.Medium),
      Font(R.font.opensans_bold, FontWeight.Black),
      Font(R.font.opensans_semibold, FontWeight.SemiBold),
      Font(R.font.opensans_bold, FontWeight.Bold),
      Font(R.font.opensans_extrabold, FontWeight.ExtraBold),
    );

    const raleWay = FontFamily(
      Font(R.font.raleway_regular, FontWeight.Normal),
      Font(R.font.raleway_medium, FontWeight.Medium),
      Font(R.font.raleway_black, FontWeight.Black),
      Font(R.font.raleway_light, FontWeight.Light),
      Font(R.font.raleway_semibold, FontWeight.SemiBold),
      Font(R.font.raleway_bold, FontWeight.Bold),
      Font(R.font.raleway_extrabold, FontWeight.ExtraBold),
    );

    const h1 = 40;
    const h2 = 32;
    const b1 = 20;
    const b2 = 16;
    const c = 12;

    return {
      h1: new TextStyle({
        fontFamily: raleWay,
        fontWeight: FontWeight.Black,
        fontSize: h1,
        baselineShift: new BaselineShift(IvyWalletDesign.RALEWAY_BASELINE_SHIFT),
      }),
      h2: new TextStyle({
        fontFamily: raleWay,
        fontWeight: FontWeight.ExtraBold,
        fontSize: h2,
        baselineShift: new BaselineShift(IvyWalletDesign.RALEWAY_BASELINE_SHIFT),
      }),
      b1: new TextStyle({
        fontFamily: raleWay,
        fontWeight: FontWeight.Bold,
        fontSize: b1,
        baselineShift: new BaselineShift(IvyWalletDesign.RALEWAY_BASELINE_SHIFT),
      }),
      b2: new TextStyle({
        fontFamily: raleWay,
        fontWeight: FontWeight.Medium,
        fontSize: b2,
        baselineShift: new BaselineShift(IvyWalletDesign.RALEWAY_BASELINE_SHIFT),
      }),
      c: new TextStyle({
        fontFamily: raleWay,
        fontWeight: FontWeight.ExtraBold,
        fontSize: c,
        baselineShift: new BaselineShift(IvyWalletDesign.RALEWAY_BASELINE_SHIFT),
      }),

      nH1: new TextStyle({
        fontFamily: openSans,
        fontWeight: FontWeight.Bold,
        fontSize: h1,
        baselineShift: new BaselineShift(IvyWalletDesign.OPEN_SANS_BASELINE_SHIFT),
      }),
      nH2: new TextStyle({
        fontFamily: openSans,
        fontWeight: FontWeight.Bold,
        fontSize: h2,
        baselineShift: new BaselineShift(IvyWalletDesign.OPEN_SANS_BASELINE_SHIFT),
      }),
      nB1: new TextStyle({
        fontFamily: openSans,
        fontWeight: FontWeight.Bold,
        fontSize: b1,
        baselineShift: new BaselineShift(IvyWalletDesign.OPEN_SANS_BASELINE_SHIFT),
      }),
      nB2: new TextStyle({
        fontFamily: openSans,
        fontWeight: FontWeight.Normal,
        fontSize: b2,
        baselineShift: new BaselineShift(IvyWalletDesign.OPEN_SANS_BASELINE_SHIFT),
      }),
      nC: new TextStyle({
        fontFamily: openSans,
        fontWeight: FontWeight.Bold,
        fontSize: c,
        baselineShift: new BaselineShift(IvyWalletDesign.OPEN_SANS_BASELINE_SHIFT),
      }),
    };
  }

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  colors(theme: Theme, isDarkModeEnabled: boolean): IvyColors {
    switch (theme) {
      case Theme.LIGHT:
        return {
          pure: White,
          pureInverse: Black,
          gray: GrayOnLight,
          medium: MediumWhite,
          mediumInverse: MediumBlack,

          primary: Purple,
          primary1: IvyDark,

          green: Green,
          green1: GreenLight,

          orange: Orange,
          orange1: OrangeLight,

          red: Red,
          red1: RedLight,
          red1Inverse: RedDark,

          isLight: true,
        };

      case Theme.DARK:
        return {
          pure: Black,
          pureInverse: White,
          gray: Gray,
          medium: MediumBlack,
          mediumInverse: MediumWhite,

          primary: Purple,
          primary1: IvyLight,

          green: Green,
          green1: GreenDark,

          orange: Orange,
          orange1: OrangeDark,

          red: Red,
          red1: RedDark,
          red1Inverse: RedLight,

          isLight: false,
        };

      case Theme.AMOLED_DARK:
        return {
          pure: TrueBlack,
          pureInverse: White,
          gray: Gray,
          medium: MediumBlack,
          mediumInverse: MediumWhite,

          primary: Purple,
          primary1: IvyLight,

          green: Green,
          green1: GreenDark,

          orange: Orange,
          orange1: OrangeDark,

          red: Red,
          red1: RedDark,
          red1Inverse: RedLight,

          isLight: false,
        };

      case Theme.AUTO:
        if (isDarkModeEnabled) {
          return this.colors(Theme.DARK, true);
        } else {
          return this.colors(Theme.LIGHT, false);
        }
    }
  }

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  shapes(): IvyShapes {
    return new (class extends IvyShapes {
      override readonly r1 = RoundedCornerShape(32);
      override readonly r1Top = RoundedCornerShape({ topStart: 32, topEnd: 32 });
      override readonly r1Bot = RoundedCornerShape({ bottomStart: 32, bottomEnd: 32 });

      override readonly r2 = RoundedCornerShape(24);
      override readonly r2Top = RoundedCornerShape({ topStart: 24, topEnd: 24 });
      override readonly r2Bot = RoundedCornerShape({ bottomStart: 24, bottomEnd: 24 });

      override readonly r3 = RoundedCornerShape(20);
      override readonly r3Top = RoundedCornerShape({ topStart: 20, topEnd: 20 });
      override readonly r3Bot = RoundedCornerShape({ bottomStart: 20, bottomEnd: 20 });

      override readonly r4 = RoundedCornerShape(16);
      override readonly r4Top = RoundedCornerShape({ topStart: 16, topEnd: 16 });
      override readonly r4Bot = RoundedCornerShape({ bottomStart: 16, bottomEnd: 16 });
    })();
  }
}
