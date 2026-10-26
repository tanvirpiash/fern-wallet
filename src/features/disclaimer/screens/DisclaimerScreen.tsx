// Disclaimer (user agreement): intro text (the open-source card is removed), the legal statements as checkboxes,
// "I accept and agree" enabled once all are checked. The legal texts are not translated (Kotlin: "do NOT extract or
// translate").
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Button, Checkbox, FText, Icons, ListGroup, Screen, Tappable, TopBar, useFern } from '@fern/fern/ui';
import { useDisclaimerScreen } from '../hooks/useDisclaimerScreen';

export function DisclaimerScreen(): ReactNode {
  const { checkboxes, agreeEnabled, toggle, accept } = useDisclaimerScreen();
  const { space } = useFern();

  const accepted = checkboxes.filter((it) => it.checked).length;
  const total = checkboxes.length;

  return (
    <Screen
      scroll
      topBar={<TopBar title="Important user agreement" border />}
      footer={
        <View style={{ gap: space.s }}>
          <FText variant="caption" color="textMuted" align="center">
            {`${accepted} of ${total} accepted`}
          </FText>
          <Button
            label="I accept and agree"
            icon={Icons.Check}
            onPress={accept}
            disabled={!agreeEnabled}
            size="l"
            fullWidth
          />
        </View>
      }
    >
      {/* NOTE: Kotlin's OpenSourceCard (→ the original app's GitHub repo) is removed: no links to the original app in Fern (user, 2026-10-19). */}
      <FText variant="bodyStrong" style={{ marginTop: space.s, marginBottom: space.m }}>
        Please read and agree to the following terms before using the app:
      </FText>

      {/* ListGroup clips the rows' ripples to the card's rounded corners */}
      <ListGroup inset={space.l}>
        {checkboxes.map((item, index) => (
          <Tappable
            key={index}
            onPress={() => toggle(index)}
            scale={false}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: item.checked }}
            accessibilityLabel={item.text}
            style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.m, padding: space.l }}
          >
            <View style={{ paddingTop: space.xxs }}>
              {/* display-only: the whole row is the checkbox (one tap target, one TalkBack node) */}
              <Checkbox checked={item.checked} />
            </View>
            <FText variant="body" color={item.checked ? 'text' : 'textMuted'} style={{ flex: 1 }}>
              {item.text}
            </FText>
          </Tappable>
        ))}
      </ListGroup>
    </Screen>
  );
}
