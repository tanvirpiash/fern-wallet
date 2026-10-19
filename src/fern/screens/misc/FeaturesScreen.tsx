// UI: Fresh UI (Fern). Kotlin `FeaturesScreenImpl()` contract + behaviour (group headers, a toggle per feature, row
// tap or switch → ToggleFeature); the layout is new.
import type { ReactNode } from 'react';
import { FlatList } from 'react-native';
import { composable } from '@ivy/compose/runtime';
import { FeaturesUiEvent } from '@ivy/features/FeaturesUiEvent';
import type { FeatureItemViewState } from '@ivy/features/FeaturesUiState';
import { FeaturesViewModel } from '@ivy/features/FeaturesViewModel';
import { EmptyState, ListRow, Screen, SectionHeader, Switch, TopBar, useFern } from '@ivy/fern/ui';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { GroupedRow, groupPosition, MiscIcons, type GroupPosition } from './shared';

type FeatureListItem =
  | { readonly kind: 'header'; readonly key: string; readonly name: string; readonly first: boolean }
  | {
      readonly kind: 'toggle';
      readonly key: string;
      readonly feature: FeatureItemViewState.FeatureToggleViewState;
      readonly position: GroupPosition;
    };

/** Header items start a section; the toggles after them are grouped into one card. */
function toListItems(items: readonly FeatureItemViewState[]): FeatureListItem[] {
  const out: FeatureListItem[] = [];
  let section: FeatureItemViewState.FeatureToggleViewState[] = [];
  const flush = (): void => {
    section.forEach((feature, i) =>
      out.push({ kind: 'toggle', key: `t:${feature.key}`, feature, position: groupPosition(i, section.length) }),
    );
    section = [];
  };
  items.forEach((item, index) => {
    if (item._tag === 'FeatureHeaderViewState') {
      flush();
      out.push({ kind: 'header', key: `h:${index}:${item.name}`, name: item.name, first: out.length === 0 });
    } else {
      section.push(item);
    }
  });
  flush();
  return out;
}

/** Kotlin `FeaturesScreenImpl(viewModel = screenScopedViewModel())`. */
export const FeaturesScreenImpl = composable(function FeaturesScreenImpl(): ReactNode {
  const viewModel = screenScopedViewModel(FeaturesViewModel);
  const uiState = viewModel.uiState();
  const nav = navigation();
  const { space } = useFern();

  const onToggle = (key: string): void => viewModel.onEvent(FeaturesUiEvent.ToggleFeature({ key }));
  const data = toListItems(uiState.featureItemViewStates);

  return (
    <Screen padded={false} topBar={<TopBar title="Features" onBack={() => nav.back()} />}>
      <FlatList
        data={data}
        keyExtractor={(it) => it.key}
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xxl }}
        ListEmptyComponent={<EmptyState icon={MiscIcons.Toggle} title="No features to configure" />}
        renderItem={({ item }) =>
          item.kind === 'header' ? (
            <SectionHeader title={item.name} style={item.first ? { paddingTop: space.s } : undefined} />
          ) : (
            <GroupedRow position={item.position} dividerInset={space.l}>
              <ListRow
                title={item.feature.name}
                subtitle={item.feature.description}
                onPress={() => onToggle(item.feature.key)}
                trailing={
                  <Switch
                    value={item.feature.enabled}
                    onChange={() => onToggle(item.feature.key)}
                    label={item.feature.name}
                  />
                }
              />
            </GroupedRow>
          )
        }
      />
    </Screen>
  );
});
