/**
 * Home prompts (Kotlin `CustomerJourney` / `CustomerJourneyCard`): title, description, optional CTA and a dismiss
 * button. The whole card and the CTA run `card.onAction(nav, ivyContext, rootScreen)`.
 *
 * The Kotlin cards carry a legacy gradient and drawable; the fresh look maps each card id to a Fern icon and tone
 * instead ("needs attention" cards use the ochre accent).
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Button, Card, FText, Icon, IconButton, Icons, useFern, type FernIcon } from '@ivy/fern/ui';
import type { CustomerJourneyCardModel } from '@ivy/home/customerjourney/CustomerJourneyCardModel';

const ICON_BY_ID: Readonly<Record<string, FernIcon>> = {
  adjust_balance: Icons.Wallet,
  add_planned_payment: Icons.Planned,
  add_transaction_widget: Icons.Layers,
  expenses_pie_chart: Icons.PieChart,
  rate_us: Icons.Star,
  vote_card: Icons.Sparkles,
};

/** cards that ask the user to fix something use the accent; the rest are friendly tips */
const ACCENT_IDS: ReadonlySet<string> = new Set(['adjust_balance', 'add_planned_payment']);

function JourneyCard({
  card,
  onAction,
  onDismiss,
}: {
  card: CustomerJourneyCardModel;
  onAction: () => void;
  onDismiss: () => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const accent = ACCENT_IDS.has(card.id);
  return (
    <Card onPress={onAction} accessibilityLabel={card.title} style={{ gap: space.m }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.m }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: radius.s,
            backgroundColor: accent ? colors.accentSoft : colors.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon
            icon={ICON_BY_ID[card.id] ?? Icons.Sparkles}
            size={20}
            color={accent ? 'onAccentSoft' : 'onPrimarySoft'}
          />
        </View>
        <View style={{ flex: 1, gap: space.xs, paddingTop: space.xxs }}>
          <FText variant="h3">{card.title}</FText>
          <FText variant="body" color="textMuted">
            {card.description}
          </FText>
        </View>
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
  cards: readonly CustomerJourneyCardModel[];
  onAction: (card: CustomerJourneyCardModel) => void;
  onDismiss: (card: CustomerJourneyCardModel) => void;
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
