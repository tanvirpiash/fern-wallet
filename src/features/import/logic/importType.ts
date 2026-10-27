/**
 * The apps a CSV / backup file can come from (Kotlin `ImportType`), in the Kotlin order (the list shows them so).
 * The values are the Kotlin enum names (UI keys only, never stored).
 */
import type { ImageProps } from 'expo-image';

/** a bundled logo (`require('….png')`) */
type Logo = NonNullable<ImageProps['source']>;

export enum ImportType {
  ORIGINAL_APP = 'ORIGINAL_APP',
  MONEY_MANAGER = 'MONEY_MANAGER',
  WALLET_BY_BUDGET_BAKERS = 'WALLET_BY_BUDGET_BAKERS',
  SPENDEE = 'SPENDEE',
  MONEFY = 'MONEFY',
  ONE_MONEY = 'ONE_MONEY',
  BLUE_COINS = 'BLUE_COINS',
  KTW_MONEY_MANAGER = 'KTW_MONEY_MANAGER',
  FORTUNE_CITY = 'FORTUNE_CITY',
  FINANCISTO = 'FINANCISTO',
}

/** `ImportType.values()` */
export const IMPORT_TYPES: readonly ImportType[] = Object.values(ImportType);

interface ImportTypeInfo {
  /** Google Play package */
  readonly appId: string;
  /** name in the "import from" list */
  readonly listName: string;
  /** null = no logo (the original app's isn't shipped): a neutral wallet glyph */
  readonly logo: Logo | null;
}

const INFO: Record<ImportType, ImportTypeInfo> = {
  [ImportType.ORIGINAL_APP]: {
    appId: 'com.ivy.wallet',
    listName: 'Ivy Wallet',
    logo: null,
  },
  [ImportType.MONEY_MANAGER]: {
    appId: 'com.realbyteapps.moneymanagerfree',
    listName: 'Money Manager',
    logo: require('../../../../assets/drawable/moneymanager_logo.png'),
  },
  [ImportType.WALLET_BY_BUDGET_BAKERS]: {
    appId: 'com.droid4you.application.wallet',
    listName: 'Wallet by BudgetBakers',
    logo: require('../../../../assets/drawable/wallet_by_budgetbakers_logo.png'),
  },
  [ImportType.SPENDEE]: {
    appId: 'com.cleevio.spendee',
    listName: 'Spendee',
    logo: require('../../../../assets/drawable/spendee_logo.png'),
  },
  [ImportType.MONEFY]: {
    appId: 'com.monefy.app.lite',
    listName: 'Monefy',
    logo: require('../../../../assets/drawable/monefy_logo.png'),
  },
  [ImportType.ONE_MONEY]: {
    appId: 'org.pixelrush.moneyiq',
    listName: '1Money',
    logo: require('../../../../assets/drawable/one_money_logo.png'),
  },
  [ImportType.BLUE_COINS]: {
    appId: 'com.rammigsoftware.bluecoins',
    listName: 'Bluecoins Finance',
    logo: require('../../../../assets/drawable/bluecoins.png'),
  },
  [ImportType.KTW_MONEY_MANAGER]: {
    appId: 'com.ktwapps.walletmanager',
    listName: 'Money Manager (KTW)',
    logo: require('../../../../assets/drawable/ktw_money_manager_logo.png'),
  },
  [ImportType.FORTUNE_CITY]: {
    appId: 'com.fourdesire.fortunecity',
    listName: 'Fortune City',
    logo: require('../../../../assets/drawable/fortune_city_app_logo.png'),
  },
  [ImportType.FINANCISTO]: {
    appId: 'ru.orangesoftware.financisto',
    listName: 'Financisto',
    logo: require('../../../../assets/drawable/financisto_logo.png'),
  },
};

export function importTypeAppId(type: ImportType): string {
  return INFO[type].appId;
}

export function importTypeListName(type: ImportType): string {
  return INFO[type].listName;
}

/** Kotlin `appName()`: the list name (the original app's is the same). */
export function importTypeAppName(type: ImportType): string {
  return INFO[type].listName;
}

export function importTypeLogo(type: ImportType): Logo | null {
  return INFO[type].logo;
}
