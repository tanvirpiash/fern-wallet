/**
 * Fern design-system showcase (debug only). Opened with the deep link `fernwallet://showcase` in dev builds.
 * Every component in `@fern/fern/ui` appears here, and every domain component of `@fern/fern/components` (via
 * `DomainShowcase`); keep it in sync when adding components.
 */
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AmountDisplay,
  Avatar,
  Badge,
  Banner,
  BottomNav,
  Button,
  Card,
  Checkbox,
  Chip,
  ColorDot,
  Col,
  Dialog,
  Donut,
  EmptyState,
  Fab,
  FernThemeProvider,
  FText,
  GroupedRow,
  groupPosition,
  IconButton,
  IconTile,
  Icons,
  ItemIcon,
  Keypad,
  Legend,
  ListGroup,
  ListRow,
  MoneyText,
  PeriodSelector,
  ProgressBar,
  ProgressDialog,
  Radio,
  RadioRow,
  Row,
  SearchField,
  SectionHeader,
  Segmented,
  Sheet,
  SkeletonList,
  SkeletonRow,
  SwitchRow,
  Switch,
  TextField,
  TopBar,
  useAmountInput,
  useFern,
  type DonutSegment,
  type FernColors,
  type FernMode,
} from '@fern/fern/ui';
import { DomainShowcase } from './DomainShowcase';

export function DesignShowcase(): ReactNode {
  const parent = useFern();
  const [mode, setMode] = useState<FernMode>(parent.mode);
  return (
    <FernThemeProvider mode={mode}>
      <ShowcaseBody mode={mode} onMode={setMode} />
    </FernThemeProvider>
  );
}

const SWATCHES: readonly (keyof FernColors)[] = [
  'bg',
  'surface',
  'surfaceAlt',
  'border',
  'text',
  'textMuted',
  'primary',
  'primarySoft',
  'accent',
  'accentSoft',
  'income',
  'expense',
  'transfer',
  'danger',
];

const CATEGORY_DEMO = [
  { key: 'food', label: 'Groceries', icon: 'groceries', color: 0xff2e9e6b, value: 412.4 },
  { key: 'home', label: 'Rent', icon: 'house', color: 0xff5b6ee1, value: 950 },
  { key: 'fun', label: 'Restaurants', icon: 'restaurant', color: 0xffe0794a, value: 186.2 },
  { key: 'move', label: 'Transport', icon: 'transport', color: 0xffc9a227, value: 74.9 },
  { key: 'pet', label: 'Pets', icon: 'pet', color: 0xffcf5c8e, value: 58 },
] as const;

/** A classic name, a Kotlin "new format" name, `lucide:*` extras and an unknown value (fallback). */
const ITEM_ICON_DEMO = ['food2', 'bank', 'ic_vue_money_wallet_cards', 'lucide:pizza', 'lucide:dog', 'nope'];

function hex(argb: number): string {
  return `#${(argb & 0xffffff).toString(16).padStart(6, '0')}`;
}

