import { Column, Row, Spacer } from '@ivy/compose/foundation/layout';
import { Icon, painterResource } from '@ivy/compose/image';
import { ElevatedCard, MaterialTheme, Text } from '@ivy/compose/material3';
import { LocalUriHandler } from '@ivy/compose/platform';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { IvyColors } from '@ivy/design/system/colors/IvyColors';
import { R } from '@ivy/R';

export const IvyWalletGitHubRepoUrl = 'https://github.com/Ivy-Apps/ivy-wallet';

export const OpenSourceCard = composable(function OpenSourceCard({ modifier = Modifier }: { modifier?: ModifierImpl }) {
  const uriHandler = LocalUriHandler.current;
  return (
    <ElevatedCard
      modifier={modifier.fillMaxWidth()}
      onClick={() => {
        uriHandler.openUri(IvyWalletGitHubRepoUrl);
      }}
    >
      <Row modifier={Modifier.padding({ horizontal: 16, vertical: 12 })} verticalAlignment={Alignment.CenterVertically}>
        <GitHubLogo />
        <Spacer modifier={Modifier.width(12)} />
        <OpenSourceTexts />
      </Row>
    </ElevatedCard>
  );
});

const GitHubLogo = composable(function GitHubLogo({ modifier = Modifier }: { modifier?: ModifierImpl }) {
  return <Icon modifier={modifier} painter={painterResource(R.drawable.github_logo)} contentDescription={null} />;
});

const OpenSourceTexts = composable(function OpenSourceTexts({ modifier = Modifier }: { modifier?: ModifierImpl }) {
  return (
    <Column modifier={modifier}>
      <Text
        text={stringResource(R.string.ivy_wallet_open_source)}
        style={MaterialTheme.typography.bodyMedium}
        fontWeight={FontWeight.Bold}
      />
      <Text text={IvyWalletGitHubRepoUrl} style={MaterialTheme.typography.labelSmall} color={IvyColors.Blue.primary} />
    </Column>
  );
});
