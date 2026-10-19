import * as EffectContext from 'effect/Context';
import type * as Layer from 'effect/Layer';
import type { ClickActionProps } from 'react-native-android-widget';
import type { Context } from '@ivy/android/content/Context';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { injectable } from '@ivy/di/Hilt';
import { AppStarter } from '@ivy/domain/AppStarter';
import { addTransactionIntentUri } from '@ivy/wallet/IvyAppStarter';

/**
 * NOTE(port): `android.widget.RemoteViews` stand-in — what `Setup.clickListener` writes into: the click action per
 * view id. The widget's (fresh) JSX layout reads it back (`rv.get('ivIncome')`).
 */
export type RemoteViews = Map<string, ClickActionProps>;

/** NOTE(port): the part of `android.content.Intent` read by `handleClick` (a widget click's action). */
export interface WidgetClickIntent {
  readonly action: string | null;
}

export class AddTransactionWidgetClick {
  static readonly Tag = EffectContext.Service<AddTransactionWidgetClick>(
    'com.ivy.widget.transaction.AddTransactionWidgetClick',
  );
  static readonly layer: Layer.Layer<AddTransactionWidgetClick> = injectable(
    AddTransactionWidgetClick.Tag,
    () => [AppStarter] as const,
    (appStarter) => new AddTransactionWidgetClick(appStarter),
  );

  static readonly ACTION_ADD_INCOME = 'com.ivy.wallet.ACTION_ADD_INCOME';
  static readonly ACTION_ADD_EXPENSE = 'com.ivy.wallet.ACTION_ADD_EXPENSE';
  static readonly ACTION_ADD_TRANSFER = 'com.ivy.wallet.ACTION_ADD_TRANSFER';

  constructor(private readonly appStarter: AppStarter) {}

  // ============================= <HANDLE> =======================================================
  /**
   * NOTE(port): called by the widget task handler for `WIDGET_CLICK` events whose `clickAction` is one of the
   * `ACTION_ADD_*` constants. The fresh layouts use `OPEN_URI` clicks instead (see `Setup`), so this is a fallback.
   */
  handleClick(intent: WidgetClickIntent): void {
    switch (intent.action) {
      case AddTransactionWidgetClick.ACTION_ADD_INCOME: {
        this.appStarter.addTransactionStart(TransactionType.INCOME);
        break;
      }

      case AddTransactionWidgetClick.ACTION_ADD_EXPENSE: {
        this.appStarter.addTransactionStart(TransactionType.EXPENSE);
        break;
      }

      case AddTransactionWidgetClick.ACTION_ADD_TRANSFER: {
        this.appStarter.addTransactionStart(TransactionType.TRANSFER);
        break;
      }

      default:
        return;
    }
  }
}

export namespace AddTransactionWidgetClick {
  // ============================= <HANDLE> =======================================================
  // ------------------------------ <SETUP> -------------------------------------------------------
  export class Setup {
    constructor(
      private readonly context: Context,
      private readonly rv: RemoteViews,
      private readonly appWidgetId: number,
    ) {}

    /** NOTE(port): `@IdRes viewId: Int` -> the layout's view id string (`'ivIncome'`). */
    clickListener(viewId: string, action: string): void {
      const actionIntent = this.newActionIntent(this.context, this.appWidgetId, action);
      this.rv.set(viewId, actionIntent);
    }

    /**
     * NOTE(port): `PendingIntent.getBroadcast(… AddTransactionWidget, action)` whose `onReceive` calls
     * `handleClick` -> `appStarter.addTransactionStart(type)`. A widget click task runs headless, and Android blocks
     * starting an activity from there, so the click is an `OPEN_URI` PendingIntent straight to the deep link that
     * `addTransactionStart(type)` would open (`IvyAppStarter.addTransactionIntentUri`).
     */
    private newActionIntent(_context: Context, appWidgetId: number, action: string): ClickActionProps {
      const type = actionTransactionType(action);
      if (type == null) {
        return { clickAction: action, clickActionData: { appWidgetId } };
      }
      return { clickAction: 'OPEN_URI', clickActionData: { uri: addTransactionIntentUri(type), appWidgetId } };
    }
  } // ----------------------------- </SETUP> -------------------------------------------------------
}

/** NOTE(port): the `when (intent.action)` mapping of `handleClick`, shared with `Setup.newActionIntent`. */
function actionTransactionType(action: string): TransactionType | null {
  switch (action) {
    case AddTransactionWidgetClick.ACTION_ADD_INCOME:
      return TransactionType.INCOME;
    case AddTransactionWidgetClick.ACTION_ADD_EXPENSE:
      return TransactionType.EXPENSE;
    case AddTransactionWidgetClick.ACTION_ADD_TRANSFER:
      return TransactionType.TRANSFER;
    default:
      return null;
  }
}
