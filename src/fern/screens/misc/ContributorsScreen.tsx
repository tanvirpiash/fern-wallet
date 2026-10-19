// UI: Fresh UI (Fern). Kotlin `ContributorsScreenImpl()` contract + behaviour (project stars/forks, contributor list,
// tap → GitHub profile, "Try again" on error, GitHub link); the layout is new.
import { useState, type ReactNode } from 'react';
import { FlatList, Image, View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import type { Contributor } from '@ivy/contributors/Contributor';
import { ContributorsEvent } from '@ivy/contributors/ContributorsEvent';
import type { ProjectResponse } from '@ivy/contributors/ContributorsState';
import { ContributorsViewModel } from '@ivy/contributors/ContributorsViewModel';
import {
  Button,
  Card,
  EmptyState,
  FText,
  IconButton,
  Icons,
  ListRow,
  Row,
  Screen,
  SectionHeader,
  Skeleton,
  TopBar,
  useFern,
} from '@ivy/fern/ui';
import { rootScreen } from '@ivy/legacy/IvyComposeApp';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { R } from '@ivy/R';
import { GroupedRow, groupPosition, ListSkeleton, MiscIcons } from './shared';

const REPO_URL = 'https://github.com/Ivy-Apps/ivy-wallet';
const FORK_URL = 'https://github.com/Ivy-Apps/ivy-wallet/fork';
const AVATAR = 44;

/** Kotlin `ContributorsScreenImpl()`. */
export const ContributorsScreenImpl = composable(function ContributorsScreenImpl(): ReactNode {
  const viewModel = screenScopedViewModel(ContributorsViewModel);
  const uiState = viewModel.uiState();
  const nav = navigation();
  const root = rootScreen();
  const { radius, space } = useFern();

  const contributors = uiState.contributorsResponse;
  const title =
    contributors._tag === 'Success'
      ? stringResource(R.string.contributors_number, contributors.contributors.length)
      : stringResource(R.string.project_contributors);

  const topBar = (
    <TopBar
      title={title}
      onBack={() => nav.back()}
      actions={
        <IconButton icon={Icons.ExternalLink} label="Open on GitHub" onPress={() => root.openUrlInBrowser(REPO_URL)} />
      }
    />
  );

  if (contributors._tag === 'Error') {
    return (
      <Screen topBar={topBar}>
        <EmptyState
          icon={Icons.Error}
          title="Couldn't load contributors"
          message={contributors.errorMessage}
          action={stringResource(R.string.try_again)}
          onAction={() => viewModel.onEvent(ContributorsEvent.TryAgainButtonClicked)}
          style={{ flex: 1, justifyContent: 'center' }}
        />
      </Screen>
    );
  }

  if (contributors._tag === 'Loading') {
    return (
      <Screen topBar={topBar} scroll>
        <Skeleton height={132} radius={radius.l} style={{ marginTop: space.s }} />
        <SectionHeader title={stringResource(R.string.project_contributors)} />
        <ListSkeleton rows={8} />
      </Screen>
    );
  }

  const list = contributors.contributors;
  return (
    <Screen padded={false} topBar={topBar}>
      <FlatList
        data={list}
        keyExtractor={(it, i) => `${i}:${it.name}`}
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xxl }}
        ListHeaderComponent={
          <>
            <ProjectCard project={uiState.projectResponse} onOpen={(url) => root.openUrlInBrowser(url)} />
            <SectionHeader title={stringResource(R.string.project_contributors)} />
          </>
        }
        ListEmptyComponent={<EmptyState icon={MiscIcons.People} title="No contributors yet" />}
        renderItem={({ item, index }) => (
          <GroupedRow position={groupPosition(index, list.length)} dividerInset={space.l + AVATAR + space.m}>
            <ContributorRow
              contributor={item}
              onPress={
                // Kotlin: only opens when the profile URL isn't blank.
                item.githubProfileUrl.trim().length > 0 ? () => root.openUrlInBrowser(item.githubProfileUrl) : undefined
              }
            />
          </GroupedRow>
        )}
      />
    </Screen>
  );
});

function ProjectCard({ project, onOpen }: { project: ProjectResponse; onOpen: (url: string) => void }): ReactNode {
  const { radius, space } = useFern();
  if (project._tag === 'Loading') {
    return <Skeleton height={132} radius={radius.l} style={{ marginTop: space.s }} />;
  }
  if (project._tag === 'Error') {
    // Kotlin shows nothing when the repository info fails to load.
    return null;
  }
  const info = project.projectInfo;
  return (
    <Card style={{ marginTop: space.s, gap: space.l }}>
      <View style={{ gap: space.xs }}>
        <FText variant="overline" color="textMuted">
          Open source
        </FText>
        <FText variant="h3">Ivy-Apps/ivy-wallet</FText>
        <FText variant="body" color="textMuted">
          Fern Wallet is built on Ivy Wallet, made by these people.
        </FText>
      </View>
      <Row gap="s" wrap>
        <Button
          label={`${info.stars} stars`}
          icon={Icons.Star}
          variant="secondary"
          size="s"
          onPress={() => onOpen(info.url)}
        />
        <Button
          label={`${info.forks} forks`}
          icon={MiscIcons.Fork}
          variant="secondary"
          size="s"
          onPress={() => onOpen(FORK_URL)}
        />
      </Row>
    </Card>
  );
}

function ContributorRow({ contributor, onPress }: { contributor: Contributor; onPress?: () => void }): ReactNode {
  const count = parseInt(contributor.contributionsCount, 10);
  return (
    <ListRow
      leading={<Avatar url={contributor.photoUrl} name={contributor.name} />}
      title={contributor.name}
      subtitle={
        count === 1
          ? stringResource(R.string.one_contribution)
          : stringResource(R.string.contributions_number, contributor.contributionsCount)
      }
      chevron={onPress != null}
      onPress={onPress}
    />
  );
}

/** Round avatar from `photoUrl`; the name's initial on a neutral disc when there is no photo or it fails. */
function Avatar({ url, name }: { url: string; name: string }): ReactNode {
  const { colors } = useFern();
  const [failed, setFailed] = useState(false);
  const showImage = url.trim().length > 0 && !failed;
  return (
    <View
      style={{
        width: AVATAR,
        height: AVATAR,
        borderRadius: AVATAR / 2,
        backgroundColor: colors.surfaceAlt,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {showImage ? (
        <Image
          source={{ uri: url }}
          onError={() => setFailed(true)}
          accessibilityIgnoresInvertColors
          style={{ width: AVATAR, height: AVATAR }}
        />
      ) : (
        <FText variant="label" color="textMuted">
          {name.slice(0, 1).toUpperCase()}
        </FText>
      )}
    </View>
  );
}