function ShowcaseBody({ mode, onMode }: { mode: FernMode; onMode: (m: FernMode) => void }): ReactNode {
  const { colors, space, radius } = useFern();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'home' | 'accounts'>('home');
  const [type, setType] = useState<'EXPENSE' | 'INCOME' | 'TRANSFER'>('EXPENSE');
  const [chips, setChips] = useState<readonly string[]>(['food']);
  const [toggle, setToggle] = useState(true);
  const [checked, setChecked] = useState(false);
  const [radio, setRadio] = useState(0);
  const [title, setTitle] = useState('');
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [progress, setProgress] = useState(false);
  const [searching, setSearching] = useState(false);
  const [sort, setSort] = useState<'date' | 'amount'>('date');
  const [selected, setSelected] = useState<string | null>(null);
  const [currency, setCurrency] = useState('EUR');
  const [signDemo, setSignDemo] = useState(false);
  const amount = useAmountInput({ initial: 24.5 });
  const openAmount = (t: 'EXPENSE' | 'INCOME' | 'TRANSFER', withSign = false): void => {
    setType(t);
    setSignDemo(withSign);
    setSheet(true);
  };

  const segments: DonutSegment[] = CATEGORY_DEMO.map((c) => ({
    key: c.key,
    label: c.label,
    value: c.value,
    color: hex(c.color),
  }));
  const total = CATEGORY_DEMO.reduce((s, c) => s + c.value, 0);
  const sel = CATEGORY_DEMO.find((c) => c.key === selected);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar
        title="Fern"
        subtitle="Design system"
        large={!searching}
        onBack={searching ? () => setSearching(false) : undefined}
        // `content` replaces the title area (search mode); `bottom` adds a row under the bar
        content={
          searching ? <SearchField value={query} onChangeText={setQuery} placeholder="Search" autoFocus /> : undefined
        }
        actions={
          <>
            {!searching && <IconButton icon={Icons.Search} label="Search" onPress={() => setSearching(true)} />}
            <IconButton
              icon={mode === 'light' ? Icons.Moon : Icons.Sun}
              label="Theme"
              onPress={() => onMode(mode === 'light' ? 'dark' : mode === 'dark' ? 'amoled' : 'light')}
              variant="tonal"
            />
          </>
        }
        bottom={
          <Segmented
            options={[
              { value: 'light', label: 'Light', icon: Icons.Sun },
              { value: 'dark', label: 'Dark', icon: Icons.Moon },
              { value: 'amoled', label: 'AMOLED', icon: Icons.ThemeAmoled },
            ]}
            value={mode}
            onChange={onMode}
            style={{ marginHorizontal: space.gutter, marginBottom: space.m }}
          />
        }
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 120 }}>
        {/* hero */}
        <Card tone="surface" padding="xl" style={{ marginTop: space.xl, gap: space.s }}>
          <FText variant="overline" color="textMuted">
            Total balance
          </FText>
          <MoneyText amount={12480.36} currency="EUR" size="XL" />
          <Row gap="xl" style={{ marginTop: space.s }}>
            <Col gap="xxs">
              <FText variant="caption" color="textMuted">
                Income
              </FText>
              <MoneyText amount={3200} currency="EUR" kind="income" size="M" />
            </Col>
            <Col gap="xxs">
              <FText variant="caption" color="textMuted">
                Expenses
              </FText>
              <MoneyText amount={1681.5} currency="EUR" kind="expense" size="M" />
            </Col>
          </Row>
        </Card>
        <PeriodSelector
          label="October 2026"
          onPrevious={() => undefined}
          onNext={() => undefined}
          onPress={() => undefined}
          style={{ marginTop: space.l }}
        />
        <PeriodSelector
          label="1 Jan – 15 Mar 2026"
          showArrows={false}
          onPrevious={() => undefined}
          onNext={() => undefined}
          onPress={() => undefined}
          style={{ marginTop: space.s }}
        />

        <SectionHeader title="Color" />
        <Row wrap gap="s">
          {SWATCHES.map((k) => (
            <View key={k} style={{ width: 72, gap: space.xs }}>
              <View
                style={{
                  height: 44,
                  borderRadius: radius.m,
                  backgroundColor: colors[k] as string,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              />
              <FText variant="caption" color="textMuted" numberOfLines={1}>
                {k}
              </FText>
            </View>
          ))}
        </Row>

        <SectionHeader title="Type" />
        <Col gap="s">
          <FText variant="display">1,234.56</FText>
          <FText variant="h1">Heading one</FText>
          <FText variant="h2">Heading two</FText>
          <FText variant="h3">Heading three</FText>
          <FText variant="body">Body — calm notebook copy for descriptions and hints.</FText>
          <FText variant="bodyStrong">Body strong</FText>
          <FText variant="label">Label</FText>
          <FText variant="caption" color="textMuted">
            Caption
          </FText>
          <FText variant="overline" color="textMuted">
            Overline
          </FText>
        </Col>

        <SectionHeader title="Buttons" />
        <Col gap="m">
          <Button label="Add transaction" icon={Icons.Add} onPress={() => setSheet(true)} fullWidth />
          <Row gap="s" wrap>
            <Button label="Secondary" variant="secondary" onPress={() => undefined} />
            <Button label="Tonal" variant="tonal" onPress={() => undefined} />
            <Button label="Ghost" variant="ghost" onPress={() => undefined} />
          </Row>
          <Row gap="s" wrap>
            <Button label="Delete" variant="danger" icon={Icons.Delete} onPress={() => setDialog(true)} size="s" />
            <Button label="Saving" loading onPress={() => undefined} size="s" />
            <Button label="Disabled" disabled onPress={() => undefined} size="s" />
          </Row>
          <Row gap="s">
            <IconButton icon={Icons.Search} label="Search" onPress={() => undefined} />
            <IconButton icon={Icons.Edit} label="Edit" onPress={() => undefined} variant="tonal" />
            <IconButton icon={Icons.Check} label="Done" onPress={() => undefined} variant="filled" />
            <IconButton icon={Icons.More} label="More" onPress={() => undefined} variant="outline" />
            <Fab icon={Icons.Add} label="New budget" onPress={() => undefined} extended />
          </Row>
        </Col>

        <SectionHeader title="Selection" />
        <Col gap="m">
          <Segmented
            options={[
              { value: 'EXPENSE', label: 'Expense', icon: Icons.Expense },
              { value: 'INCOME', label: 'Income', icon: Icons.Income },
              { value: 'TRANSFER', label: 'Transfer', icon: Icons.Transfer },
            ]}
            value={type}
            onChange={setType}
          />
          <Segmented
            options={[
              { value: 'EXPENSE', label: 'Expense' },
              { value: 'INCOME', label: 'Income' },
            ]}
            value="EXPENSE"
            onChange={() => undefined}
            disabled
          />
          <Row gap="s" wrap>
            {CATEGORY_DEMO.map((c) => {
              const on = chips.includes(c.key);
              return (
                <Chip
                  key={c.key}
                  label={c.label}
                  selected={on}
                  leading={<ColorDot color={c.color} />}
                  onPress={() => setChips(on ? chips.filter((k) => k !== c.key) : [...chips, c.key])}
                  onLongPress={() => setChips([c.key])}
                />
              );
            })}
            <Chip label="Filter" icon={Icons.Filter} onRemove={() => undefined} />
          </Row>
          <ListGroup>
            <ListRow
              title="Lock app"
              subtitle="Ask for fingerprint or PIN on start"
              icon={Icons.Lock}
              trailing={<Switch value={toggle} onChange={setToggle} label="Lock app" />}
            />
            <SwitchRow
              title="SwitchRow: a long option label that wraps onto a second line"
              icon={Icons.Wallet}
              value={toggle}
              onChange={setToggle}
            />
            <ListRow
              title="I agree to the terms"
              leading={<Checkbox checked={checked} onChange={setChecked} label="Agree" />}
            />
            {['Monthly', 'Weekly'].map((l, i) => (
              <ListRow
                key={l}
                title={l}
                leading={<Radio selected={radio === i} onPress={() => setRadio(i)} label={l} />}
                onPress={() => setRadio(i)}
              />
            ))}
          </ListGroup>
          {/* `ListRow selected`: picker rows (tinted background + check, a11y selected) */}
          <View style={{ gap: space.xxs }}>
            {['EUR', 'USD', 'BGN'].map((c) => (
              <ListRow
                key={c}
                title={c}
                subtitle="ListRow selected"
                selected={c === currency}
                onPress={() => setCurrency(c)}
              />
            ))}
          </View>
          <ListGroup inset={68}>
            <RadioRow
              title="Newest first"
              icon={Icons.Calendar}
              selected={sort === 'date'}
              onPress={() => setSort('date')}
            />
            <RadioRow
              title="Largest amount"
              icon={Icons.Sort}
              selected={sort === 'amount'}
              onPress={() => setSort('amount')}
            />
          </ListGroup>
        </Col>

        <SectionHeader title="Inputs" />
        <Col gap="l">
          <SearchField value={query} onChangeText={setQuery} placeholder="Search transactions" />
          <TextField
            label="Title"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Weekly groceries"
            icon={Icons.Edit}
            hint="Shown in your history"
          />
          <TextField
            label="Name"
            value=""
            onChangeText={() => undefined}
            placeholder="Account name"
            error="Name can't be empty"
          />
        </Col>

        <SectionHeader title="Lists" action="See all" onAction={() => undefined} />
        <ListGroup inset={72}>
          {CATEGORY_DEMO.slice(0, 3).map((c, i) => (
            <ListRow
              key={c.key}
              leading={<ItemIcon iconName={c.icon} color={c.color} />}
              title={c.label}
              subtitle={i === 0 ? 'Cash · Today' : 'Revolut · Yesterday'}
              trailing={<MoneyText amount={c.value} currency="EUR" kind={i === 2 ? 'income' : 'expense'} />}
              onPress={() => undefined}
            />
          ))}
          <ListRow
            title="Unknown icon"
            subtitle="Falls back to a Lucide glyph"
            leading={<ItemIcon iconName="nope" color={null} />}
            chevron
            onPress={() => undefined}
          />
        </ListGroup>
        <ListGroup style={{ marginTop: space.m }}>
          <ListRow title="Currency" icon={Icons.Coins} value="EUR" chevron onPress={() => undefined} />
          <ListRow title="Delete all data" icon={Icons.Delete} destructive onPress={() => setDialog(true)} />
        </ListGroup>

        <SectionHeader title="Loading" />
        <Col gap="m">
          <SkeletonRow />
          <SkeletonRow leading="avatar" trailing="stacked" />
          <SkeletonList count={2} grouped leading="none" />
          <SkeletonRow variant="card" stats trailing="none" />
          <SkeletonRow variant="card" progress />
        </Col>

        <SectionHeader title="Grouped lists" />
        <Col gap="m">
          <ListGroup inset={16}>
            <ListRow title="ListGroup" subtitle="A static card of rows with hairlines" />
            {checked && <ListRow title="Conditional row" subtitle="Falsy children are skipped" />}
            <ListRow title="Last row" value="68 / 72 / 16 inset" />
          </ListGroup>
          <View>
            {CATEGORY_DEMO.slice(0, 3).map((c, i) => (
              <GroupedRow key={c.key} position={groupPosition(i, 3)} dividerInset={72}>
                <ListRow
                  leading={<ItemIcon iconName={c.icon} color={c.color} />}
                  title={c.label}
                  subtitle="GroupedRow · one FlatList item each"
                />
              </GroupedRow>
            ))}
          </View>
          <Row gap="s" wrap>
            <ItemIcon iconName={null} color={null} neutral fallback={Icons.Wallet} />
            <ItemIcon iconName={null} color={null} neutral tint="accent" fallback={Icons.Planned} />
            <ItemIcon iconName={null} color={null} neutral tint="textMuted" />
            <Avatar name="Ana" icon={Icons.User} />
            <Avatar icon={Icons.User} />
            <Avatar name="Fern" icon={Icons.User} size={56} />
          </Row>
          {/* ItemIcon: classic names, Kotlin "new format" names and lucide:* extras, one glyph size per tile s / m / l */}
          {(['s', 'm', 'l'] as const).map((size) => (
            <Row key={size} gap="s" wrap>
              {ITEM_ICON_DEMO.map((icon) => (
                <ItemIcon key={icon} iconName={icon} color={0xff5b6ee1} size={size} />
              ))}
            </Row>
          ))}
          {/* IconTile: app icons in tinted tiles, s 32 / m 40 / l 52, one radius per size */}
          <Row gap="s" wrap>
            <IconTile icon={Icons.Settings} size="s" />
            <IconTile icon={Icons.Income} tone="income" />
            <IconTile icon={Icons.Expense} tone="expense" />
            <IconTile icon={Icons.Transfer} tone="transfer" size="l" />
            <IconTile icon={Icons.Planned} tone="accent" round />
            <IconTile icon={Icons.Add} tone="primary" filled round size="l" />
            <IconTile icon={Icons.Warning} tone="danger" />
          </Row>
          <Row gap="s">
            {(['income', 'expense', 'transfer'] as const).map((tone) => (
              <Card key={tone} tone={tone} style={{ flex: 1, gap: space.xs }} accessible accessibilityLabel={tone}>
                <FText variant="overline" color={tone}>
                  {tone}
                </FText>
                <MoneyText amount={120} currency="EUR" kind={tone} size="S" />
              </Card>
            ))}
          </Row>
          <Row gap="s" wrap>
            <Badge label="Borrowed" tone="expense" size="s" />
            <Badge label="Lent" tone="income" size="s" />
            <Badge label="#travel" tone="accent" />
            <Badge label="Parsed" tone="primary" icon={Icons.Check} />
            <Badge label="Required" tone="danger" />
            <Badge label="Cash" leading={<ColorDot color={0xff2e9e6b} size={8} />} onPress={() => undefined} />
          </Row>
          <Row gap="l">
            <MoneyText amount={1250000} currency="EUR" size="L" compact />
            <MoneyText amount={350400} currency="EUR" size="L" kind="expense" compact />
          </Row>
        </Col>

        <SectionHeader title="Feedback" />
        <Col gap="m">
          <Banner
            tone="warning"
            title="2 payments overdue"
            message="Rent and Internet are past their due date."
            action="Review"
            onAction={() => undefined}
          />
          <Banner tone="success" title="Backup complete" onDismiss={() => undefined} />
          <Banner tone="danger" title="Couldn't reach Google Drive" message="Check your connection and try again." />
          <Button
            label="Amount with ± key (account balance)"
            variant="secondary"
            onPress={() => openAmount('INCOME', true)}
            fullWidth
          />
          <Button
            label="Blocking progress (back closes the demo)"
            variant="secondary"
            onPress={() => setProgress(true)}
            fullWidth
          />
          <Card style={{ gap: space.s }}>
            <Row justify="space-between">
              <FText variant="bodyStrong">Food budget</FText>
              <FText variant="amountS" color="textMuted">
                412 / 500 EUR
              </FText>
            </Row>
            <ProgressBar progress={0.82} />
            <Row justify="space-between">
              <FText variant="bodyStrong">Fun budget</FText>
              <FText variant="amountS" color="danger">
                186 / 150 EUR
              </FText>
            </Row>
            <ProgressBar progress={1.24} />
          </Card>
          <Card padding={0}>
            <EmptyState
              icon={Icons.Receipt}
              title="No transactions yet"
              message="Add your first expense to see where your money goes."
              action="Add expense"
              onAction={() => setSheet(true)}
            />
          </Card>
        </Col>

        <SectionHeader title="Chart" />
        <Card style={{ alignItems: 'center', gap: space.l }}>
          <Donut segments={segments} selectedKey={selected} onSelect={setSelected}>
            <FText variant="caption" color="textMuted" align="center">
              {sel ? sel.label : 'Spent'}
            </FText>
            <MoneyText amount={sel ? sel.value : total} currency="EUR" size="L" align="center" />
          </Donut>
          <View style={{ alignSelf: 'stretch' }}>
            <Legend
              segments={segments}
              selectedKey={selected}
              onSelect={setSelected}
              formatValue={(v) => v.toFixed(0)}
            />
          </View>
        </Card>

        <DomainShowcase />
      </ScrollView>

      <BottomNav
        items={[
          { key: 'home', label: 'Home', icon: Icons.Home },
          { key: 'accounts', label: 'Accounts', icon: Icons.Wallet },
        ]}
        selected={tab}
        onSelect={setTab}
        centerAction={{
          icon: Icons.Add,
          label: 'Add transaction',
          onPress: () => setSheet(true),
          // swipe shortcuts (Kotlin FAB): up → expense, up-left → income, up-right → transfer
          onSwipeUp: () => openAmount('EXPENSE'),
          onSwipeUpLeft: () => openAmount('INCOME'),
          onSwipeUpRight: () => openAmount('TRANSFER'),
        }}
      />

      <Sheet
        visible={sheet}
        onDismiss={() => setSheet(false)}
        title="Amount"
        subtitle={signDemo ? 'Balance · ± key' : 'Groceries · Cash'}
        headerAction={<ItemIcon iconName="groceries" color={0xff2e9e6b} size="s" />}
        footer={<Button label="Save" onPress={() => setSheet(false)} fullWidth disabled={amount.value == null} />}
      >
        <AmountDisplay
          input={amount}
          currency="EUR"
          tone={type === 'INCOME' ? 'income' : type === 'EXPENSE' ? 'expense' : 'transfer'}
        />
        <Keypad onKey={amount.press} signKey={signDemo} signDisabled={amount.expression === ''} />
      </Sheet>

      <Dialog
        visible={dialog}
        onDismiss={() => setDialog(false)}
        title="Delete all data?"
        message="This removes every account, category and transaction from this device. It can't be undone."
        confirmLabel="Delete"
        destructive
        confirmDisabled={confirmText !== 'DELETE'}
        onConfirm={() => setDialog(false)}
      >
        <TextField value={confirmText} onChangeText={setConfirmText} placeholder="Type DELETE" autoCapitalize="none" />
      </Dialog>

      <ProgressDialog
        visible={progress}
        title="Exporting data"
        message="This can take a moment."
        onRequestClose={() => setProgress(false)}
      />
    </View>
  );
}
