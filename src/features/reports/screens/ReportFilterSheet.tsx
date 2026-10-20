// UI: Fresh UI (Fern). Functional reference: Kotlin `feature/reports` FilterOverlay (a full-screen overlay there; a
// Sheet here). The filter logic (local `ReportFilter`, toggles, sorting by orderNum, min/max `> 0`) follows Kotlin.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { TransactionType } from '@ivy/base/model/TransactionType';
import type { Category } from '@ivy/data/model/Category';
import type { Tag, TagId } from '@ivy/data/model/Tag';
import { AmountSheet, PeriodChooser, TagPicker, timeServices, useOpenSession } from '@ivy/fern/components';
import {
  Button,
  Chip,
  ColorDot,
  Divider,
  FText,
  Icons,
  MoneyText,
  Sheet,
  Tappable,
  TextField,
  useFern,
  type FernIcon,
} from '@ivy/fern/ui';
import { toDisplayLong } from '@ivy/legacy/data/model/TimePeriod';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { capitalizeLocal } from '@ivy/legacy/utils/UtilExt';
import { t } from '@ivy/core/i18n';
import { useLegacyValue } from '@ivy/core/legacy';
import { emptyFilter, type ReportFilter, validate } from '../logic/reportFilter';

export interface ReportFilterSheetProps {
  visible: boolean;
  onDismiss: () => void;
  baseCurrency: string;
  accounts: readonly Account[];
  categories: readonly Category[];
  allTags: readonly Tag[];
  /** the applied filter (`state.filter`); the sheet edits a local copy */
  filter: ReportFilter | null;
  /** applies the filter (null = "Clean filter") */
  onSetFilter: (filter: ReportFilter | null) => void;
  /** tag search (debounced by the screen) */
  onTagSearch: (query: string) => void;
}

/** Kotlin `remember(filter) { mutableStateOf(filter) }`: every opening starts from the applied filter. */
export function ReportFilterSheet(props: ReportFilterSheetProps): ReactNode {
  const session = useOpenSession(props.visible);
  return <FilterSheetBody key={session} {...props} />;
}

type Dialogs = 'period' | 'min' | 'max' | 'includeKeyword' | 'excludeKeyword' | 'includeTags' | 'excludeTags' | null;

