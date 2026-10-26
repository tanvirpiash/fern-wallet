// UI: Fresh UI (Fern). Kotlin `ImportProcessing(progressPercent)`: "Please wait", the percent, "Importing the CSV
// file" and a progress bar. Shared by ImportScreen (LOADING) and CSVScreen (Processing). No back/top bar: the
// import VM consumes back while loading.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { FText, Icon, Icons, ProgressBar, Screen, useFern } from '@fern/fern/ui';
import { t } from '@fern/core/i18n';

export function ImportProgressView({ progressPercent }: { progressPercent: number }): ReactNode {
  const { colors, radius, space } = useFern();
  const percent = Math.max(0, Math.min(100, Math.round(progressPercent)));
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.xxl }}>
        <View style={{ alignItems: 'center', gap: space.l }}>
          <View
            style={{
              width: 88,
              height: 88,
              borderRadius: radius.pill,
              backgroundColor: colors.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon icon={Icons.Download} size={36} color="onPrimarySoft" />
          </View>
          <FText variant="h1" align="center">
            {t('please_wait')}
          </FText>
          <FText variant="body" color="textMuted" align="center">
            {t('importing_the_csv_file')}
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
