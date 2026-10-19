import * as Effect from 'effect/Effect';
import {
  FlexWidget,
  SvgWidget,
  TextWidget,
  type WidgetInfo,
  type WidgetRepresentation,
} from 'react-native-android-widget';
import { appContext, type Context } from '@ivy/android/content/Context';
import { appRuntime } from '@ivy/di/AppRuntime';
import { R } from '@ivy/R';
import {
  AppWidgetProvider,
  type RenderWidget,
  WidgetBase,
  type WidgetColors,
  widgetColors,
  widgetFont,
  widgetIcons,
  widgetShape,
} from '@ivy/widgets/WidgetBase';
import { AddTransactionWidgetClick, type RemoteViews, type WidgetClickIntent } from './AddTransactionWidgetClick';

/**
 * NOTE(port): `@AndroidEntryPoint class AddTransactionWidget : AppWidgetProvider()` (react-native-android-widget
 * provider `AddTransactionWidget`, app.json). Field injection (`@Inject lateinit var widgetClick`) resolves from the
 * app runtime on first access. The RemoteViews layout `R.layout.widget_add_transaction` is replaced by a fresh
 * Fern-styled JSX layout (light + dark variants) keeping the same view ids / click wiring.
 */
export class AddTransactionWidget extends AppWidgetProvider {
  static readonly widgetName = 'AddTransactionWidget';

  /** @Inject lateinit var widgetClick: AddTransactionWidgetClick */
  private get widgetClick(): AddTransactionWidgetClick {
    return appRuntime().runSync(Effect.service(AddTransactionWidgetClick.Tag));
  }

  // companion object
  static updateBroadcast(context: Context): void {
    WidgetBase.updateBroadcast(context, AddTransactionWidget);
  }

  /** NOTE(port): how `WidgetBase.updateBroadcast` re-renders an instance (`onUpdate` for one widget id). */
  static readonly renderWidget = (widgetInfo: WidgetInfo): WidgetRepresentation =>
    new AddTransactionWidget().updateAppWidget(appContext, widgetInfo.widgetId);

  override onEnabled(context: Context): void {
    super.onEnabled(context);
    AddTransactionWidget.updateBroadcast(context);
  }

  // --------------------------- </BROADCASTS> ----------------------------------------------------
  /** NOTE(port): one widget id per task-handler event (`appWidgetIds` loop is done by the library). */
  override onUpdate(context: Context, widgetInfo: WidgetInfo, renderWidget: RenderWidget): void {
    renderWidget(this.updateAppWidget(context, widgetInfo.widgetId));
  }

  private updateAppWidget(context: Context, appWidgetId: number): WidgetRepresentation {
    const rv: RemoteViews = new Map();
    const clickSetup = new AddTransactionWidgetClick.Setup(context, rv, appWidgetId);

    clickSetup.clickListener('ivIncome', AddTransactionWidgetClick.ACTION_ADD_INCOME);
    clickSetup.clickListener('tvIncome', AddTransactionWidgetClick.ACTION_ADD_INCOME);

    clickSetup.clickListener('ivExpense', AddTransactionWidgetClick.ACTION_ADD_EXPENSE);
    clickSetup.clickListener('tvExpense', AddTransactionWidgetClick.ACTION_ADD_EXPENSE);

    clickSetup.clickListener('ivTransfer', AddTransactionWidgetClick.ACTION_ADD_TRANSFER);
    clickSetup.clickListener('tvTransfer', AddTransactionWidgetClick.ACTION_ADD_TRANSFER);

    // appWidgetManager.updateAppWidget(appWidgetId, rv)
    return {
      light: <WidgetAddTransactionLayout context={context} rv={rv} c={widgetColors.light} />,
      dark: <WidgetAddTransactionLayout context={context} rv={rv} c={widgetColors.dark} />,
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
// UI: fresh layout (replaces res/layout/widget_add_transaction.xml)
// ------------------------------------------------------------------------------------------------------------------

function WidgetAddTransactionLayout({ context, rv, c }: { context: Context; rv: RemoteViews; c: WidgetColors }) {
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        flexGap: 8,
        padding: widgetShape.padding,
        borderRadius: widgetShape.radius,
        backgroundColor: c.bg,
      }}
    >
      <TypeButton
        label={context.getString(R.string.income)}
        icon={widgetIcons.income(c.income)}
        fg={c.income}
        bg={c.incomeSoft}
        ivClick={rv.get('ivIncome')}
        tvClick={rv.get('tvIncome')}
      />
      <TypeButton
        label={context.getString(R.string.expense)}
        icon={widgetIcons.expense(c.expense)}
        fg={c.expense}
        bg={c.expenseSoft}
        ivClick={rv.get('ivExpense')}
        tvClick={rv.get('tvExpense')}
      />
      <TypeButton
        label={context.getString(R.string.transfer)}
        icon={widgetIcons.transfer(c.transfer)}
        fg={c.transfer}
        bg={c.transferSoft}
        ivClick={rv.get('ivTransfer')}
        tvClick={rv.get('tvTransfer')}
      />
    </FlexWidget>
  );
}

function TypeButton({
  label,
  icon,
  fg,
  bg,
  ivClick,
  tvClick,
}: {
  label: string;
  icon: string;
  fg: WidgetColors['text'];
  bg: WidgetColors['bg'];
  ivClick: RemoteViewsClick;
  tvClick: RemoteViewsClick;
}) {
  return (
    <FlexWidget
      {...ivClick}
      style={{
        flex: 1,
        height: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flexGap: 6,
        paddingHorizontal: 8,
        borderRadius: 18,
        backgroundColor: bg,
      }}
    >
      <SvgWidget {...ivClick} svg={icon} style={{ height: 18, width: 18 }} />
      <TextWidget
        {...tvClick}
        text={label}
        maxLines={1}
        truncate="END"
        style={{ fontFamily: widgetFont.bold, fontSize: 14, color: fg }}
      />
    </FlexWidget>
  );
}

type RemoteViewsClick = ReturnType<RemoteViews['get']>;
