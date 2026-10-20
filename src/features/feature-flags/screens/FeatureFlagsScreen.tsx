// Feature flags ("Advanced features"): a section per group, a switch per flag; tapping the row or the switch flips it.
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { FlatList } from 'react-native';
import {
  EmptyState,
  GroupedRow,
  groupPosition,
  Icons,
  ListRow,
  Screen,
  SectionHeader,
  Switch,
  TopBar,
  useFern,
  type GroupPosition,
} from '@ivy/fern/ui';
import { useFeatureFlagsScreen, type FeatureSection, type FeatureToggle } from '../hooks/useFeatureFlagsScreen';

type FeatureListItem =
  | { readonly kind: 'header'; readonly key: string; readonly name: string; readonly first: boolean }
  | {
      readonly kind: 'toggle';
      readonly key: string;
      readonly feature: FeatureToggle;
      readonly position: GroupPosition;
    };

/** Each section = a header followed by its toggles grouped into one card. */
function toListItems(sections: readonly FeatureSection[]): FeatureListItem[] {
  return sections.flatMap((section, index): FeatureListItem[] => [
    { kind: 'header', key: `h:${index}:${section.name}`, name: section.name, first: index === 0 },
    ...section.features.map((feature, i): FeatureListItem => ({
      kind: 'toggle',
      key: `t:${feature.key}`,
      feature,
      position: groupPosition(i, section.features.length),
    })),
  ]);
}

export function FeatureFlagsScreen(): ReactNode {
  const { sections, toggle } = useFeatureFlagsScreen();
  const { space } = useFern();

  return (
    <Screen padded={false} topBar={<TopBar title="Features" onBack={() => router.back()} />}>
      <FlatList
        data={toListItems(sections)}
        keyExtractor={(it) => it.key}
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xxl }}
        ListEmptyComponent={<EmptyState icon={Icons.Toggle} title="No features to configure" />}
        renderItem={({ item }) =>
          item.kind === 'header' ? (
            <SectionHeader title={item.name} style={item.first ? { paddingTop: space.s } : undefined} />
          ) : (
            <GroupedRow position={item.position} dividerInset={space.l}>
              <ListRow
                title={item.feature.name}
                subtitle={item.feature.description}
                onPress={() => toggle(item.feature.key)}
                trailing={
                  <Switch
                    value={item.feature.enabled}
                    onChange={() => toggle(item.feature.key)}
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
}
