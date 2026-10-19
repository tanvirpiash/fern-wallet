// UI: fresh widget design (Fern tokens, light + dark). Function names/props mirror the Kotlin Glance composables.
import {
  type ClickActionProps,
  FlexWidget,
  SvgWidget,
  TextWidget,
  type WidgetRepresentation,
} from 'react-native-android-widget';
import { appContext } from '@ivy/android/content/Context';
import { R } from '@ivy/R';
import { type WidgetColors, widgetColors, widgetFont, widgetIcons, widgetShape } from '@ivy/widgets/WidgetBase';

/**
 * NOTE(port): Glance `@Composable` -> react-native-android-widget JSX. Click lambdas (`onIncomeClick: () -> Unit`)
 * become widget click actions (`ClickActionProps`, `OPEN_URI` deep links built by WalletBalanceWidget), because widget
 * clicks are PendingIntents, not JS callbacks. Returns both theme variants (the launcher picks light/dark).
 */
export function WalletBalanceWidgetContent(p: {
  appLocked: boolean;
  balance: string;
  currency: string;
  income: string;
  expense: string;
  onIncomeClick: ClickActionProps;
  onExpenseClick: ClickActionProps;
  onTransferClick: ClickActionProps;
  onWidgetClick: ClickActionProps;
}): WidgetRepresentation {
  return {
    light: <WalletBalanceWidgetLayout {...p} c={widgetColors.light} />,
    dark: <WalletBalanceWidgetLayout {...p} c={widgetColors.dark} />,
  };
}

function WalletBalanceWidgetLayout({
  appLocked,
  balance,
  currency,
  income,
  expense,
  onIncomeClick,
  onExpenseClick,
  onTransferClick,
  onWidgetClick,
  c,
}: Parameters<typeof WalletBalanceWidgetContent>[0] & { c: WidgetColors }) {
  const resources = appContext.resources;
  return (
    <FlexWidget
      {...onWidgetClick}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        justifyContent: appLocked ? 'center' : 'space-between',
        alignItems: appLocked ? 'center' : 'flex-start',
        padding: 14,
        borderRadius: widgetShape.radius,
        backgroundColor: c.bg,
      }}
    >
      {appLocked ? (
        <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', flexGap: 8 }}>
          <SvgWidget svg={widgetIcons.lock(c.textMuted)} style={{ height: 28, width: 28 }} />
          <TextWidget
            text={resources.getString(R.string.app_locked)}
            style={{ fontFamily: widgetFont.bold, fontSize: 16, color: c.text, textAlign: 'center' }}
          />
        </FlexWidget>
      ) : (
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
          <BalanceSection balance={balance} currency={currency} c={c} />
          <IncomeExpenseSection income={income} expense={expense} currency={currency} c={c} />
          <ButtonsSection
            onIncomeClick={onIncomeClick}
            onExpenseClick={onExpenseClick}
            onTransferClick={onTransferClick}
            c={c}
          />
        </FlexWidget>
      )}
    </FlexWidget>
  );
}

/** NOTE(port): Kotlin `RowScope.WidgetClickableItem(@DrawableRes image, onClick)` -> an icon (SVG string). */
export function WidgetClickableItem({
  image,
  bg,
  onClick,
}: {
  image: string;
  bg: WidgetColors['bg'];
  onClick: ClickActionProps;
}) {
  return (
    <FlexWidget
      {...onClick}
      style={{
        flex: 1,
        height: 38,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 19,
        backgroundColor: bg,
      }}
    >
      <SvgWidget {...onClick} svg={image} style={{ height: 18, width: 18 }} />
    </FlexWidget>
  );
}

export function BalanceSection({ balance, currency, c }: { balance: string; currency: string; c: WidgetColors }) {
  return (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 6 }}>
      <TextWidget
        text={balance}
        maxLines={1}
        style={{ fontFamily: widgetFont.extrabold, fontSize: 28, color: c.text, letterSpacing: -0.03 }}
      />
      <TextWidget text={currency} style={{ fontFamily: widgetFont.semibold, fontSize: 14, color: c.textMuted }} />
    </FlexWidget>
  );
}

export function IncomeExpenseSection({
  income,
  expense,
  currency,
  c,
}: {
  income: string;
  expense: string;
  currency: string;
  c: WidgetColors;
}) {
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', flexGap: 8, marginTop: 8 }}>
      <AmountPill icon={widgetIcons.income(c.income)} text={`${income} ${currency}`} fg={c.income} bg={c.incomeSoft} />
      <AmountPill
        icon={widgetIcons.expense(c.expense)}
        text={`${expense} ${currency}`}
        fg={c.expense}
        bg={c.expenseSoft}
      />
    </FlexWidget>
  );
}

function AmountPill({
  icon,
  text,
  fg,
  bg,
}: {
  icon: string;
  text: string;
  fg: WidgetColors['text'];
  bg: WidgetColors['bg'];
}) {
  return (
    <FlexWidget
      style={{
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        flexGap: 6,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 12,
        backgroundColor: bg,
      }}
    >
      <SvgWidget svg={icon} style={{ height: 14, width: 14 }} />
      <TextWidget
        text={text}
        maxLines={1}
        truncate="END"
        style={{ fontFamily: widgetFont.bold, fontSize: 13, color: fg }}
      />
    </FlexWidget>
  );
}

export function ButtonsSection({
  onIncomeClick,
  onExpenseClick,
  onTransferClick,
  c,
}: {
  onIncomeClick: ClickActionProps;
  onExpenseClick: ClickActionProps;
  onTransferClick: ClickActionProps;
  c: WidgetColors;
}) {
  // NOTE(port): Kotlin pairs (drawable, string) and dispatches on the string id; same here with the type name.
  const buttons = [
    ['income', widgetIcons.income(c.income), c.incomeSoft],
    ['expense', widgetIcons.expense(c.expense), c.expenseSoft],
    ['transfer', widgetIcons.transfer(c.transfer), c.transferSoft],
  ] as const;
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', flexGap: 8, marginTop: 10 }}>
      {buttons.map(([text, image, bg]) => (
        <WidgetClickableItem
          key={text}
          image={image}
          bg={bg}
          onClick={text === 'income' ? onIncomeClick : text === 'expense' ? onExpenseClick : onTransferClick}
        />
      ))}
    </FlexWidget>
  );
}
