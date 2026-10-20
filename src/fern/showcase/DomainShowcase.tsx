/**
 * Showcase sections for the domain components (`@ivy/fern/components`), rendered inside `DesignShowcase`. Every
 * component appears here with sample data; keep it in sync when adding components.
 */
import * as Result from 'effect/Result';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { TagId as TagIdOf, type Tag, type TagId } from '@ivy/data/model/Tag';
import {
  AccountCard,
  AccountEditSheet,
  AccountField,
  AccountPicker,
  AccountRow,
  AmountField,
  AmountSheet,
  CategoryEditSheet,
  CategoryPicker,
  CategoryRow,
  ColorPicker,
  CurrencyPicker,
  DateDividerRow,
  DateTimeField,
  DueSectionHeader,
  FormLabel,
  IconNameField,
  IconPicker,
  isDateDivider,
  isTransaction,
  LoanCard,
  PeriodChooser,
  ReorderItemLabel,
  ReorderSheet,
  TagPicker,
  timeServices,
  TransactionHistoryList,
  TransactionRow,
} from '@ivy/fern/components';
import { BudgetCard } from '@ivy/features/budgets/screens/BudgetCard';
import { Banner, Button, Col, ColorDot, ItemIcon, Row, SectionHeader, Sheet, useFern } from '@ivy/fern/ui';
import { Instant } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';
import { toDisplayShort, type TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import { makeSampleData, type SampleData } from './sampleData';

type Open =
  | 'history'
  | 'currency'
  | 'icon'
  | 'color'
  | 'account'
  | 'category'
  | 'period'
  | 'amount'
  | 'tags'
  | 'newAccount'
  | 'editAccount'
  | 'newCategory'
  | 'editCategory'
  | 'reorder'
  | null;

export function DomainShowcase(): ReactNode {
  const [data] = useState<SampleData>(makeSampleData);
  return <DomainSections data={data} />;
}

function DomainSections({ data }: { data: SampleData }): ReactNode {
  const { space } = useFern();
  const [open, setOpen] = useState<Open>(null);
  const [log, setLog] = useState('Pick something below');
  const [upExpanded, setUpExpanded] = useState(true);
  const [overExpanded, setOverExpanded] = useState(true);
  const [currency, setCurrency] = useState('EUR');
  const [icon, setIcon] = useState<string | null>('groceries');
  const [color, setColor] = useState<number>(0xff2e9e6b | 0);
  const [accountId, setAccountId] = useState<UUID | null>(data.accounts[0].id);
  const [categoryId, setCategoryId] = useState<UUID | null>(data.categories[0].id.value);
  const [period, setPeriod] = useState<TimePeriod>(data.period);
  const [amount, setAmount] = useState(24.5);
  const [tags, setTags] = useState<readonly Tag[]>(data.tags);
  const [tagQuery, setTagQuery] = useState('');
  const [fieldName, setFieldName] = useState('Groceries');
  const [selectedTags, setSelectedTags] = useState<readonly TagId[]>([data.tags[0].id]);
  const [order, setOrder] = useState(data.accountsData);
  const close = (): void => setOpen(null);
  const say = (s: string): void => setLog(s);
  const trnSay = (what: string) => (t: Transaction) => say(`${what}: ${t.title ?? t.type}`);

  const { converter, provider, formatter } = timeServices();
  const periodLabel = toDisplayShort(period, 1, converter, provider, formatter);

  const shownTags = tagQuery === '' ? tags : tags.filter((t) => t.name.value.includes(tagQuery));
  const opener = (label: string, o: Exclude<Open, null>): ReactNode => (
    <Button label={label} variant="secondary" size="s" onPress={() => setOpen(o)} />
  );

  const history = data.history;
  const dividers = history.filter(isDateDivider).map((d) => ({ date: d.date, income: d.income, expenses: d.expenses }));
  const rowsToday = history.slice(1, 3).filter(isTransaction);
  const rowsYesterday = history.slice(4, 6).filter(isTransaction);

  return (
    <View>
      <SectionHeader title="Domain · TransactionRow" />
      <Col gap="s">
        <DueSectionHeader
          kind="upcoming"
          count={data.upcoming.trns.length}
          income={data.upcoming.income}
          expenses={data.upcoming.expenses}
          currency={data.baseCurrency}
          expanded={upExpanded}
          onExpandedChange={setUpExpanded}
        />
        {upExpanded &&
          data.upcoming.trns.map((t) => (
            <TransactionRow
              key={t.id}
              transaction={t}
              accounts={data.accounts}
              categories={data.categories}
              baseCurrency={data.baseCurrency}
              onPress={trnSay('Open')}
              onPayOrGet={trnSay('Pay')}
              onSkip={trnSay('Skip')}
            />
          ))}
        <DueSectionHeader
          kind="overdue"
          count={data.overdue.trns.length}
          income={data.overdue.income}
          expenses={data.overdue.expenses}
          currency={data.baseCurrency}
          expanded={overExpanded}
          onExpandedChange={setOverExpanded}
          onSkipAll={() => say('Skip all overdue')}
        />
        {overExpanded &&
          data.overdue.trns.map((t) => (
            <TransactionRow
              key={t.id}
              transaction={t}
              accounts={data.accounts}
              categories={data.categories}
              baseCurrency={data.baseCurrency}
              onPress={trnSay('Open')}
              onPayOrGet={trnSay('Pay')}
              onSkip={trnSay('Skip')}
            />
          ))}
      </Col>
      {dividers[0] && <DateDividerRow {...dividers[0]} baseCurrency={data.baseCurrency} />}
      {rowsToday.map((t, i) => (
        <TransactionRow
          key={t.id}
          transaction={t}
          accounts={data.accounts}
          categories={data.categories}
          baseCurrency={data.baseCurrency}
          showAccountColor
          groupPosition={i === 0 ? 'first' : 'last'}
          onPress={trnSay('Open')}
          onPayOrGet={trnSay('Pay')}
          onAccountPress={(a) => say(`Account: ${a.name}`)}
          onCategoryPress={(c) => say(`Category: ${c.name.value}`)}
        />
      ))}
      {dividers[1] && <DateDividerRow {...dividers[1]} baseCurrency={data.baseCurrency} />}
      {rowsYesterday.map((t, i) => (
        <TransactionRow
          key={t.id}
          transaction={t}
          accounts={data.accounts}
          categories={data.categories}
          baseCurrency={data.baseCurrency}
          groupPosition={i === 0 ? 'first' : 'last'}
          onPress={trnSay('Open')}
          onPayOrGet={trnSay('Pay')}
        />
      ))}
      <Row style={{ marginTop: space.m }}>{opener('Open TransactionHistoryList', 'history')}</Row>

      <SectionHeader title="Domain · AccountCard / AccountRow" />
      <Col gap="s">
        {data.accountsData.slice(1).map((d) => (
          <AccountCard
            key={d.account.id.value}
            data={d}
            baseCurrency={data.baseCurrency}
            onPress={() => say(`Account card: ${d.account.name.value}`)}
          />
        ))}
        {data.accountsData.map((d, i) => (
          <AccountRow
            key={d.account.id.value}
            account={d.account}
            balance={d.balance}
            balanceBaseCurrency={d.balanceBaseCurrency}
            baseCurrency={data.baseCurrency}
            selected={i === 0}
            onPress={() => say(`Account row: ${d.account.name.value}`)}
          />
        ))}
      </Col>

      <SectionHeader title="Domain · CategoryRow" />
      <Col gap="s">
        <CategoryRow
          category={data.categories[0]}
          stats={data.categoriesData[0]}
          currency="EUR"
          onPress={() => say('Category card')}
        />
        <CategoryRow
          category={data.categories[3]}
          stats={data.categoriesData[1]}
          currency="EUR"
          variant="compact"
          onPress={() => say('Compact category')}
        />
        <CategoryRow category={data.categories[1]} selected onPress={() => say('Plain category row')} />
      </Col>

      <SectionHeader title="Domain · BudgetCard" />
      <Col gap="s">
        {data.budgets.map((b) => (
          <BudgetCard
            key={b.budget.id}
            data={b}
            baseCurrency={data.baseCurrency}
            categories={data.categories.map((c) => ({ id: c.id.value, name: c.name.value, color: c.color.value }))}
            onPress={() => say(`Budget: ${b.budget.name}`)}
          />
        ))}
      </Col>

      <SectionHeader title="Domain · LoanCard" />
      <Col gap="s">
        {data.loans.map((l) => (
          <LoanCard
            key={l.loan.id}
            data={l}
            account={data.accounts.find((a) => a.id === l.loan.accountId) ?? null}
            onPress={() => say(`Loan: ${l.loan.name}`)}
          />
        ))}
      </Col>

      <SectionHeader title="Domain · Form fields" />
      <IconNameField
        icon={icon}
        defaultIcon="category"
        color={color}
        name={fieldName}
        onName={setFieldName}
        placeholder="Name"
        autoFocus={false}
        onPickIcon={() => setOpen('icon')}
      />
      <FormLabel>Amount</FormLabel>
      <AmountField amount={amount} currency={currency} label="Amount" onPress={() => setOpen('amount')} />
      <FormLabel>Account</FormLabel>
      <AccountField
        account={data.accounts.find((a) => a.id === accountId) ?? null}
        onPress={() => setOpen('account')}
      />
      <FormLabel>Date</FormLabel>
      <DateTimeField
        dateTime={timeServices().provider.localNow()}
        onSetDate={() => say('Pick date')}
        onSetTime={() => say('Pick time')}
      />

      <SectionHeader title="Domain · Pickers & sheets" />
      <Banner tone="info" title={log} />
      <Row gap="s" wrap style={{ marginTop: space.m }}>
        {opener(`Currency: ${currency}`, 'currency')}
        {opener('Icon', 'icon')}
        {opener('Color', 'color')}
        {opener('Account', 'account')}
        {opener('Category', 'category')}
        {opener(`Period: ${periodLabel}`, 'period')}
        {opener(`Amount: ${amount}`, 'amount')}
        {opener(`Tags (${selectedTags.length})`, 'tags')}
        {opener('New account', 'newAccount')}
        {opener('Edit account', 'editAccount')}
        {opener('New category', 'newCategory')}
        {opener('Edit category', 'editCategory')}
        {opener('Reorder', 'reorder')}
      </Row>
      <Row gap="s" style={{ marginTop: space.m }}>
        <ItemIcon iconName={icon} color={color} />
        <ColorDot color={color} size={16} />
      </Row>

      {/* sheets */}
      <Sheet visible={open === 'history'} onDismiss={close} title="Transaction history" scroll={false}>
        <View style={{ height: 520, marginHorizontal: -space.gutter }}>
          <TransactionHistoryList
            history={data.history}
            upcoming={{ ...data.upcoming, expanded: upExpanded }}
            overdue={{ ...data.overdue, expanded: overExpanded }}
            baseCurrency={data.baseCurrency}
            accounts={data.accounts}
            categories={data.categories}
            showAccountColors
            onTransactionPress={trnSay('Open')}
            onPayOrGet={trnSay('Pay')}
            onSkip={trnSay('Skip')}
            onSkipAll={(ts) => say(`Skip all (${ts.length})`)}
            onUpcomingExpandedChange={setUpExpanded}
            onOverdueExpandedChange={setOverExpanded}
            bottomInset={24}
          />
        </View>
      </Sheet>
      <CurrencyPicker
        visible={open === 'currency'}
        onDismiss={close}
        selected={currency}
        onSelect={(code, c) => {
          setCurrency(code);
          say(`Currency: ${code} · ${c.name}`);
        }}
      />
      <IconPicker
        visible={open === 'icon'}
        onDismiss={close}
        selected={icon}
        color={color}
        onSelect={(i) => {
          setIcon(i);
          say(`Icon: ${i}`);
        }}
      />
      <ColorPicker
        visible={open === 'color'}
        onDismiss={close}
        selected={color}
        onSelect={(c) => {
          setColor(c);
          say(`Color: ${c}`);
        }}
      />
      <AccountPicker
        visible={open === 'account'}
        onDismiss={close}
        accounts={data.accounts}
        baseCurrency={data.baseCurrency}
        selectedId={accountId}
        onSelect={(a) => {
          setAccountId(a.id);
          say(`Account: ${a.name}`);
        }}
        onAddNew={() => setOpen('newAccount')}
      />
      <CategoryPicker
        visible={open === 'category'}
        onDismiss={close}
        categories={data.categories}
        selectedId={categoryId}
        onSelect={(c) => {
          setCategoryId(c.id.value);
          say(`Category: ${c.name.value}`);
        }}
        onClear={() => {
          setCategoryId(null);
          say('Category cleared');
        }}
        onAddNew={() => setOpen('newCategory')}
        onEdit={(c) => say(`Edit category: ${c.name.value}`)}
      />
      <PeriodChooser
        visible={open === 'period'}
        onDismiss={close}
        period={period}
        onSelect={(p) => {
          setPeriod(p);
          say(`Period: ${toDisplayShort(p, 1, converter, provider, formatter)}`);
        }}
      />
      <AmountSheet
        visible={open === 'amount'}
        onDismiss={close}
        title="Amount"
        currency="EUR"
        initialAmount={amount}
        allowNegative
        onConfirm={(v) => {
          setAmount(v);
          say(`Amount: ${v}`);
        }}
      />
      <TagPicker
        visible={open === 'tags'}
        onDismiss={close}
        tags={shownTags}
        selectedTagIds={selectedTags}
        onSearch={setTagQuery}
        onSelect={(t) => setSelectedTags([...selectedTags, t.id])}
        onDeselect={(t) => setSelectedTags(selectedTags.filter((id) => id.value !== t.id.value))}
        onCreate={(name) => {
          const n = Result.getOrNull(NotBlankTrimmedString.from(name));
          if (n != null) {
            setTags([
              ...tags,
              {
                id: TagIdOf(UUID.randomUUID()),
                name: n,
                description: null,
                color: ColorInt(0xff6b4dff | 0),
                icon: null,
                orderNum: tags.length,
                creationTimestamp: Instant.now(),
              },
            ]);
          }
          say(`Tag created: ${name}`);
        }}
        onEdit={(oldTag, newTag) => {
          setTags(tags.map((t) => (t.id.value === oldTag.id.value ? newTag : t)));
          say(`Tag renamed: ${newTag.name.value}`);
        }}
        onDelete={(t) => {
          setTags(tags.filter((x) => x.id.value !== t.id.value));
          say(`Tag deleted: ${t.name.value}`);
        }}
      />
      <AccountEditSheet
        visible={open === 'newAccount' || open === 'editAccount'}
        onDismiss={close}
        account={open === 'editAccount' ? data.accounts[1] : null}
        baseCurrency={data.baseCurrency}
        balance={open === 'editAccount' ? 8120.36 : 0}
        onCreate={(d) => say(`CreateAccountData: ${d.name} ${d.currency} ${d.balance} icon=${d.icon ?? '-'}`)}
        onEdit={(a, b) => say(`EditAccount: ${a.name} ${a.currency ?? ''} balance=${b} include=${a.includeInBalance}`)}
      />
      <CategoryEditSheet
        visible={open === 'newCategory' || open === 'editCategory'}
        onDismiss={close}
        category={open === 'editCategory' ? data.categories[2] : null}
        initial={{ name: fieldName, color, icon }}
        onCreate={(d) => say(`CreateCategoryData: ${d.name} icon=${d.icon ?? '-'}`)}
        onEdit={(c) => say(`EditCategory: ${c.name.value} icon=${c.icon?.id ?? '-'}`)}
      />
      <ReorderSheet
        visible={open === 'reorder'}
        onDismiss={close}
        items={order}
        keyOf={(d) => d.account.id.value}
        renderItem={(d) => (
          <ReorderItemLabel
            iconName={d.account.icon?.id ?? 'account'}
            color={d.account.color.value}
            title={d.account.name.value}
            subtitle={d.account.asset.code}
          />
        )}
        onReordered={(list) => {
          setOrder(list);
          say(`Reordered: ${list.map((d) => d.account.name.value).join(', ')}`);
        }}
      />
    </View>
  );
}
