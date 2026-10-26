// Feature flags ("Advanced features"): a section per group, a switch per flag; tapping the row or the switch flips it.
import { router } from 'expo-router';
import { Fragment, type ReactNode } from 'react';
import { EmptyState, Icons, ListGroup, Screen, SectionHeader, SwitchRow, TopBar, useFern } from '@fern/fern/ui';
import { useFeatureFlagsScreen } from '../hooks/useFeatureFlagsScreen';

export function FeatureFlagsScreen(): ReactNode {
  const { sections, toggle } = useFeatureFlagsScreen();
  const { space } = useFern();

  return (
    <Screen scroll topBar={<TopBar title="Features" onBack={() => router.back()} border />}>
      {sections.length === 0 && <EmptyState icon={Icons.Toggle} title="No features to configure" />}
      {/* Each section = a header followed by its toggles grouped into one card (a short, fixed list: ListGroup). */}
      {sections.map((section, index) => (
        <Fragment key={`${index}:${section.name}`}>
          <SectionHeader title={section.name} style={index === 0 ? { paddingTop: space.s } : undefined} />
          <ListGroup inset={space.l}>
            {section.features.map((feature) => (
              <SwitchRow
                key={feature.key}
                title={feature.name}
                subtitle={feature.description}
                value={feature.enabled}
                onChange={() => toggle(feature.key)}
              />
            ))}
          </ListGroup>
        </Fragment>
      ))}
    </Screen>
  );
}
