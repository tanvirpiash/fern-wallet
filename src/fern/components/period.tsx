/**
 * `PeriodChooser` — the period sheet: a month (year switcher + 12 months), or a custom from/to range (native date
 * picker via `pickDate` of `@ivy/core/time/pickers`), or "the last N days/weeks/months/years", or all time. Produces a
 * `TimePeriod` exactly like the Kotlin `ChoosePeriodModal` (and stores it as the app's selected period).
 *
 *   // VM-driven (TransactionsState / PieChartStatisticState have `choosePeriodModal: ChoosePeriodModalData | null`)
 *   <PeriodChooser {...periodChooserProps(state.choosePeriodModal)}
 *     onDismiss={() => onEvent(OnChoosePeriodModalData({ data: null }))}
 *     onSelect={(timePeriod) => onEvent(SetPeriod({ timePeriod }))} />
 *   // local state
 *   <PeriodChooser visible={open} period={state.period} onDismiss={…} onSelect={…} />
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { IntervalType } from '@ivy/features/planned/data/plannedPaymentRules';
import { Button, FText, IconButton, Icons, Segmented, Sheet, Tappable, TextField, useFern, Icon } from '@ivy/fern/ui';
import type { LocalDate, LocalDateTime } from '@ivy/java/time';
import { setSelectedPeriod } from '@ivy/core/appContext';
import { nowInstant, todayUtc, toLocalDateTime, toUTC } from '@ivy/core/time/clock';
import { pickDate as pickDay } from '@ivy/core/time/pickers';
import { FromToTimeRange, isValid, LastNTimeRange, Month, TimePeriod } from '@ivy/core/time/period';
import { formatDateOnlyWithYear } from '@ivy/legacy/utils/DateExt';
import { capitalizeLocal } from '@ivy/legacy/utils/UtilExt';
import type { ChoosePeriodModalData } from '@ivy/wallet/ui/theme/modal/ChoosePeriodModal';
import { useOpenSession } from './internal';
import { t } from '@ivy/core/i18n';

export interface PeriodChooserProps {
  visible: boolean;
  onDismiss: () => void;
  /** the period to start from (`ChoosePeriodModalData.period`, `state.period`) */
  period: TimePeriod | null;
  /** chosen period (already stored with `setSelectedPeriod`); the sheet closes itself */
  onSelect: (period: TimePeriod) => void;
}

/** `{ visible, period }` from a VM's `ChoosePeriodModalData | null`. */
export function periodChooserProps(modal: ChoosePeriodModalData | null): {
  visible: boolean;
  period: TimePeriod | null;
} {
  return { visible: modal != null, period: modal?.period ?? null };
}

export function PeriodChooser(props: PeriodChooserProps): ReactNode {
  const session = useOpenSession(props.visible);
  return <PeriodChooserBody key={session} {...props} />;
}

const INTERVALS: readonly IntervalType[] = [IntervalType.DAY, IntervalType.WEEK, IntervalType.MONTH, IntervalType.YEAR];

function intervalLabel(interval: IntervalType): string {
  switch (interval) {
    case IntervalType.DAY:
      return capitalizeLocal(t('days'));
    case IntervalType.WEEK:
      return capitalizeLocal(t('weeks'));
    case IntervalType.MONTH:
      return capitalizeLocal(t('months'));
    case IntervalType.YEAR:
      return capitalizeLocal(t('years'));
  }
}

function SectionTitle({ title, active, first }: { title: string; active: boolean; first?: boolean }): ReactNode {
  const { space } = useFern();
  return (
    <FText
      variant="overline"
      color={active ? 'primary' : 'textMuted'}
      style={{ marginTop: first ? 0 : space.xl, marginBottom: space.s }}
    >
      {title}
    </FText>
  );
}

