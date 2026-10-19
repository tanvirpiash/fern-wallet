// UI: Fresh UI (Fern). Kotlin `AttributionsScreenImpl()` contract + behaviour (dividers start sections, tapping an
// attribution opens its link in the browser); the layout is new.
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { FlatList } from 'react-native';
import type { AttributionItem } from '@ivy/attributions/AttributionItem';
import { AttributionsViewModel } from '@ivy/attributions/AttributionsViewModel';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { screenScopedViewModel } from '@ivy/compose/viewmodel';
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
import { rootScreen } from '@ivy/legacy/IvyComposeApp';
import { R } from '@ivy/R';
import { displayUrl } from './shared';

type AttributionListItem =
  | { readonly kind: 'header'; readonly key: string; readonly name: string; readonly first: boolean }
  | {
      readonly kind: 'link';
      readonly key: string;
      readonly attribution: AttributionItem.Attribution;
      readonly position: GroupPosition;
    };

function toListItems(items: readonly AttributionItem[]): AttributionListItem[] {
  const out: AttributionListItem[] = [];
  let section: AttributionItem.Attribution[] = [];
  const flush = (): void => {
    section.forEach((attribution, i) =>
      out.push({
        kind: 'link',
        key: `a:${out.length}:${attribution.link}`,
        attribution,
        position: groupPosition(i, section.length),
      }),
    );
    section = [];
  };
  items.forEach((item, index) => {
    if (item._tag === 'Divider') {
      flush();
      out.push({
        kind: 'header',
        key: `d:${index}:${item.sectionName}`,
        name: item.sectionName,
        first: out.length === 0,
      });
    } else {
      section.push(item);
    }
  });
  flush();
  return out;
}

/** Kotlin `AttributionsScreenImpl(viewModel = screenScopedViewModel())`. */
export const AttributionsScreenImpl = composable(function AttributionsScreenImpl(): ReactNode {
  const viewModel = screenScopedViewModel(AttributionsViewModel);
  const uiState = viewModel.uiState();
  const root = rootScreen();
  const { space } = useFern();

  const data = toListItems(uiState.attributionItems);

  return (
    <Screen
      padded={false}
      topBar={<TopBar title={stringResource(R.string.attributions)} onBack={() => router.back()} />}
    >
      <FlatList
        data={data}
        keyExtractor={(it) => it.key}
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xxl }}
        ListEmptyComponent={<EmptyState icon={Icons.Heart} title={stringResource(R.string.attributions)} />}
        renderItem={({ item }) =>
          item.kind === 'header' ? (
            <SectionHeader title={item.name} style={item.first ? { paddingTop: space.s } : undefined} />
          ) : (
            <GroupedRow position={item.position} dividerInset={space.l}>
              <ListRow
                title={item.attribution.name}
                subtitle={displayUrl(item.attribution.link)}
                trailing={<Icon icon={Icons.ExternalLink} size={18} color="textSubtle" />}
                onPress={() => root.openUrlInBrowser(item.attribution.link)}
              />
            </GroupedRow>
          )
        }
      />
    </Screen>
  );
});
