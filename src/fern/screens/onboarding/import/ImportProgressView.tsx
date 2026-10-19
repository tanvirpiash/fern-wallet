// UI: Fresh UI (Fern). Kotlin `ImportProcessing(progressPercent)`: "Please wait", the percent, "Importing the CSV
// file" and a progress bar. Shared by ImportScreen (LOADING) and CSVScreen (Processing). No back/top bar: the
// import VM consumes back while loading.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { FText, Icon, Icons, ProgressBar, Screen, useFern } from '@ivy/fern/ui';
import { R } from '@ivy/R';

export function ImportProgressView({ progressPercent }: { progressPercent: number }): ReactNode {
  const { colors, space } = useFern();
  const percent = Math.max(0, Math.min(100, Math.round(progressPercent)));
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.xxl }}>
        <View style={{ alignItems: 'center', gap: space.l }}>
          <View
            style={{
              width: 88,
              height: 88,
              borderRadius: 44,
              backgroundColor: colors.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon icon={Icons.Download} size={36} color="onPrimarySoft" />
          </View>
          <FText variant="h1" align="center">
            {stringResource(R.string.please_wait)}
          </FText>
          <FText variant="body" color="textMuted" align="center">
            {stringResource(R.string.importing_the_csv_file)}
          </FText>
        </View>
        <View style={{ gap: space.m }}>
          <ProgressBar progress={percent / 100} height={12} />
          <FText variant="amountL" align="center" accessibilityLabel={`${percent} percent`}>
            {`${percent}%`}
          </FText>
        </View>
      </View>
    </Screen>
  );
}