function PeriodChooserBody({ visible, onDismiss, period, onSelect }: PeriodChooserProps): ReactNode {
  const { colors, radius, space } = useFern();
  const [draft, setDraft] = useState<TimePeriod | null>(period);
  const currentYear = todayUtc().year();
  const [year, setYear] = useState(period?.month != null ? (period.year ?? currentYear) : currentYear);
  const lastN = draft?.lastNRange ?? null;
  const [nText, setNText] = useState(lastN != null ? String(lastN.periodN) : '');
  const range = draft?.fromToRange ?? null;

  // ---- month
  const selectedMonth = draft?.month != null ? { m: draft.month.monthValue, y: draft.year ?? currentYear } : null;

  // ---- from / to (Kotlin FromToRange / IntervalFromToDate)
  const fromLocal = range?.from != null ? toLocalDateTime(range.from) : null;
  const toLocal = range?.to != null ? toLocalDateTime(range.to) : null;
  const setFrom = (from: LocalDateTime | null): void => {
    setDraft(
      TimePeriod({
        fromToRange:
          from == null && range?.to == null
            ? null
            : range != null
              ? { ...range, from: from != null ? toUTC(from) : null }
              : FromToTimeRange({ from: from != null ? toUTC(from) : null, to: null }),
      }),
    );
  };
  const setTo = (to: LocalDateTime | null): void => {
    setDraft(
      TimePeriod({
        fromToRange:
          range?.from == null && to == null
            ? null
            : range != null
              ? { ...range, to: to != null ? toUTC(to.plusDays(1).minusNanos(1)) : null }
              : FromToTimeRange({ from: null, to: to != null ? toUTC(to) : null }),
      }),
    );
  };
  // cancelling reports `initial ?? max ?? min` like the Kotlin cancel listeners (see `pickDate`)
  const pickDate = async (border: 'from' | 'to'): Promise<void> => {
    const current = border === 'from' ? fromLocal : toLocal;
    const other = border === 'from' ? toLocal : fromLocal;
    const min: LocalDate | null = border === 'to' ? (other?.toLocalDate().plusDays(1) ?? null) : null;
    const max: LocalDate | null = border === 'from' ? (other?.toLocalDate().minusDays(1) ?? null) : null;
    const date = await pickDay({ initial: current?.toLocalDate() ?? null, min, max });
    if (date != null) (border === 'from' ? setFrom : setTo)(date.atStartOfDay());
  };

  // ---- last N (Kotlin LastNPeriod)
  const setN = (text: string): void => {
    const digits = text.replace(/[^0-9]/g, '');
    setNText(digits);
    const n = digits === '' ? 0 : parseInt(digits, 10);
    setDraft(
      TimePeriod({
        lastNRange:
          lastN != null ? { ...lastN, periodN: n } : LastNTimeRange({ periodN: n, periodType: IntervalType.WEEK }),
      }),
    );
  };
  const setIntervalType = (t: IntervalType): void => {
    if (lastN == null) setNText('1');
    setDraft(
      TimePeriod({
        lastNRange: lastN != null ? { ...lastN, periodType: t } : LastNTimeRange({ periodN: 1, periodType: t }),
      }),
    );
  };

  // ---- all time (Kotlin AllTime)
  const allTimeActive = range != null && range.from == null && range.to != null && range.to.isAfter(nowInstant());

  const valid = draft != null && isValid(draft) && (draft.lastNRange == null || draft.lastNRange.periodN > 0);
  const confirm = (): void => {
    if (draft == null) return;
    setSelectedPeriod(draft);
    onDismiss();
    onSelect(draft);
  };

  const dateRow = (border: 'from' | 'to', value: LocalDateTime | null): ReactNode => {
    const label = border === 'from' ? t('from') : t('to');
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 52,
          borderRadius: radius.m,
          backgroundColor: colors.surfaceAlt,
          paddingLeft: space.l,
          paddingRight: space.xs,
          gap: space.s,
        }}
      >
        <Tappable
          onPress={() => void pickDate(border)}
          scale={false}
          accessibilityLabel={label}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 52 }}
        >
          <Icon icon={Icons.Calendar} size={18} color={value != null ? 'primary' : 'textSubtle'} />
          <FText variant="label" color="textMuted" style={{ width: 44 }}>
            {label}
          </FText>
          <FText variant="bodyStrong" color={value != null ? 'text' : 'textSubtle'} style={{ flex: 1 }}>
            {value != null ? formatDateOnlyWithYear(value.toLocalDate()) : t('add_date')}
          </FText>
        </Tappable>
        {value != null && (
          <IconButton
            icon={Icons.Close}
            label={`Clear ${label}`}
            size={36}
            onPress={() => (border === 'from' ? setFrom : setTo)(null)}
          />
        )}
      </View>
    );
  };

  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title="Choose period"
      footer={<Button label={t('set')} onPress={confirm} disabled={!valid} fullWidth />}
    >
      {/* month */}
      <SectionTitle title={t('choose_month')} active={selectedMonth != null} first />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon={Icons.ChevronLeft} label="Previous year" onPress={() => setYear(year - 1)} />
        <FText variant="h3" tabular>
          {String(year)}
        </FText>
        <IconButton icon={Icons.ChevronRight} label="Next year" onPress={() => setYear(year + 1)} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s, marginTop: space.s }}>
        {Month.monthsList().map((m) => {
          const on = selectedMonth != null && selectedMonth.m === m.monthValue && selectedMonth.y === year;
          return (
            <Tappable
              key={m.monthValue}
              onPress={() => setDraft(TimePeriod({ month: m, year }))}
              accessibilityLabel={`${m.name} ${year}`}
              accessibilityState={{ selected: on }}
              style={{
                width: '23%',
                flexGrow: 1,
                height: 44,
                borderRadius: radius.pill,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: on ? colors.primary : colors.surfaceAlt,
              }}
            >
              <FText variant="label" color={on ? 'onPrimary' : 'text'}>
                {m.name.substring(0, 3)}
              </FText>
            </Tappable>
          );
        })}
      </View>

      {/* custom range */}
      <SectionTitle title={t('or_custom_range')} active={range != null && !allTimeActive} />
      <View style={{ gap: space.s }}>
        {dateRow('from', fromLocal)}
        {dateRow('to', allTimeActive ? null : toLocal)}
      </View>

      {/* last N */}
      <SectionTitle title={t('or_in_the_last')} active={lastN != null} />
      <View style={{ gap: space.s }}>
        <TextField
          value={nText}
          onChangeText={setN}
          keyboardType="number-pad"
          placeholder="0"
          maxLength={4}
          icon={Icons.CalendarRange}
        />
        <Segmented
          options={INTERVALS.map((t) => ({ value: t, label: intervalLabel(t) }))}
          value={lastN?.periodType ?? IntervalType.WEEK}
          onChange={setIntervalType}
        />
      </View>

      {/* all time */}
      <SectionTitle title={t('or_all_time')} active={allTimeActive} />
      <Button
        label={allTimeActive ? t('unselect_all_time') : t('select_all_time')}
        icon={Icons.AllTime}
        variant={allTimeActive ? 'primary' : 'secondary'}
        size="m"
        onPress={() =>
          setDraft(
            TimePeriod({
              fromToRange: allTimeActive
                ? null
                : FromToTimeRange({ from: null, to: nowInstant().plusSeconds(24 * 60 * 60) }),
            }),
          )
        }
      />
    </Sheet>
  );
}
