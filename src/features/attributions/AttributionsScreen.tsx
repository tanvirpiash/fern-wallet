/** Attributions: the libraries, icons and fonts the app is built with (each opens its site). */
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { Fragment, type ReactNode } from 'react';
import { t } from '@fern/core/i18n';
import { EmptyState, Icon, Icons, ListGroup, ListRow, Screen, SectionHeader, TopBar, useFern } from '@fern/fern/ui';
import { displayUrl } from '@fern/fern/screens/misc/shared';
import { ATTRIBUTIONS } from './attributions';

export function AttributionsScreen(): ReactNode {
  const { space } = useFern();

  return (
    <Screen scroll topBar={<TopBar title={t('attributions')} onBack={() => router.back()} border />}>
      {ATTRIBUTIONS.length === 0 && <EmptyState icon={Icons.Heart} title={t('attributions')} />}
      {/* a short, fixed list: one ListGroup card per section */}
      {ATTRIBUTIONS.map((section, sectionIndex) => (
        <Fragment key={section.name}>
          <SectionHeader title={section.name} style={sectionIndex === 0 ? { paddingTop: space.s } : undefined} />
          <ListGroup inset={space.l}>
            {section.items.map((attribution) => (
              <ListRow
                key={attribution.link}
                title={attribution.name}
                subtitle={displayUrl(attribution.link)}
                trailing={<Icon icon={Icons.ExternalLink} size={18} color="textSubtle" />}
                onPress={() => void Linking.openURL(attribution.link).catch(() => undefined)}
              />
            ))}
          </ListGroup>
        </Fragment>
      ))}
    </Screen>
  );
}
