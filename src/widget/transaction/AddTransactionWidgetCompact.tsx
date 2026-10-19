import * as Effect from 'effect/Effect';
import { FlexWidget, SvgWidget, type WidgetInfo, type WidgetRepresentation } from 'react-native-android-widget';
import { appContext, type Context } from '@ivy/android/content/Context';
import { appRuntime } from '@ivy/di/AppRuntime';
import {
  AppWidgetProvider,
  type RenderWidget,
  WidgetBase,
  type WidgetColors,
  widgetColors,
  widgetIcons,
  widgetShape,
} from '@ivy/widgets/WidgetBase';
import { AddTransactionWidgetClick, type RemoteViews, type WidgetClickIntent } from './AddTransactionWidgetClick';

/**
 * NOTE(port): `@AndroidEntryPoint class AddTransactionWidgetCompact : AppWidgetProvider()` — see AddTransactionWidget
 * for the port notes. `R.layout.widget_add_transaction_compact` is replaced by a fresh Fern-styled JSX layout.
 */
export class AddTransactionWidgetCompact extends AppWidgetProvider {
  static readonly widgetName = 'AddTransactionWidgetCompact';

  /** @Inject lateinit var widgetClick: AddTransactionWidgetClick */
  private get widgetClick(): AddTransactionWidgetClick {
    return appRuntime().runSync(Effect.service(AddTransactionWidgetClick.Tag));
  }

  // companion object
  static updateBroadcast(context: Context): void {
    WidgetBase.updateBroadcast(context, AddTransactionWidgetCompact);
  }

  /** NOTE(port): how `WidgetBase.updateBroadcast` re-renders an instance (`onUpdate` for one widget id). */
  static readonly renderWidget = (widgetInfo: WidgetInfo): WidgetRepresentation =>
    new AddTransactionWidgetCompact().updateAppWidget(appContext, widgetInfo.widgetId);

  override onEnabled(context: Context): void {
    super.onEnabled(context);
    AddTransactionWidgetCompact.updateBroadcast(context);
  }

  // --------------------------- </BROADCASTS> ----------------------------------------------------
  override onUpdate(context: Context, widgetInfo: WidgetInfo, renderWidget: RenderWidget): void {
    renderWidget(this.updateAppWidget(context, widgetInfo.widgetId));
  }

  private updateAppWidget(context: Context, appWidgetId: number): WidgetRepresentation {
    const rv: RemoteViews = new Map();
    const clickSetup = new AddTransactionWidgetClick.Setup(context, rv, appWidgetId);

    clickSetup.clickListener('ivIncome', AddTransactionWidgetClick.ACTION_ADD_INCOME);

    clickSetup.clickListener('ivExpense', AddTransactionWidgetClick.ACTION_ADD_EXPENSE);

    clickSetup.clickListener('ivTransfer', AddTransactionWidgetClick.ACTION_ADD_TRANSFER);

    // appWidgetManager.updateAppWidget(appWidgetId, rv)
    return {
      light: <WidgetAddTransactionCompactLayout rv={rv} c={widgetColors.light} />,
      dark: <WidgetAddTransactionCompactLayout rv={rv} c={widgetColors.dark} />,
    };
  }

  override onReceive(context: Context, props: Parameters<AppWidgetProvider['onReceive']>[1]): Promise<void> | void {
    const r = super.onReceive(context, props);
    if (props.widgetAction === 'WIDGET_CLICK') {
      const intent: WidgetClickIntent = { action: props.clickAction ?? null };
      this.widgetClick.handleClick(intent);
    }
    return r;
  }
}

// ------------------------------------------------------------------------------------------------------------------
// UI: fresh layout (replaces res/layout/widget_add_transaction_compact.xml)
// ------------------------------------------------------------------------------------------------------------------

function WidgetAddTransactionCompactLayout({ rv, c }: { rv: RemoteViews; c: WidgetColors }) {
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-evenly',
        padding: 6,
        borderRadius: widgetShape.radius,
        backgroundColor: c.bg,
      }}
    >
      <IconButton icon={widgetIcons.income(c.income)} bg={c.incomeSoft} click={rv.get('ivIncome')} />
      <IconButton icon={widgetIcons.expense(c.expense)} bg={c.expenseSoft} click={rv.get('ivExpense')} />
      <IconButton icon={widgetIcons.transfer(c.transfer)} bg={c.transferSoft} click={rv.get('ivTransfer')} />
    </FlexWidget>
  );
}

function IconButton({
  icon,
  bg,
  click,
}: {
  icon: string;
  bg: WidgetColors['bg'];
  click: ReturnType<RemoteViews['get']>;
}) {
  return (
    <FlexWidget
      {...click}
      style={{
        height: 40,
        width: 40,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 20,
        backgroundColor: bg,
      }}
    >
      <SvgWidget {...click} svg={icon} style={{ height: 20, width: 20 }} />
    </FlexWidget>
  );
}
