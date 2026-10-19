import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { UUID } from '@ivy/kotlin/UUID';
import { type ImmutableList, persistentListOf, toImmutableList } from '@ivy/kotlin/collections';
import { stringRes } from '@ivy/base/legacy/GlobalUtils';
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
import { R } from '@ivy/R';
import { CreateAccountData } from './model/CreateAccountData';
import { CreateCategoryData } from './model/CreateCategoryData';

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
        name: stringRes(R.string.cash),
        currency: null,
        color: Green.toArgb(),
        icon: 'cash',
        orderNum: 0.0,
        isSynced: false,
      });

      const bank = Account({
        name: stringRes(R.string.bank),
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
        name: stringRes(R.string.cash),
        currency: baseCurrency,
        color: Green,
        icon: 'cash',
        balance: 0.0,
      }),
      CreateAccountData({
        name: stringRes(R.string.bank),
        currency: baseCurrency,
        color: IvyDark,
        icon: 'bank',
        balance: 0.0,
      }),
      CreateAccountData({
        name: stringRes(R.string.revoult),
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
        name: stringRes(R.string.food_drinks),
        color: Green,
        icon: 'fooddrink',
      }),

      CreateCategoryData({
        name: stringRes(R.string.bills_fees),
        color: Red,
        icon: 'bills',
      }),

      CreateCategoryData({
        name: stringRes(R.string.transport),
        color: YellowLight,
        icon: 'transport',
      }),

      CreateCategoryData({
        name: stringRes(R.string.groceries),
        color: GreenLight,
        icon: 'groceries',
      }),

      CreateCategoryData({
        name: stringRes(R.string.entertainment),
        color: Orange,
        icon: 'game',
      }),

      CreateCategoryData({
        name: stringRes(R.string.shopping),
        color: Ivy,
        icon: 'shopping',
      }),

      CreateCategoryData({
        name: stringRes(R.string.gifts),
        color: RedLight,
        icon: 'gift',
      }),

      CreateCategoryData({
        name: stringRes(R.string.health),
        color: IvyLight,
        icon: 'health',
      }),

      CreateCategoryData({
        name: stringRes(R.string.investments),
        color: IvyDark,
        icon: 'leaf',
      }),

      CreateCategoryData({
        name: stringRes(R.string.loans),
        color: BlueDark,
        icon: 'loan',
      }),
    ];
  }

  private preloadCategory(
    data: CreateCategoryData,
  ): Effect.Effect<void> {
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
          name: stringRes(R.string.car),
          color: Blue3,
          icon: 'vehicle',
        }),

        CreateCategoryData({
          name: stringRes(R.string.work),
          color: Blue2Light,
          icon: 'work',
        }),

        CreateCategoryData({
          name: stringRes(R.string.home_category),
          color: Green2,
          icon: 'house',
        }),

        CreateCategoryData({
          name: stringRes(R.string.restaurant),
          color: Orange3,
          icon: 'restaurant',
        }),

        CreateCategoryData({
          name: stringRes(R.string.family),
          color: Red3Light,
          icon: 'family',
        }),

        CreateCategoryData({
          name: stringRes(R.string.social_life),
          color: Blue2,
          icon: 'people',
        }),

        CreateCategoryData({
          name: stringRes(R.string.order_food),
          color: Orange2,
          icon: 'orderfood2',
        }),

        CreateCategoryData({
          name: stringRes(R.string.travel),
          color: BlueLight,
          icon: 'travel',
        }),

        CreateCategoryData({
          name: stringRes(R.string.fitness),
          color: Purple2,
          icon: 'fitness',
        }),

        CreateCategoryData({
          name: stringRes(R.string.self_development),
          color: Yellow,
          icon: 'selfdevelopment',
        }),

        CreateCategoryData({
          name: stringRes(R.string.clothes),
          color: Green2Light,
          icon: 'clothes2',
        }),

        CreateCategoryData({
          name: stringRes(R.string.beauty),
          color: Red3,
          icon: 'makeup',
        }),

        CreateCategoryData({
          name: stringRes(R.string.education),
          color: Blue,
          icon: 'education',
        }),

        CreateCategoryData({
          name: stringRes(R.string.pet),
          color: Orange3Light,
          icon: 'pet',
        }),

        CreateCategoryData({
          name: stringRes(R.string.sports),
          color: Purple1,
          icon: 'sports',
        }),
      ]),
    );
  }
}
