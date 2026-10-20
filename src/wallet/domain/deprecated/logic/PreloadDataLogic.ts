import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { UUID } from '@ivy/kotlin/UUID';
import { type ImmutableList, persistentListOf, toImmutableList } from '@ivy/kotlin/collections';
import { Category, CategoryId } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { CurrencyRepository } from '@ivy/data/repository/CurrencyRepository';
import {
  Blue,
  Blue2,
  Blue2Light,
  Blue3,
  BlueDark,
  BlueLight,
  Green,
  Green2,
  Green2Light,
  GreenLight,
  Ivy,
  IvyDark,
  IvyLight,
  Orange,
  Orange2,
  Orange3,
  Orange3Light,
  Purple1,
  Purple2,
  Red,
  Red3,
  Red3Light,
  RedLight,
  Yellow,
  YellowLight,
} from '@ivy/design/l0_system/Colors';
import { Account, toDomainAccount } from '@ivy/legacy/datamodel/Account';
import { CreateAccountData } from './model/CreateAccountData';
import { CreateCategoryData } from './model/CreateCategoryData';
import { t } from '@ivy/core/i18n';

/** @deprecated Legacy, get rid of it. */
export class PreloadDataLogic {
  static readonly Tag = Context.Service<PreloadDataLogic>('com.ivy.wallet.domain.deprecated.logic.PreloadDataLogic');
  static readonly layer: Layer.Layer<PreloadDataLogic> = injectable(
    PreloadDataLogic.Tag,
    () => [CategoryRepository, AccountRepository, CurrencyRepository] as const,
    (categoryRepository, accountRepository, currencyRepository) =>
      new PreloadDataLogic(categoryRepository, accountRepository, currencyRepository),
  );

  constructor(
    private readonly categoryRepository: CategoryRepository,
    private readonly accountRepository: AccountRepository,
    private readonly currencyRepository: CurrencyRepository,
  ) {}

  private categoryOrderNum = 0.0;

  preloadAccounts(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const cash = Account({
        name: t('cash'),
        currency: null,
        color: Green.toArgb(),
        icon: 'cash',
        orderNum: 0.0,
        isSynced: false,
      });

      const bank = Account({
        name: t('bank'),
        currency: null,
        color: IvyDark.toArgb(),
        icon: 'bank',
        orderNum: 1.0,
        isSynced: false,
      });

      const cashDomain = Result.getOrNull(yield* toDomainAccount(cash, this.currencyRepository));
      if (cashDomain != null) yield* this.accountRepository.save(cashDomain);
      const bankDomain = Result.getOrNull(yield* toDomainAccount(bank, this.currencyRepository));
      if (bankDomain != null) yield* this.accountRepository.save(bankDomain);
    });
  }

  accountSuggestions(baseCurrency: string): ImmutableList<CreateAccountData> {
    return persistentListOf(
      CreateAccountData({
        name: t('cash'),
        currency: baseCurrency,
        color: Green,
        icon: 'cash',
        balance: 0.0,
      }),
      CreateAccountData({
        name: t('bank'),
        currency: baseCurrency,
        color: IvyDark,
        icon: 'bank',
        balance: 0.0,
      }),
      CreateAccountData({
        name: t('revoult'),
        currency: baseCurrency,
        color: Blue,
        icon: 'revolut',
        balance: 0.0,
      }),
    );
  }

  preloadCategories(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.categoryOrderNum = 0.0;

      const categoriesToPreload = this.preloadCategoriesCreateData();

      for (const createData of categoriesToPreload) {
        yield* this.preloadCategory(createData);
      }
    });
  }

  private preloadCategoriesCreateData(): CreateCategoryData[] {
    return [
      CreateCategoryData({
        name: t('food_drinks'),
        color: Green,
        icon: 'fooddrink',
      }),

      CreateCategoryData({
        name: t('bills_fees'),
        color: Red,
        icon: 'bills',
      }),

      CreateCategoryData({
        name: t('transport'),
        color: YellowLight,
        icon: 'transport',
      }),

      CreateCategoryData({
        name: t('groceries'),
        color: GreenLight,
        icon: 'groceries',
      }),

      CreateCategoryData({
        name: t('entertainment'),
        color: Orange,
        icon: 'game',
      }),

      CreateCategoryData({
        name: t('shopping'),
        color: Ivy,
        icon: 'shopping',
      }),

      CreateCategoryData({
        name: t('gifts'),
        color: RedLight,
        icon: 'gift',
      }),

      CreateCategoryData({
        name: t('health'),
        color: IvyLight,
        icon: 'health',
      }),

      CreateCategoryData({
        name: t('investments'),
        color: IvyDark,
        icon: 'leaf',
      }),

      CreateCategoryData({
        name: t('loans'),
        color: BlueDark,
        icon: 'loan',
      }),
    ];
  }

  private preloadCategory(data: CreateCategoryData): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      // eslint-disable-next-line @typescript-eslint/no-this-alias
      const self = this;
      const category: Category | null = Result.getOrNull(
        Result.gen(function* () {
          return Category({
            name: yield* NotBlankTrimmedString.from(data.name),
            color: ColorInt(data.color.toArgb()),
            icon: data.icon != null ? Result.getOrNull(IconAsset.from(data.icon)) : null,
            orderNum: self.categoryOrderNum++,
            id: CategoryId(UUID.randomUUID()),
          });
        }),
      );

      if (category != null) {
        yield* this.categoryRepository.save(category);
      }
    });
  }

  categorySuggestions(): ImmutableList<CreateCategoryData> {
    return toImmutableList(
      this.preloadCategoriesCreateData().concat([
        CreateCategoryData({
          name: t('car'),
          color: Blue3,
          icon: 'vehicle',
        }),

        CreateCategoryData({
          name: t('work'),
          color: Blue2Light,
          icon: 'work',
        }),

        CreateCategoryData({
          name: t('home_category'),
          color: Green2,
          icon: 'house',
        }),

        CreateCategoryData({
          name: t('restaurant'),
          color: Orange3,
          icon: 'restaurant',
        }),

        CreateCategoryData({
          name: t('family'),
          color: Red3Light,
          icon: 'family',
        }),

        CreateCategoryData({
          name: t('social_life'),
          color: Blue2,
          icon: 'people',
        }),

        CreateCategoryData({
          name: t('order_food'),
          color: Orange2,
          icon: 'orderfood2',
        }),

        CreateCategoryData({
          name: t('travel'),
          color: BlueLight,
          icon: 'travel',
        }),

        CreateCategoryData({
          name: t('fitness'),
          color: Purple2,
          icon: 'fitness',
        }),

        CreateCategoryData({
          name: t('self_development'),
          color: Yellow,
          icon: 'selfdevelopment',
        }),

        CreateCategoryData({
          name: t('clothes'),
          color: Green2Light,
          icon: 'clothes2',
        }),

        CreateCategoryData({
          name: t('beauty'),
          color: Red3,
          icon: 'makeup',
        }),

        CreateCategoryData({
          name: t('education'),
          color: Blue,
          icon: 'education',
        }),

        CreateCategoryData({
          name: t('pet'),
          color: Orange3Light,
          icon: 'pet',
        }),

        CreateCategoryData({
          name: t('sports'),
          color: Purple1,
          icon: 'sports',
        }),
      ]),
    );
  }
}