function FilterSheetBody({
  visible,
  onDismiss,
  baseCurrency,
  accounts,
  categories,
  allTags,
  filter,
  onSetFilter,
  onTagSearch,
}: ReportFilterSheetProps): ReactNode {
  const { space } = useFern();
  const ivyContext = ivyWalletCtx();
  const startDayOfMonth = useLegacyValue(() => ivyContext.startDayOfMonth);
  const selectedPeriod = useLegacyValue(() => ivyContext.selectedPeriod);
  const { converter, provider, formatter } = timeServices();
  const [local, setLocal] = useState<ReportFilter | null>(filter);
  const [baseFilter] = useState(() => emptyFilter(baseCurrency));
  const [open, setOpen] = useState<Dialogs>(null);
  const nonNull = (): ReportFilter => local ?? baseFilter;
  const update = (patch: Partial<ReportFilter>): void => setLocal({ ...nonNull(), ...patch });

  const valid = local != null && validate(local);
  const missing: string[] = [];
  if ((local?.trnTypes.length ?? 0) === 0) missing.push('a type');
  if (local?.period == null) missing.push('a period');
  if ((local?.accounts.length ?? 0) === 0) missing.push('an account');
  if ((local?.categories.length ?? 0) === 0) missing.push('a category');
  const badRange = local?.minAmount != null && local.maxAmount != null && local.minAmount > local.maxAmount;

  // ---------------------------------------------------------------- types

  const toggleType = (type: TransactionType): void => {
    const types = nonNull().trnTypes;
    update({ trnTypes: types.includes(type) ? types.filter((it) => it !== type) : [...types, type] });
  };
  const typeChip = (type: TransactionType, label: string, icon: FernIcon): ReactNode => (
    <Chip
      key={type}
      label={label}
      icon={icon}
      selected={local?.trnTypes.includes(type) ?? false}
      onPress={() => toggleType(type)}
    />
  );

  // ---------------------------------------------------------------- accounts / categories

  const selectedAccounts = local?.accounts ?? [];
  const isAccountSelected = (a: Account): boolean => selectedAccounts.some((it) => it.id === a.id);
  const toggleAccount = (a: Account): void => {
    const current = nonNull().accounts;
    update({
      accounts: isAccountSelected(a)
        ? current.filter((it) => it.id !== a.id)
        : [...current, a].sort((x, y) => x.orderNum - y.orderNum),
    });
  };

  const selectedCategories = local?.categories ?? [];
  const isCategorySelected = (c: Category): boolean => selectedCategories.some((it) => it.id.value === c.id.value);
  const toggleCategory = (c: Category): void => {
    const current = nonNull().categories;
    update({
      categories: isCategorySelected(c)
        ? current.filter((it) => it.id.value !== c.id.value)
        : [...current, c].sort((x, y) => x.orderNum - y.orderNum),
    });
  };

  // ---------------------------------------------------------------- tags

  const includedTags = local?.includedTags ?? [];
  const excludedTags = local?.excludedTags ?? [];
  const sameTag = (a: TagId, b: TagId): boolean => a.value === b.value;
  const tagName = (id: TagId): string => allTags.find((t) => sameTag(t.id, id))?.name.value ?? 'Tag';
  const closeTags = (): void => {
    setOpen(null);
    // Kotlin: reset the tag list so a previous search doesn't stick
    onTagSearch('');
  };

  const periodLabel =
    local?.period != null
      ? capitalizeLocal(toDisplayLong(local.period, startDayOfMonth, provider, converter, formatter))
      : t('select_time_range');

  return (
    <>
      <Sheet
        visible={visible}
        onDismiss={onDismiss}
        title={t('filter')}
        headerAction={
          <Tappable
            onPress={() => {
              // Kotlin "Clean filter": clears the local filter and sends `OnFilter(null)` right away
              setLocal(null);
              onSetFilter(null);
            }}
            borderless
            hitSlop={10}
            scale={false}
            accessibilityLabel={t('clean_filter')}
          >
            <FText variant="label" color="textMuted">
              {t('clean_filter')}
            </FText>
          </Tappable>
        }
        footer={
          <View style={{ gap: space.s }}>
            {!valid && (
              <FText variant="caption" color={badRange ? 'danger' : 'textMuted'} align="center">
                {badRange
                  ? 'The minimum amount is above the maximum.'
                  : `Choose ${missing.join(', ')} to build the report.`}
              </FText>
            )}
            <Button
              label={t('apply_filter')}
              icon={Icons.Filter}
              size="l"
              fullWidth
              disabled={!valid}
              onPress={() => {
                if (local != null) onSetFilter(local);
                onDismiss();
              }}
            />
          </View>
        }
      >
        <View style={{ gap: space.m }}>
          {/* Type */}
          <Title text={t('by_type')} required active={(local?.trnTypes.length ?? 0) > 0} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            {typeChip(TransactionType.INCOME, t('incomes'), Icons.Income)}
            {typeChip(TransactionType.EXPENSE, t('expenses'), Icons.Expense)}
            {typeChip(TransactionType.TRANSFER, t('account_transfers'), Icons.Transfer)}
          </View>

          <SectionDivider />

          {/* Period */}
          <Title text={t('time_period')} required active={local?.period != null} />
          <Button
            label={periodLabel}
            icon={Icons.Calendar}
            variant={local?.period != null ? 'tonal' : 'secondary'}
            fullWidth
            onPress={() => setOpen('period')}
          />

          <SectionDivider />

          {/* Accounts */}
          <Title
            text={t('accounts_number', selectedAccounts.length)}
            required
            active={selectedAccounts.length > 0}
            action={selectedAccounts.length > 0 ? t('clear_all') : t('select_all')}
            onAction={() =>
              update({
                accounts: selectedAccounts.length > 0 ? [] : [...accounts].sort((x, y) => x.orderNum - y.orderNum),
              })
            }
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            {accounts.map((a) => (
              <Chip
                key={a.id}
                label={a.name}
                leading={<ColorDot color={a.color} size={12} />}
                selected={isAccountSelected(a)}
                onPress={() => toggleAccount(a)}
              />
            ))}
          </View>

          <SectionDivider />

          {/* Categories */}
          <Title
            text={t('categories_number', selectedCategories.length)}
            required
            active={selectedCategories.length > 0}
            action={selectedCategories.length > 0 ? t('clear_all') : t('select_all')}
            onAction={() => update({ categories: selectedCategories.length > 0 ? [] : [...categories] })}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            {categories.map((c) => (
              <Chip
                key={c.id.value}
                label={c.name.value}
                leading={<ColorDot color={c.color.value} size={12} />}
                selected={isCategorySelected(c)}
                onPress={() => toggleCategory(c)}
              />
            ))}
          </View>

          <SectionDivider />

          {/* Amount */}
          <Title text={t('amount_optional')} active={local?.minAmount != null || local?.maxAmount != null} />
          <View style={{ flexDirection: 'row', gap: space.s }}>
            <AmountBox
              label={t('from')}
              amount={local?.minAmount ?? null}
              currency={baseCurrency}
              error={badRange}
              onPress={() => setOpen('min')}
              onClear={() => update({ minAmount: null })}
            />
            <AmountBox
              label={t('to')}
              amount={local?.maxAmount ?? null}
              currency={baseCurrency}
              error={badRange}
              onPress={() => setOpen('max')}
              onClear={() => update({ maxAmount: null })}
            />
          </View>

          <SectionDivider />

          {/* Keywords */}
          <Title
            text={t('keywords_optional')}
            active={(local?.includeKeywords.length ?? 0) > 0 || (local?.excludeKeywords.length ?? 0) > 0}
          />
          <SubTitle text={t('includes_uppercase')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            {(local?.includeKeywords ?? []).map((k) => (
              <Chip
                key={k}
                label={k}
                onRemove={() => update({ includeKeywords: nonNull().includeKeywords.filter((it) => it !== k) })}
              />
            ))}
            <Chip label={t('add_keyword')} icon={Icons.Add} onPress={() => setOpen('includeKeyword')} />
          </View>
          <SubTitle text={t('excludes_uppercase')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            {(local?.excludeKeywords ?? []).map((k) => (
              <Chip
                key={k}
                label={k}
                onRemove={() => update({ excludeKeywords: nonNull().excludeKeywords.filter((it) => it !== k) })}
              />
            ))}
            <Chip label={t('add_keyword')} icon={Icons.Add} onPress={() => setOpen('excludeKeyword')} />
          </View>

          <SectionDivider />

          {/* Tags */}
          <Title text={t('tags_optional')} active={includedTags.length > 0 || excludedTags.length > 0} />
          <SubTitle text={t('includes_uppercase')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            {includedTags.map((id) => (
              <Chip
                key={id.value}
                label={tagName(id)}
                icon={Icons.Tag}
                onRemove={() => update({ includedTags: nonNull().includedTags.filter((it) => !sameTag(it, id)) })}
              />
            ))}
            <Chip label={t('select_tags')} icon={Icons.Tags} onPress={() => setOpen('includeTags')} />
          </View>
          <SubTitle text={t('excludes_uppercase')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            {excludedTags.map((id) => (
              <Chip
                key={id.value}
                label={tagName(id)}
                icon={Icons.Tag}
                onRemove={() => update({ excludedTags: nonNull().excludedTags.filter((it) => !sameTag(it, id)) })}
              />
            ))}
            <Chip label={t('select_tags')} icon={Icons.Tags} onPress={() => setOpen('excludeTags')} />
          </View>
        </View>
      </Sheet>

      <PeriodChooser
        visible={visible && open === 'period'}
        period={local?.period ?? selectedPeriod}
        onDismiss={() => setOpen(null)}
        onSelect={(period) => update({ period })}
      />

      <AmountSheet
        visible={visible && open === 'min'}
        onDismiss={() => setOpen(null)}
        title={t('from')}
        currency={baseCurrency}
        initialAmount={local?.minAmount ?? null}
        onConfirm={(amount) => update({ minAmount: amount > 0 ? amount : null })}
      />
      <AmountSheet
        visible={visible && open === 'max'}
        onDismiss={() => setOpen(null)}
        title={t('to')}
        currency={baseCurrency}
        initialAmount={local?.maxAmount ?? null}
        onConfirm={(amount) => update({ maxAmount: amount > 0 ? amount : null })}
      />

      <KeywordSheet
        visible={visible && open === 'includeKeyword'}
        onDismiss={() => setOpen(null)}
        onAdd={(k) => update({ includeKeywords: Array.from(new Set([...nonNull().includeKeywords, k])) })}
      />
      <KeywordSheet
        visible={visible && open === 'excludeKeyword'}
        onDismiss={() => setOpen(null)}
        onAdd={(k) => update({ excludeKeywords: Array.from(new Set([...nonNull().excludeKeywords, k])) })}
      />

      <TagPicker
        visible={visible && open === 'includeTags'}
        onDismiss={closeTags}
        selectOnly
        tags={allTags}
        selectedTagIds={includedTags}
        onSearch={onTagSearch}
        onSelect={(tag) => update({ includedTags: [...nonNull().includedTags, tag.id] })}
        onDeselect={(tag) => update({ includedTags: nonNull().includedTags.filter((it) => !sameTag(it, tag.id)) })}
      />
      <TagPicker
        visible={visible && open === 'excludeTags'}
        onDismiss={closeTags}
        selectOnly
        tags={allTags}
        selectedTagIds={excludedTags}
        onSearch={onTagSearch}
        onSelect={(tag) => update({ excludedTags: [...nonNull().excludedTags, tag.id] })}
        onDeselect={(tag) => update({ excludedTags: nonNull().excludedTags.filter((it) => !sameTag(it, tag.id)) })}
      />
    </>
  );
}

// ---------------------------------------------------------------- pieces

function Title({
  text,
  active,
  required,
  action,
  onAction,
}: {
  text: string;
  active: boolean;
  required?: boolean;
  action?: string;
  onAction?: () => void;
}): ReactNode {
  const { space } = useFern();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 32 }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <FText variant="h3" color={active ? 'text' : 'textMuted'}>
          {text}
        </FText>
        {required && !active && (
          <FText variant="caption" color="danger">
            Required
          </FText>
        )}
      </View>
      {action != null && onAction && (
        <Tappable onPress={onAction} borderless hitSlop={10} scale={false} accessibilityLabel={action}>
          <FText variant="label" color="primary">
            {action}
          </FText>
        </Tappable>
      )}
    </View>
  );
}

function SubTitle({ text }: { text: string }): ReactNode {
  return (
    <FText variant="overline" color="textMuted">
      {text}
    </FText>
  );
}

function SectionDivider(): ReactNode {
  const { space } = useFern();
  return <Divider style={{ marginVertical: space.s }} />;
}

function AmountBox({
  label,
  amount,
  currency,
  error,
  onPress,
  onClear,
}: {
  label: string;
  amount: number | null;
  currency: string;
  error: boolean;
  onPress: () => void;
  onClear: () => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  return (
    <Tappable
      onPress={onPress}
      accessibilityLabel={label}
      style={{
        flex: 1,
        minHeight: 72,
        padding: space.m,
        gap: space.xs,
        borderRadius: radius.m,
        backgroundColor: colors.surfaceAlt,
        borderWidth: 1,
        borderColor: error ? colors.danger : 'transparent',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <FText variant="caption" color="textMuted" style={{ flex: 1 }}>
          {label}
        </FText>
        {amount != null && (
          <Tappable onPress={onClear} borderless hitSlop={12} scale={false} accessibilityLabel={`Clear ${label}`}>
            <FText variant="caption" color="primary">
              Clear
            </FText>
          </Tappable>
        )}
      </View>
      {amount != null ? (
        <MoneyText amount={amount} currency={currency} size="M" />
      ) : (
        <FText variant="bodyStrong" color="textSubtle">
          Any
        </FText>
      )}
    </Tappable>
  );
}

/** Kotlin `AddKeywordModal`: one text field and "Add". */
function KeywordSheet({
  visible,
  onDismiss,
  onAdd,
}: {
  visible: boolean;
  onDismiss: () => void;
  onAdd: (keyword: string) => void;
}): ReactNode {
  const session = useOpenSession(visible);
  return <KeywordSheetBody key={session} visible={visible} onDismiss={onDismiss} onAdd={onAdd} />;
}

function KeywordSheetBody({
  visible,
  onDismiss,
  onAdd,
}: {
  visible: boolean;
  onDismiss: () => void;
  onAdd: (keyword: string) => void;
}): ReactNode {
  const [text, setText] = useState('');
  const keyword = text.trim();
  const submit = (): void => {
    if (keyword.length === 0) return;
    onAdd(keyword);
    onDismiss();
  };
  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={t('add_keyword')}
      footer={
        <Button label={t('add')} icon={Icons.Add} size="l" fullWidth disabled={keyword.length === 0} onPress={submit} />
      }
    >
      <TextField
        value={text}
        onChangeText={setText}
        placeholder={t('keyword')}
        autoFocus
        autoCapitalize="none"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
    </Sheet>
  );
}
