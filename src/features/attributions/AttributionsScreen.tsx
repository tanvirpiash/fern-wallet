/** Attributions: the libraries, icons and fonts the app is built with (each opens its site). */
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { FlatList, Linking } from 'react-native';
import { t } from '@ivy/core/i18n';
import {
  EmptyState,
  GroupedRow,
  groupPosition,
  Icon,
  Icons,
  ListRow,
  Screen,
  SectionHeader,
  TopBar,
  useFern,
  type GroupPosition,
} from '@ivy/fern/ui';
import { displayUrl } from '@ivy/fern/screens/misc/shared';
import { ATTRIBUTIONS } from './attributions';

type AttributionListItem =
  | { readonly kind: 'header'; readonly key: string; readonly name: string; readonly first: boolean }
  | {
      readonly kind: 'link';
      readonly key: string;
      readonly attribution: { readonly name: string; readonly link: string };
      readonly position: GroupPosition;
    };

function toListItems(sections: typeof ATTRIBUTIONS): AttributionListItem[] {
  return sections.flatMap((section, sectionIndex): AttributionListItem[] => [
    { kind: 'header', key: `d:${section.name}`, name: section.name, first: sectionIndex === 0 },
    ...section.items.map((attribution, i): AttributionListItem => ({
      kind: 'link',
      key: `a:${section.name}:${attribution.link}`,
      attribution,
      position: groupPosition(i, section.items.length),
    })),
  ]);
}

export function AttributionsScreen(): ReactNode {
  const { space } = useFern();
  const data = toListItems(ATTRIBUTIONS);

  return (
    <Screen padded={false} topBar={<TopBar title={t('attributions')} onBack={() => router.back()} />}>
      <FlatList
        data={data}
        keyExtractor={(it) => it.key}
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xxl }}
        ListEmptyComponent={<EmptyState icon={Icons.Heart} title={t('attributions')} />}
        renderItem={({ item }) =>
          item.kind === 'header' ? (
            <SectionHeader title={item.name} style={item.first ? { paddingTop: space.s } : undefined} />
          ) : (
            <GroupedRow position={item.position} dividerInset={space.l}>
              <ListRow
                title={item.attribution.name}
                subtitle={displayUrl(item.attribution.link)}
                trailing={<Icon icon={Icons.ExternalLink} size={18} color="textSubtle" />}
                onPress={() => void Linking.openURL(item.attribution.link).catch(() => undefined)}
              />
            </GroupedRow>
          )
        }
      />
    </Screen>
  );
}
