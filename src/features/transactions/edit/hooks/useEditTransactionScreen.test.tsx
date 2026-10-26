/**
 * The edit-transaction screen state end to end (Kotlin `EditTransactionViewModel` flows) on an in-memory database:
 * start (new / existing / no accounts), create + save, edit mode explicit save, transfer validation toasts, exchange-rate
 * card, pay planned payment, tags, delete, back with unsaved changes ("Discard changes?").
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { Instant, LocalDate, LocalTime, ZoneId } from '@js-joda/core';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { resetClock, setClock } from '@fern/core/time/clock';
import { encodeDay, encodeTime } from '@fern/core/time/pickers';
import { ToastAndroid } from 'react-native';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { account, category, transaction } from '../../../../../test/featureFixtures';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../../test/db/inMemoryDb';
import { routerStub } from '../../../../../test/stubs/expo-router';
import { backHandlerStub } from '../../../../../test/stubs/react-native';
import { connectQueryInvalidation, queryClient } from '@fern/core/query';
import { prefs, PrefKey } from '@fern/core/storage/prefs';
import * as accounts from '@fern/features/accounts/data/accounts';
import * as categories from '@fern/features/categories/data/categories';
import { saveRates } from '@fern/features/exchange-rates/data/exchangeRates';
import * as settings from '@fern/features/settings/data/settings';
import * as tags from '@fern/features/tags/data/tags';
import * as transactions from '@fern/features/transactions/data/transactions';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { EditTransactionScreen } from '@fern/navigation/Screens';
import { useEditTransactionScreen } from './useEditTransactionScreen';

type Screen = ReturnType<typeof useEditTransactionScreen>;

const { EXPENSE, INCOME, TRANSFER } = TransactionType;
const USD = '0a000000-0000-0000-0000-0000000000b1';
const USD2 = '0a000000-0000-0000-0000-0000000000b2';
const EUR = '0a000000-0000-0000-0000-0000000000b3';
const FOOD = '0c000000-0000-0000-0000-0000000000d1';
const T2020 = Instant.parse('2020-06-15T10:00:00Z');
const T2030 = Instant.parse('2030-01-01T09:00:00Z');

let renderer: ReactTestRenderer | null = null;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function settle(): Promise<void> {
  for (let i = 0; i < 30; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

async function render(screen: EditTransactionScreen): Promise<{ current: () => Screen }> {
  let latest!: Screen;
  function Probe({ onRender }: { onRender: (state: Screen) => void }): null {
    onRender(useEditTransactionScreen(screen));
    return null;
  }
  await act(async () => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <Probe onRender={(state) => (latest = state)} />
      </QueryClientProvider>,
    );
  });
  await settle();
  return { current: () => latest };
}

const newScreen = (type: TransactionType = EXPENSE, extras: { accountId?: string; categoryId?: string } = {}) =>
  EditTransactionScreen({ initialTransactionId: null, type, ...extras });
const editScreen = (id: string) => EditTransactionScreen({ initialTransactionId: id, type: EXPENSE });

describe('useEditTransactionScreen', () => {
  beforeAll(async () => {
    await openInMemoryDatabase();
    connectQueryInvalidation();
    await settings.save({
      theme: settings.Theme.AUTO,
      currency: 'USD',
      bufferAmount: 0,
      name: '',
      isSynced: false,
      isDeleted: false,
      id: '05000000-0000-0000-0000-000000000002',
    });
    await categories.save(category(FOOD, 'Food', 0));
    await saveRates([{ baseCurrency: 'USD', currency: 'EUR', rate: 0.5, manualOverride: false }]);
  });

  afterAll(() => closeInMemoryDatabase());

  beforeEach(() => {
    routerStub.reset();
    routerStub.stack = ['/main', '/edit-transaction'];
    prefs.remove(PrefKey.lastSelectedAccountId);
  });

  afterEach(async () => {
    await act(async () => renderer?.unmount());
    renderer = null;
    queryClient.clear();
    vi.restoreAllMocks();
    resetClock();
  });

  it('no accounts: closes the screen; opened from a shortcut (nothing below) → Main', async () => {
    routerStub.stack = ['/'];
    await render(newScreen());
    expect(routerStub.calls).toEqual(['replace /main']);
  });

  it('new transaction: last selected account, screen type / category; Add saves and closes', async () => {
    await accounts.saveMany([account(USD, 'USD', 0), account(USD2, 'USD', 1), account(EUR, 'EUR', 2)]);
    prefs.setString(PrefKey.lastSelectedAccountId, USD2);
    const screen = await render(newScreen(INCOME, { categoryId: FOOD }));
    expect(screen.current()).toMatchObject({
      editMode: false,
      transactionType: INCOME,
      amount: 0,
      currency: 'USD',
      dateTime: null,
      hasChanges: false,
    });
    expect(screen.current().account?.id).toBe(USD2);
    expect(screen.current().category?.name).toBe('Food');
    expect(screen.current().accounts.map((it) => it.id)).toEqual([USD, USD2, EUR]);

    // zero amount: silently not saved
    await act(async () => screen.current().save());
    await settle();
    expect(routerStub.calls).toEqual([]);

    await act(async () => screen.current().onAmountChanged(12.5));
    await act(async () => screen.current().onTitleChanged('  Salary '));
    await settle();
    expect(await transactions.findAll()).toEqual([]); // create mode: nothing saved yet

    const before = Date.now();
    await act(async () => screen.current().save());
    await settle();
    const [saved] = await transactions.findAll();
    expect(saved).toMatchObject({
      accountId: USD2,
      type: INCOME,
      amount: 12.5,
      title: 'Salary',
      categoryId: FOOD,
      toAccountId: null,
      toAmount: null,
      dueDate: null,
      isSynced: true,
    });
    expect(saved!.dateTime!.toEpochMilli()).toBeGreaterThanOrEqual(before - 1000);
    expect(routerStub.calls).toEqual(['back']);
  });

  it('a double tap on Add saves one transaction and closes only this screen', async () => {
    await transactions.deleteAll();
    await accounts.saveMany([account(USD, 'USD', 0)]);
    routerStub.stack = ['/main', '/transactions', '/edit-transaction'];
    const screen = await render(newScreen(EXPENSE));
    await act(async () => screen.current().onAmountChanged(3));
    await settle();
    const before = (await transactions.findAll()).length;
    await act(async () => {
      screen.current().save();
      screen.current().save();
    });
    await settle();
    expect((await transactions.findAll()).length).toBe(before + 1);
    expect(routerStub.calls).toEqual(['back']);
    expect(routerStub.stack).toEqual(['/main', '/transactions']);
  });

  it('a double tap on Duplicate / Delete / Pay acts once and closes only this screen', async () => {
    await transactions.deleteAll();
    await accounts.saveMany([account(USD, 'USD', 0)]);
    const t = transaction(EXPENSE, USD, 6, null, { title: 'Hotel', dateTime: T2020 });
    await transactions.save(t);
    const twice = async (action: () => void) => {
      routerStub.reset();
      routerStub.stack = ['/main', '/transactions', '/edit-transaction'];
      await act(async () => {
        action();
        action();
      });
      await settle();
      expect(routerStub.calls).toEqual(['back']);
    };

    let screen = await render(editScreen(t.id));
    await twice(() => screen.current().duplicate());
    expect((await transactions.findAll()).filter((it) => it.title === 'Hotel')).toHaveLength(2);
    await act(async () => renderer?.unmount());

    const planned = transaction(EXPENSE, USD, 3, null, { dateTime: null, dueDate: T2030 });
    await transactions.save(planned);
    screen = await render(editScreen(planned.id));
    await twice(() => screen.current().onPayPlannedPayment());
    await act(async () => renderer?.unmount());

    screen = await render(editScreen(t.id));
    await twice(() => screen.current().delete());
  });

  it('edit mode: changes stay in the form until Save (explicit save), which stores them all and closes', async () => {
    const t = transaction(EXPENSE, USD, 5, null, { title: 'Bus', dateTime: T2020 });
    await transactions.save(t);
    const screen = await render(editScreen(t.id));
    expect(screen.current()).toMatchObject({ editMode: true, amount: 5, initialTitle: 'Bus', dateTime: T2020 });
    expect(screen.current().hasChanges).toBe(false);

    await act(async () => screen.current().onTitleChanged('Train '));
    await settle();
    expect(screen.current().hasChanges).toBe(true);
    await act(async () => screen.current().onAccountChanged((await accounts.findById(USD2))!));
    await act(async () => screen.current().onDescriptionChanged(' note '));
    await act(async () => screen.current().onCategoryChanged(screen.current().categories[0]!));
    await settle();
    expect(prefs.getString(PrefKey.lastSelectedAccountId, null)).toBe(USD2);
    // nothing stored yet
    expect(await transactions.findById(t.id)).toMatchObject({ title: 'Bus', accountId: USD, description: null });
    expect(routerStub.calls).toEqual([]);

    await act(async () => screen.current().save());
    await settle();
    expect(await transactions.findById(t.id)).toMatchObject({
      title: 'Train',
      amount: 5,
      dateTime: T2020,
      accountId: USD2,
      description: 'note',
      categoryId: FOOD,
    });
    expect(screen.current().hasChanges).toBe(false);
    expect(routerStub.calls).toEqual(['back']);
  });

  it('edit mode: Discard leaves the stored transaction exactly as it was (tags too); Delete deletes it', async () => {
    const t = transaction(EXPENSE, USD, 5, null, { title: 'Bus', dateTime: T2020 });
    await transactions.save(t);
    const screen = await render(editScreen(t.id));
    await act(async () => screen.current().createTag('Commute'));
    await settle();
    await act(async () => screen.current().selectTag(screen.current().tags.find((it) => it.name === 'commute')!));
    await act(async () => screen.current().onAmountChanged(50));
    await act(async () => screen.current().onAccountChanged((await accounts.findById(EUR))!));
    await act(async () => screen.current().onSetTransactionType(INCOME));
    await settle();
    expect(screen.current().hasChanges).toBe(true);
    await act(async () => screen.current().close());
    expect(screen.current().discardDialogVisible).toBe(true);
    await act(async () => screen.current().discard());
    expect(routerStub.calls).toEqual(['back']);
    expect(await transactions.findById(t.id)).toEqual(t);
    expect(await tags.findTagsByAssociatedId(t.id)).toEqual([]);

    await act(async () => renderer?.unmount());
    routerStub.reset();
    routerStub.stack = ['/main', '/edit-transaction'];
    const again = await render(editScreen(t.id));
    await act(async () => again.current().delete());
    await settle();
    expect(await transactions.findById(t.id)).toBeNull();
    expect(routerStub.calls).toEqual(['back']);
  });

  it('transfer: toasts for a missing / same destination; exchange-rate card for another currency', async () => {
    const toast = vi.spyOn(ToastAndroid, 'show');
    const screen = await render(newScreen(EXPENSE, { accountId: USD }));
    await act(async () => screen.current().onAmountChanged(10));
    await act(async () => screen.current().onSetTransactionType(TRANSFER));
    await act(async () => screen.current().save());
    expect(toast).toHaveBeenLastCalledWith('Select the transfer destination', ToastAndroid.LONG);

    await act(async () => screen.current().onToAccountChanged((await accounts.findById(USD))!));
    await settle();
    await act(async () => screen.current().save());
    expect(toast).toHaveBeenLastCalledWith(
      'Select a different destination account for the transfer',
      ToastAndroid.LONG,
    );

    await act(async () => screen.current().onToAccountChanged((await accounts.findById(EUR))!));
    await settle();
    expect(screen.current().customExchangeRateState).toEqual({
      showCard: true,
      toCurrencyCode: 'EUR',
      fromCurrencyCode: 'USD',
      exchangeRate: 0.5,
      convertedAmount: 5,
    });
    await act(async () => screen.current().updateExchangeRate(0.8));
    await settle();
    expect(screen.current().customExchangeRateState).toMatchObject({ exchangeRate: 0.8, convertedAmount: 8 });

    await act(async () => screen.current().save());
    await settle();
    const saved = (await transactions.findAll()).find((it) => it.type === TRANSFER);
    expect(saved).toMatchObject({ accountId: USD, toAccountId: EUR, amount: 10, toAmount: 8 });
    expect(routerStub.calls).toEqual(['back']);
  });

  it('transfer to a currency without a rate: no 1:1 amount, Save needs a rate first', async () => {
    const JPY = '0a000000-0000-0000-0000-0000000000b9';
    await accounts.save(account(JPY, 'JPY', 3));
    const toast = vi.spyOn(ToastAndroid, 'show');
    const screen = await render(newScreen(TRANSFER, { accountId: USD }));
    await act(async () => screen.current().onAmountChanged(10));
    await act(async () => screen.current().onToAccountChanged((await accounts.findById(JPY))!));
    await settle();
    expect(screen.current().customExchangeRateState).toMatchObject({ exchangeRate: null, convertedAmount: null });
    expect(screen.current().exchangeRateMissing).toBe(true);
    await act(async () => screen.current().save());
    await settle();
    expect(toast).toHaveBeenLastCalledWith('Set the exchange rate of the transfer first', ToastAndroid.LONG);
    expect((await transactions.findAll()).some((it) => it.toAccountId === JPY)).toBe(false);

    await act(async () => screen.current().updateExchangeRate(150.25));
    await settle();
    expect(screen.current().exchangeRateMissing).toBe(false);
    await act(async () => screen.current().save());
    await settle();
    // 1,502.5 JPY rounded to the currency's 0 decimals (HALF_EVEN)
    expect((await transactions.findAll()).find((it) => it.toAccountId === JPY)).toMatchObject({
      type: TRANSFER,
      amount: 10,
      toAmount: 1502,
    });
  });

  it('loaded transfer: destination account and its exchange rate', async () => {
    const t = transaction(TRANSFER, USD, 4, null, { toAccountId: EUR, toAmount: 2, dateTime: T2020 });
    await transactions.save(t);
    const screen = await render(editScreen(t.id));
    expect(screen.current().toAccount?.id).toBe(EUR);
    expect(screen.current().customExchangeRateState).toEqual({
      showCard: true,
      exchangeRate: 0.5,
      convertedAmount: 2,
      toCurrencyCode: 'EUR',
      fromCurrencyCode: 'USD',
    });
  });

  it('planned payment: Pay → paid now, saved and closed', async () => {
    const t = transaction(EXPENSE, USD, 3, null, { dateTime: null, dueDate: T2030 });
    await transactions.save(t);
    const screen = await render(editScreen(t.id));
    expect(screen.current()).toMatchObject({ dueDate: T2030, dateTime: null });
    await act(async () => screen.current().onPayPlannedPayment());
    await settle();
    const paid = await transactions.findById(t.id);
    expect(paid).toMatchObject({ dueDate: null, paidForDateTime: T2030 });
    expect(paid?.dateTime).not.toBeNull();
    expect(routerStub.calls).toEqual(['back']);
  });

  it('planned payment: cancelling the due-date dialog changes nothing; a picked day is due at noon', async () => {
    setClock({ zone: ZoneId.of('Asia/Dhaka') });
    const due = Instant.parse('2030-01-01T03:37:00Z'); // 09:37 in Dhaka (a rule started "now")
    const t = transaction(EXPENSE, USD, 3, null, { dateTime: null, dueDate: due });
    await transactions.save(t);
    const screen = await render(editScreen(t.id));
    let answer: LocalDate | null = null;
    vi.spyOn(DateTimePickerAndroid, 'open').mockImplementation((props) => {
      if (answer == null) props.onDismiss?.();
      else props.onValueChange?.({ nativeEvent: { timestamp: 0, utcOffset: 0 } } as never, encodeDay(answer));
    });
    await act(async () => screen.current().onChangeDueDate());
    await settle();
    expect(screen.current().dueDate).toEqual(due);
    expect((await transactions.findById(t.id))?.dueDate).toEqual(due);

    answer = LocalDate.of(2030, 1, 5);
    await act(async () => screen.current().onChangeDueDate());
    await settle();
    expect(screen.current().dueDate?.toString()).toBe('2030-01-05T06:00:00Z');
  });

  it('date then time: the picked day keeps the picked time; a time in the DST gap moves forward', async () => {
    setClock({ now: Instant.parse('2024-03-12T20:00:00Z'), zone: ZoneId.of('America/Los_Angeles') });
    const t = transaction(EXPENSE, USD, 4, null, { dateTime: Instant.parse('2024-03-12T20:00:00Z') });
    await transactions.save(t);
    const screen = await render(editScreen(t.id));
    let answer: LocalDate | LocalTime = LocalDate.of(2024, 3, 10);
    vi.spyOn(DateTimePickerAndroid, 'open').mockImplementation((props) => {
      const value = answer instanceof LocalDate ? encodeDay(answer) : encodeTime(answer);
      props.onValueChange?.({ nativeEvent: { timestamp: 0, utcOffset: 0 } } as never, value);
    });
    await act(async () => screen.current().onChangeDate());
    await settle();
    // 13:00 PDT on Mar 10
    expect(screen.current().dateTime?.toString()).toBe('2024-03-10T20:00:00Z');
    answer = LocalTime.of(2, 30);
    await act(async () => screen.current().onChangeTime());
    await settle();
    // 02:30 doesn't exist on Mar 10 in Los Angeles: 03:30 PDT, still Mar 10
    expect(screen.current().dateTime?.toString()).toBe('2024-03-10T10:30:00Z');
  });

  it('tags: create, pick / unpick in the form (linked on save), debounced search; duplicate saves, copies them', async () => {
    const t = transaction(EXPENSE, USD, 6, null, { title: 'Hotel', dateTime: T2020 });
    await transactions.save(t);
    const screen = await render(editScreen(t.id));
    await act(async () => screen.current().createTag('Trip'));
    await settle();
    const trip = screen.current().tags.find((it) => it.name === 'trip')!;
    expect(trip).toBeDefined();

    await act(async () => screen.current().selectTag(trip));
    await settle();
    expect(screen.current().transactionAssociatedTags).toEqual([trip.id]);
    expect(screen.current().hasChanges).toBe(true);
    expect(await tags.findTagsByAssociatedId(t.id)).toEqual([]); // in the form until saved
    await act(async () => screen.current().deselectTag(trip));
    expect(screen.current().transactionAssociatedTags).toEqual([]);
    expect(screen.current().hasChanges).toBe(false);
    await act(async () => screen.current().selectTag(trip));

    const allTags = screen.current().tags.length;
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    try {
      await act(async () => screen.current().searchTags('zz'));
      expect(screen.current().tags).toHaveLength(allTags); // not yet: 500 ms
      await act(async () => {
        vi.advanceTimersByTime(500);
      });
    } finally {
      vi.useRealTimers();
    }
    await settle();
    expect(screen.current().tags).toEqual([]);

    // Duplicate on an edited form saves the edits first, then copies the saved transaction
    await act(async () => screen.current().onAmountChanged(8));
    await settle();
    await act(async () => screen.current().duplicate());
    await settle();
    expect(await transactions.findById(t.id)).toMatchObject({ amount: 8 });
    expect((await tags.findTagsByAssociatedId(t.id)).map((it) => it.name)).toEqual(['trip']);
    const copy = (await transactions.findAll()).find((it) => it.title === 'Hotel' && it.id !== t.id)!;
    expect(copy.amount).toBe(8);
    expect((await tags.findTagsByAssociatedId(copy.id)).map((it) => it.name)).toEqual(['trip']);
    expect(routerStub.calls).toEqual(['back']);
  });

  it('edit mode: unpicking a stored tag removes its link on Save; deleting a picked tag is not an unsaved change', async () => {
    const t = transaction(EXPENSE, USD, 6, null, { title: 'Museum', dateTime: T2020 });
    await transactions.save(t);
    const screen = await render(editScreen(t.id));
    for (const name of ['Art', 'Weekend']) {
      await act(async () => screen.current().createTag(name));
      await settle();
    }
    const art = screen.current().tags.find((it) => it.name === 'art')!;
    const weekend = screen.current().tags.find((it) => it.name === 'weekend')!;
    await act(async () => {
      screen.current().selectTag(art);
      screen.current().selectTag(weekend);
    });
    await act(async () => screen.current().onTitleChanged('Museum'));
    // Save on a form with only tag changes
    await act(async () => screen.current().save());
    await settle();
    expect((await tags.findTagsByAssociatedId(t.id)).map((it) => it.name).sort()).toEqual(['art', 'weekend']);
    await act(async () => renderer?.unmount());
    routerStub.reset();
    routerStub.stack = ['/main', '/edit-transaction'];

    const again = await render(editScreen(t.id));
    expect(again.current().transactionAssociatedTags).toHaveLength(2);
    await act(async () => again.current().deleteTag(weekend)); // deletes the tag and its links everywhere
    await settle();
    expect(again.current().transactionAssociatedTags).toEqual([art.id]);
    expect(again.current().hasChanges).toBe(false);
    await act(async () => again.current().deselectTag(art));
    expect(again.current().hasChanges).toBe(true);
    await act(async () => again.current().save());
    await settle();
    expect(await tags.findTagsByAssociatedId(t.id)).toEqual([]);
    expect(routerStub.calls).toEqual(['back']);
  });

  it('double tap: Add / Pay / Duplicate / Delete run once (one write, one back), Add again after a failure', async () => {
    // Add: the second tap (before the first save finished) neither saves again nor closes the screen below
    const screen = await render(newScreen(EXPENSE, { accountId: USD }));
    await act(async () => screen.current().onAmountChanged(4.25));
    await settle();
    await act(async () => {
      screen.current().save();
      screen.current().save();
    });
    expect(screen.current().closing).toBe(true);
    await settle();
    expect((await transactions.findAll()).filter((it) => it.amount === 4.25)).toHaveLength(1);
    expect(routerStub.calls).toEqual(['back']);
    await act(async () => renderer?.unmount());

    // Pay twice → paid once, one back
    routerStub.reset();
    routerStub.stack = ['/main', '/edit-transaction'];
    const planned = transaction(EXPENSE, USD, 3, null, { dateTime: null, dueDate: T2030 });
    await transactions.save(planned);
    const pay = await render(editScreen(planned.id));
    await act(async () => {
      pay.current().onPayPlannedPayment();
      pay.current().onPayPlannedPayment();
    });
    await settle();
    expect(routerStub.calls).toEqual(['back']);
    await act(async () => renderer?.unmount());

    // Duplicate twice → one copy, one back
    routerStub.reset();
    routerStub.stack = ['/main', '/edit-transaction'];
    const original = transaction(EXPENSE, USD, 8, null, { title: 'Twice', dateTime: T2020 });
    await transactions.save(original);
    const dup = await render(editScreen(original.id));
    await act(async () => {
      dup.current().duplicate();
      dup.current().duplicate();
    });
    await settle();
    expect((await transactions.findAll()).filter((it) => it.title === 'Twice')).toHaveLength(2);
    expect(routerStub.calls).toEqual(['back']);
    await act(async () => renderer?.unmount());

    // Delete twice → one back
    routerStub.reset();
    routerStub.stack = ['/main', '/edit-transaction'];
    const del = await render(editScreen(original.id));
    await act(async () => {
      del.current().delete();
      del.current().delete();
    });
    await settle();
    expect(await transactions.findById(original.id)).toBeNull();
    expect(routerStub.calls).toEqual(['back']);
    await act(async () => renderer?.unmount());

    // a failed write reopens Add
    routerStub.reset();
    routerStub.stack = ['/main', '/edit-transaction'];
    const retry = await render(newScreen(EXPENSE, { accountId: USD }));
    await act(async () => retry.current().onAmountChanged(2));
    await settle();
    const write = vi.spyOn(transactions, 'save').mockRejectedValueOnce(new Error('disk full'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await act(async () => retry.current().save());
    await settle();
    expect(write).toHaveBeenCalledTimes(1);
    expect(routerStub.calls).toEqual([]);
    expect(retry.current().closing).toBe(false);
    await act(async () => retry.current().save());
    await settle();
    expect(routerStub.calls).toEqual(['back']);
  });

  it('create category from the sheet selects it', async () => {
    const screen = await render(newScreen(EXPENSE, { accountId: USD }));
    expect(screen.current().category).toBeNull();
    await act(async () => screen.current().createCategory({ name: 'Rent', color: 0xff112233 | 0, icon: null }));
    await settle();
    expect(screen.current().category?.name).toBe('Rent');
    expect(screen.current().categories.map((it) => it.name)).toContain('Rent');
  });

  /** A hardware back press; `true` = the screen handled it (no pop). */
  async function pressBack(): Promise<boolean> {
    let handled = false;
    await act(async () => {
      handled = backHandlerStub.press();
    });
    return handled;
  }

  it('back on an untouched new transaction closes right away (hardware back and the close button)', async () => {
    const screen = await render(newScreen(EXPENSE, { accountId: USD, categoryId: FOOD }));
    expect(await pressBack()).toBe(false); // not handled: Expo Router pops the screen
    await act(async () => screen.current().close());
    expect(screen.current().discardDialogVisible).toBe(false);
    expect(routerStub.calls).toEqual(['back']);
  });

  it('back on a changed new transaction asks "Discard changes?": Keep editing stays, Discard closes unsaved', async () => {
    const before = (await transactions.findAll()).length;
    const screen = await render(newScreen(EXPENSE, { accountId: USD }));
    // a change undone is no change
    await act(async () => screen.current().onTitleChanged('Taxi'));
    await act(async () => screen.current().onTitleChanged(''));
    expect(await pressBack()).toBe(false);

    await act(async () => screen.current().onAmountChanged(7));
    await settle();
    expect(await pressBack()).toBe(true);
    expect(screen.current().discardDialogVisible).toBe(true);
    await act(async () => screen.current().keepEditing());
    expect(screen.current().discardDialogVisible).toBe(false);
    expect(screen.current().amount).toBe(7);
    expect(routerStub.calls).toEqual([]);

    await act(async () => screen.current().close());
    expect(screen.current().discardDialogVisible).toBe(true);
    await act(async () => {
      screen.current().discard();
      screen.current().discard();
    });
    expect(routerStub.calls).toEqual(['back']);
    expect(await transactions.findAll()).toHaveLength(before);
  });

  it('a tag picked on a new transaction is a change too; discarding it leaves no tag links', async () => {
    const linksBefore = (await tags.findAllAssociations()).length;
    const screen = await render(newScreen(EXPENSE, { accountId: USD }));
    await act(async () => screen.current().createTag('Work'));
    await settle();
    expect(await pressBack()).toBe(false);
    await act(async () => screen.current().selectTag(screen.current().tags.find((it) => it.name === 'work')!));
    await settle();
    expect(screen.current().transactionAssociatedTags).toHaveLength(1);
    expect(await tags.findAllAssociations()).toHaveLength(linksBefore); // in the form only
    expect(await pressBack()).toBe(true);
    expect(screen.current().discardDialogVisible).toBe(true);
    await act(async () => screen.current().discard());
    await settle();
    expect(await tags.findAllAssociations()).toHaveLength(linksBefore);
  });

  it('a new transaction links its picked tags when it is saved (deselected / deleted ones not)', async () => {
    const screen = await render(newScreen(EXPENSE, { accountId: USD }));
    for (const name of ['Gift', 'Family', 'Old']) {
      await act(async () => screen.current().createTag(name));
      await settle();
    }
    const tag = (name: string) => screen.current().tags.find((it) => it.name === name)!;
    const [gift, family, old] = [tag('gift'), tag('family'), tag('old')];
    await act(async () => {
      screen.current().selectTag(gift);
      screen.current().selectTag(family);
      screen.current().selectTag(old);
      screen.current().deselectTag(family);
    });
    await act(async () => screen.current().deleteTag(old));
    await settle();
    expect(screen.current().transactionAssociatedTags).toEqual([gift.id]);
    await act(async () => screen.current().onAmountChanged(25));
    await act(async () => screen.current().onTitleChanged('Present'));
    await settle();
    await act(async () => screen.current().save());
    await settle();
    const saved = (await transactions.findAll()).find((it) => it.title === 'Present')!;
    expect((await tags.findTagsByAssociatedId(saved.id)).map((it) => it.name)).toEqual(['gift']);
    expect(routerStub.calls).toEqual(['back']);
  });

  it('opened from a shortcut / deep link (nothing below): back goes to Main, after the discard question', async () => {
    routerStub.stack = ['/edit-transaction'];
    await render(newScreen(EXPENSE, { accountId: USD }));
    expect(await pressBack()).toBe(true); // not leaving the app
    expect(routerStub.calls).toEqual(['replace /main']);

    await act(async () => renderer?.unmount());
    routerStub.reset();
    routerStub.stack = ['/edit-transaction'];
    const changed = await render(newScreen(EXPENSE, { accountId: USD }));
    await act(async () => changed.current().onAmountChanged(3));
    await settle();
    expect(await pressBack()).toBe(true);
    expect(changed.current().discardDialogVisible).toBe(true);
    expect(routerStub.calls).toEqual([]);
    await act(async () => changed.current().discard());
    expect(routerStub.calls).toEqual(['replace /main']);
  });

  it('edit mode: an untouched existing transaction closes right away; a change undone is no change', async () => {
    const t = transaction(EXPENSE, USD, 9, null, { title: 'Lunch', dateTime: T2020 });
    await transactions.save(t);
    const screen = await render(editScreen(t.id));
    expect(await pressBack()).toBe(false);
    await act(async () => screen.current().onTitleChanged('Dinner'));
    expect(screen.current().hasChanges).toBe(true);
    await act(async () => screen.current().onTitleChanged(' Lunch'));
    expect(screen.current().hasChanges).toBe(false);
    expect(await pressBack()).toBe(false);

    // an invalid edit (zero amount): Save does nothing, back asks
    await act(async () => screen.current().onAmountChanged(0));
    await settle();
    await act(async () => screen.current().save());
    await settle();
    expect(routerStub.calls).toEqual([]);
    expect(await pressBack()).toBe(true);
    expect(screen.current().discardDialogVisible).toBe(true);
    await act(async () => screen.current().discard());
    expect(routerStub.calls).toEqual(['back']);
    expect(await transactions.findById(t.id)).toEqual(t);
  });

  it('planned payment: Save keeps the screen open (Pay next); Pay on an edited form pays with the edits', async () => {
    const t = transaction(EXPENSE, USD, 3, null, { title: 'Rent', dateTime: null, dueDate: T2030 });
    await transactions.save(t);
    const screen = await render(editScreen(t.id));
    await act(async () => screen.current().onAmountChanged(4));
    await settle();
    expect(screen.current().hasChanges).toBe(true); // the screen shows Save instead of Pay
    await act(async () => screen.current().save(false));
    await settle();
    expect(await transactions.findById(t.id)).toMatchObject({ amount: 4, dueDate: T2030, dateTime: null });
    expect(screen.current().hasChanges).toBe(false);
    expect(routerStub.calls).toEqual([]);

    // edited again, paid without saving first: one write with the edits, paid, closed
    await act(async () => screen.current().onTitleChanged('Rent May'));
    await act(async () => screen.current().onPayPlannedPayment());
    await settle();
    const paid = await transactions.findById(t.id);
    expect(paid).toMatchObject({ title: 'Rent May', amount: 4, dueDate: null, paidForDateTime: T2030 });
    expect(paid?.dateTime).not.toBeNull();
    expect(routerStub.calls).toEqual(['back']);
  });

  it('planned payment: Pay on an invalid edit (zero amount) neither pays nor closes', async () => {
    const t = transaction(EXPENSE, USD, 3, null, { dateTime: null, dueDate: T2030 });
    await transactions.save(t);
    const screen = await render(editScreen(t.id));
    await act(async () => screen.current().onAmountChanged(0));
    await settle();
    await act(async () => screen.current().onPayPlannedPayment());
    await settle();
    expect(await transactions.findById(t.id)).toEqual(t);
    expect(screen.current().closing).toBe(false);
    expect(routerStub.calls).toEqual([]);
  });
});
