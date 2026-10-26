/**
 * Onboarding defaults (Kotlin `PreloadDataLogic`): the accounts / categories created on "Skip", and the suggestions
 * the accounts / categories steps offer. Names are translated; colors are the Kotlin palette's ARGB ints.
 */
import * as Crypto from 'expo-crypto';
import { transaction } from '@fern/core/db/database';
import { t } from '@fern/core/i18n';
import { iconAsset, notBlankTrimmed } from '@fern/core/values';
import type { CreateAccountData } from '@fern/features/accounts/logic/accountCreator';
import { saveAccount, toValidAccount } from '@fern/features/accounts/logic/accounts';
import type { CreateCategoryData } from '@fern/features/categories/logic/categoryCreator';
import { saveCategory } from '@fern/features/categories/logic/categories';
import { getBaseCurrency } from '@fern/features/settings/logic/currency';

/** `Color(0xAARRGGBB).toArgb()` */
const argb = (hex: number): number => hex | 0;

// the Kotlin design colors used here (its design system's `Colors`)
const Indigo = argb(0xff6b4dff);
const IndigoLight = argb(0xffd5ccff);
const IndigoDark = argb(0xff352680);
const Purple1 = argb(0xffc34cff);
const Purple2 = argb(0xffff4cff);
const Blue = argb(0xff4cc3ff);
const BlueLight = argb(0xffb3e6ff);
const BlueDark = argb(0xff266280);
const Blue2 = argb(0xff45e6e6);
const Blue2Light = argb(0xffb3ffff);
const Blue3 = argb(0xff457be6);
const Green = argb(0xff14cc9e);
const GreenLight = argb(0xffaaf2e0);
const Green2 = argb(0xff45e67b);
const Green2Light = argb(0xff99ffbb);
const Yellow = argb(0xffffee33);
const YellowLight = argb(0xfffff799);
const Orange = argb(0xfff29f30);
const Orange2 = argb(0xffe67b45);
const Orange3 = argb(0xffffc34c);
const Orange3Light = argb(0xffffdc99);
const Red = argb(0xffff4060);
const RedLight = argb(0xffffccd5);
const Red3 = argb(0xffff4ca6);
const Red3Light = argb(0xffffcce6);

/**
 * Kotlin `preloadAccounts()`: "Cash" (order 0) and "Bank" (order 1) in the base currency, saved through the account
 * mapping (name trimmed, icon normalized).
 */
export async function preloadAccounts(): Promise<void> {
  const baseCurrency = await getBaseCurrency();
  const defaults = [
    { name: t('cash'), color: Green, icon: 'cash', orderNum: 0.0 },
    { name: t('bank'), color: IndigoDark, icon: 'bank', orderNum: 1.0 },
  ];
  await transaction(async (tx) => {
    for (const it of defaults) {
      const account = toValidAccount(
        { ...it, currency: null, includeInBalance: true, isSynced: false, isDeleted: false, id: Crypto.randomUUID() },
        baseCurrency,
      );
      if (account != null) await saveAccount(account, tx);
    }
  });
}

/** Kotlin `accountSuggestions(baseCurrency)`: Cash, Bank and Revolut in `baseCurrency`. */
export function accountSuggestions(baseCurrency: string): readonly CreateAccountData[] {
  const suggestion = (name: string, color: number, icon: string): CreateAccountData => ({
    name,
    currency: baseCurrency,
    color,
    icon,
    balance: 0.0,
    includeBalance: true,
  });
  return [
    suggestion(t('cash'), Green, 'cash'),
    suggestion(t('bank'), IndigoDark, 'bank'),
    suggestion(t('revoult'), Blue, 'revolut'),
  ];
}

/** The categories "Skip" creates (Kotlin `preloadCategoriesCreateData()`). */
function preloadCategoriesCreateData(): CreateCategoryData[] {
  return [
    { name: t('food_drinks'), color: Green, icon: 'fooddrink' },
    { name: t('bills_fees'), color: Red, icon: 'bills' },
    { name: t('transport'), color: YellowLight, icon: 'transport' },
    { name: t('groceries'), color: GreenLight, icon: 'groceries' },
    { name: t('entertainment'), color: Orange, icon: 'game' },
    { name: t('shopping'), color: Indigo, icon: 'shopping' },
    { name: t('gifts'), color: RedLight, icon: 'gift' },
    { name: t('health'), color: IndigoLight, icon: 'health' },
    { name: t('investments'), color: IndigoDark, icon: 'leaf' },
    { name: t('loans'), color: BlueDark, icon: 'loan' },
  ];
}

/** Kotlin `preloadCategories()`: the default categories, ordered 0, 1, 2, … */
export async function preloadCategories(): Promise<void> {
  let categoryOrderNum = 0.0;
  await transaction(async (tx) => {
    for (const data of preloadCategoriesCreateData()) {
      const name = notBlankTrimmed(data.name);
      if (name == null) continue;
      await saveCategory(
        {
          name,
          color: data.color,
          icon: iconAsset(data.icon),
          orderNum: categoryOrderNum++,
          isSynced: true,
          isDeleted: false,
          id: Crypto.randomUUID(),
        },
        tx,
      );
    }
  });
}

/** Kotlin `categorySuggestions()`: the preloaded categories plus more. */
export function categorySuggestions(): readonly CreateCategoryData[] {
  return [
    ...preloadCategoriesCreateData(),
    { name: t('car'), color: Blue3, icon: 'vehicle' },
    { name: t('work'), color: Blue2Light, icon: 'work' },
    { name: t('home_category'), color: Green2, icon: 'house' },
    { name: t('restaurant'), color: Orange3, icon: 'restaurant' },
    { name: t('family'), color: Red3Light, icon: 'family' },
    { name: t('social_life'), color: Blue2, icon: 'people' },
    { name: t('order_food'), color: Orange2, icon: 'orderfood2' },
    { name: t('travel'), color: BlueLight, icon: 'travel' },
    { name: t('fitness'), color: Purple2, icon: 'fitness' },
    { name: t('self_development'), color: Yellow, icon: 'selfdevelopment' },
    { name: t('clothes'), color: Green2Light, icon: 'clothes2' },
    { name: t('beauty'), color: Red3, icon: 'makeup' },
    { name: t('education'), color: Blue, icon: 'education' },
    { name: t('pet'), color: Orange3Light, icon: 'pet' },
    { name: t('sports'), color: Purple1, icon: 'sports' },
  ];
}
