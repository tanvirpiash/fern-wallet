/**
 * Home prompts (Kotlin `CustomerJourney` / `CustomerJourneyCard`): title, description, optional CTA and a dismiss
 * button. The whole card and the CTA run the card's action (`useHomeScreen().onCardAction`).
 *
 * The Kotlin cards carry a legacy gradient and drawable; the fresh look maps each card id to a Fern icon and tone
 * instead ("needs attention" cards use the ochre accent).
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Button, Card, FText, IconButton, Icons, IconTile, Tappable, useFern, type FernIcon } from '@fern/fern/ui';
import type { CustomerJourneyCard } from '../logic/customerJourney';

const ICON_BY_ID: Readonly<Record<string, FernIcon>> = {
  adjust_balance: Icons.Wallet,
  add_planned_payment: Icons.Planned,
  expenses_pie_chart: Icons.PieChart,
};

/** cards that ask the user to fix something use the accent; the rest are friendly tips */
const ACCENT_IDS: ReadonlySet<string> = new Set(['adjust_balance', 'add_planned_payment']);

function JourneyCard({
  card,
  onAction,
  onDismiss,
}: {
  card: CustomerJourneyCard;
  onAction: () => void;
  onDismiss: () => void;
}): ReactNode {
  const { radius, space } = useFern();
  const accent = ACCENT_IDS.has(card.id);
  return (
    // the × and the call to action beside the card's press, not inside it: a Compose button inside a Tappable never
    // gets its tap
    <Card style={{ gap: space.m }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.s }}>
        <Tappable
          onPress={onAction}
          scale={false}
          accessibilityLabel={card.title}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: space.m, borderRadius: radius.m }}
        >
          <IconTile icon={ICON_BY_ID[card.id] ?? Icons.Sparkles} tone={accent ? 'accent' : 'primary'} />
          <View style={{ flex: 1, gap: space.xs, paddingTop: space.xxs }}>
            <FText variant="h3">{card.title}</FText>
            <FText variant="body" color="textMuted">
              {card.description}
            </FText>
          </View>
        </Tappable>
        {card.hasDismiss && (
          <IconButton
            icon={Icons.Close}
            label="Dismiss"
            size={36}
            onPress={onDismiss}
            style={{ marginTop: -space.xs }}
          />
        )}
      </View>
      {card.cta != null && (
        <Button
          label={card.cta}
          onPress={onAction}
          variant={accent ? 'primary' : 'tonal'}
          size="s"
          iconRight={Icons.ArrowRight}
          style={{ alignSelf: 'flex-end' }}
        />
      )}
    </Card>
  );
}

export function CustomerJourneyCards({
  cards,
  onAction,
  onDismiss,
}: {
  cards: readonly CustomerJourneyCard[];
  onAction: (card: CustomerJourneyCard) => void;
  onDismiss: (card: CustomerJourneyCard) => void;
}): ReactNode {
  const { space } = useFern();
  if (cards.length === 0) return null;
  return (
    <View style={{ gap: space.s }}>
      {cards.map((card) => (
        <JourneyCard key={card.id} card={card} onAction={() => onAction(card)} onDismiss={() => onDismiss(card)} />
      ))}
    </View>
  );
}
