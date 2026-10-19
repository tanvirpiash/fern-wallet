import type { Color } from '@ivy/compose/ui/graphics';
import {
  Blue,
  Green,
  Green2Light,
  Ivy,
  Red,
  Red3,
  RedLight,
  White,
  Yellow,
} from '@ivy/design/l0_system/Colors';
import { R } from '@ivy/R';

/** @Immutable enum class ImportType */
export class ImportType {
  static readonly IVY = new ImportType('IVY', 0);
  static readonly MONEY_MANAGER = new ImportType('MONEY_MANAGER', 1);
  static readonly WALLET_BY_BUDGET_BAKERS = new ImportType('WALLET_BY_BUDGET_BAKERS', 2);
  static readonly SPENDEE = new ImportType('SPENDEE', 3);
  static readonly MONEFY = new ImportType('MONEFY', 4);
  static readonly ONE_MONEY = new ImportType('ONE_MONEY', 5);
  static readonly BLUE_COINS = new ImportType('BLUE_COINS', 6);
  static readonly KTW_MONEY_MANAGER = new ImportType('KTW_MONEY_MANAGER', 7);
  static readonly FORTUNE_CITY = new ImportType('FORTUNE_CITY', 8);
  static readonly FINANCISTO = new ImportType('FINANCISTO', 9);

  private constructor(
    readonly name: string,
    readonly ordinal: number,
  ) {}

  static values(): ImportType[] {
    return [
      ImportType.IVY,
      ImportType.MONEY_MANAGER,
      ImportType.WALLET_BY_BUDGET_BAKERS,
      ImportType.SPENDEE,
      ImportType.MONEFY,
      ImportType.ONE_MONEY,
      ImportType.BLUE_COINS,
      ImportType.KTW_MONEY_MANAGER,
      ImportType.FORTUNE_CITY,
      ImportType.FINANCISTO,
    ];
  }

  static valueOf(name: string): ImportType {
    const v = ImportType.values().find((it) => it.name === name);
    if (v === undefined) throw new Error(`IllegalArgumentException: No enum constant ImportType.${name}`);
    return v;
  }

  toString(): string {
    return this.name;
  }

  color(): Color {
    switch (this) {
      case ImportType.IVY:
        return Ivy;
      case ImportType.MONEY_MANAGER:
        return Red;
      case ImportType.WALLET_BY_BUDGET_BAKERS:
        return Green;
      case ImportType.SPENDEE:
        return RedLight;
      case ImportType.MONEFY:
        return Green;
      case ImportType.ONE_MONEY:
        return Red3;
      case ImportType.BLUE_COINS:
        return Blue;
      case ImportType.KTW_MONEY_MANAGER:
        return Yellow;
      case ImportType.FORTUNE_CITY:
        return Green2Light;
      case ImportType.FINANCISTO:
        return White;
    }
    throw new Error(`NoWhenBranchMatchedException: ${this.name}`);
  }

  appId(): string {
    switch (this) {
      case ImportType.IVY:
        return 'com.ivy.wallet';
      case ImportType.MONEY_MANAGER:
        return 'com.realbyteapps.moneymanagerfree';
      case ImportType.WALLET_BY_BUDGET_BAKERS:
        return 'com.droid4you.application.wallet';
      case ImportType.SPENDEE:
        return 'com.cleevio.spendee';
      case ImportType.MONEFY:
        return 'com.monefy.app.lite';
      case ImportType.ONE_MONEY:
        return 'org.pixelrush.moneyiq';
      case ImportType.BLUE_COINS:
        return 'com.rammigsoftware.bluecoins';
      case ImportType.KTW_MONEY_MANAGER:
        return 'com.ktwapps.walletmanager';
      case ImportType.FORTUNE_CITY:
        return 'com.fourdesire.fortunecity';
      case ImportType.FINANCISTO:
        return 'ru.orangesoftware.financisto';
    }
    throw new Error(`NoWhenBranchMatchedException: ${this.name}`);
  }

  /** @DrawableRes */
  logo(): string {
    switch (this) {
      case ImportType.IVY:
        return R.drawable.ivywallet_logo;
      case ImportType.MONEY_MANAGER:
        return R.drawable.moneymanager_logo;
      case ImportType.WALLET_BY_BUDGET_BAKERS:
        return R.drawable.wallet_by_budgetbakers_logo;
      case ImportType.SPENDEE:
        return R.drawable.spendee_logo;
      case ImportType.MONEFY:
        return R.drawable.monefy_logo;
      case ImportType.ONE_MONEY:
        return R.drawable.one_money_logo;
      case ImportType.BLUE_COINS:
        return R.drawable.bluecoins;
      case ImportType.KTW_MONEY_MANAGER:
        return R.drawable.ktw_money_manager_logo;
      case ImportType.FORTUNE_CITY:
        return R.drawable.fortune_city_app_logo;
      case ImportType.FINANCISTO:
        return R.drawable.financisto_logo;
    }
    throw new Error(`NoWhenBranchMatchedException: ${this.name}`);
  }

  listName(): string {
    switch (this) {
      case ImportType.IVY:
        return 'Ivy Wallet';
      case ImportType.MONEY_MANAGER:
        return 'Money Manager';
      case ImportType.WALLET_BY_BUDGET_BAKERS:
        return 'Wallet by BudgetBakers';
      case ImportType.SPENDEE:
        return 'Spendee';
      case ImportType.MONEFY:
        return 'Monefy';
      case ImportType.ONE_MONEY:
        return '1Money';
      case ImportType.BLUE_COINS:
        return 'Bluecoins Finance';
      case ImportType.KTW_MONEY_MANAGER:
        return 'Money Manager (KTW)';
      case ImportType.FORTUNE_CITY:
        return 'Fortune City';
      case ImportType.FINANCISTO:
        return 'Financisto';
    }
    throw new Error(`NoWhenBranchMatchedException: ${this.name}`);
  }

  appName(): string {
    switch (this) {
      case ImportType.IVY:
        return 'Ivy Wallet';
      default:
        return this.listName();
    }
  }
}
