import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import * as Schema from 'effect/Schema';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { HttpClient } from '@ivy/data/di/KtorClientModule';
import { injectable } from '@ivy/di/Hilt';
import { tryCatch } from '@ivy/kotlin/coroutines';
import { messageOf } from '@ivy/kotlin/Kotlin';
import { Field, KSerializerImpl, serializable, type FieldSpecs } from '@ivy/kotlinx/serialization';

export class IvyWalletRepositoryDataSource {
  static readonly Tag = Context.Service<IvyWalletRepositoryDataSource>(
    'com.ivy.contributors.IvyWalletRepositoryDataSource',
  );
  static readonly layer: Layer.Layer<IvyWalletRepositoryDataSource> = injectable(
    IvyWalletRepositoryDataSource.Tag,
    () => [HttpClient, DispatchersProvider] as const,
    (httpClient, dispatchersProvider) => new IvyWalletRepositoryDataSource(httpClient, dispatchersProvider),
  );

  constructor(
    private readonly httpClient: HttpClient,
    private readonly dispatchersProvider: DispatchersProvider,
  ) {}

  // NOTE(port): the nested `@Serializable` data classes `ContributorDto` / `IvyWalletRepositoryInfo` are declared in
  // the `IvyWalletRepositoryDataSource` namespace below (TS class/namespace merging requires it to follow the class).

  // companion object
  private static readonly CONTRIBUTORS_PER_PAGE = 100;
  private static readonly DISPLAY_ANONYMOUS_CONTRIBUTORS = true;
  private static readonly INITIAL_PAGE = 1;

  fetchContributors(): Effect.Effect<Result.Result<IvyWalletRepositoryDataSource.ContributorDto[], string>> {
    // withContext(dispatchersProvider.io)
    void this.dispatchersProvider;
    return this.pagingSource();
  }

  private pagingSource(): Effect.Effect<Result.Result<IvyWalletRepositoryDataSource.ContributorDto[], string>> {
    return Effect.result(
      Effect.gen({ self: this }, function* () {
        const contributorsSource: IvyWalletRepositoryDataSource.ContributorDto[] = [];
        let currentPage: number | null = IvyWalletRepositoryDataSource.INITIAL_PAGE;
        while (currentPage != null) {
          const contributorsResult = yield* this.getContributorsFromRequest(currentPage);
          if (Result.isFailure(contributorsResult)) {
            const errorMessage = contributorsResult.failure;
            currentPage = null;
            return yield* Effect.fail(errorMessage);
          }
          if (Result.isSuccess(contributorsResult)) {
            const results = contributorsResult.success;
            currentPage = this.getNextPage(results, currentPage);
            if (currentPage != null) contributorsSource.push(...results);
          }
          if (currentPage == null) {
            break;
          }
        }
        return [...contributorsSource];
      }),
    );
  }

  private getContributorsFromRequest(
    currentPage: number,
  ): Effect.Effect<Result.Result<IvyWalletRepositoryDataSource.ContributorDto[], string>> {
    // NOTE(port): Ktor `parameter(name, value)` -> query string appended to the URL.
    const params =
      `anon=${String(IvyWalletRepositoryDataSource.DISPLAY_ANONYMOUS_CONTRIBUTORS)}` +
      `&per_page=${IvyWalletRepositoryDataSource.CONTRIBUTORS_PER_PAGE}` +
      `&page=${currentPage}`;
    return tryCatch(
      Effect.gen({ self: this }, function* () {
        const contributorsDto = yield* (yield* this.httpClient.get(
          `https://api.github.com/repos/Ivy-Apps/ivy-wallet/contributors?${params}`,
        )).body(IvyWalletRepositoryDataSource.ContributorDtoList);
        return Result.succeed(contributorsDto) as Result.Result<IvyWalletRepositoryDataSource.ContributorDto[], string>;
      }),
      (e) =>
        Result.fail(messageOf(e) ?? 'Unknown Error') as Result.Result<
          IvyWalletRepositoryDataSource.ContributorDto[],
          string
        >,
    );
  }

  private getNextPage(
    contributors: readonly IvyWalletRepositoryDataSource.ContributorDto[] | null,
    currentPage: number | null,
  ): number | null {
    return contributors != null && contributors.length === 0 ? null : currentPage != null ? currentPage + 1 : null;
  }

  fetchRepositoryInfo(): Effect.Effect<IvyWalletRepositoryDataSource.IvyWalletRepositoryInfo | null> {
    return tryCatch(
      // withContext(Dispatchers.IO)
      Effect.gen({ self: this }, function* () {
        return yield* (yield* this.httpClient.get('https://api.github.com/repos/Ivy-Apps/ivy-wallet')).body(
          IvyWalletRepositoryDataSource.IvyWalletRepositoryInfo,
        );
      }),
      () => null,
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace IvyWalletRepositoryDataSource {
  /** @Keep @Serializable @Suppress("DataClassDefaultValues") */
  export interface ContributorDto {
    readonly login: string | null;
    /** @SerialName("avatar_url") */
    readonly avatarUrl: string | null;
    readonly contributions: number;
    /** @SerialName("html_url") */
    readonly link: string | null;
  }

  export const ContributorDto = serializable<ContributorDto>({
    login: Field.string().nullable().default(null),
    avatarUrl: Field.string().nullable().default(null).named('avatar_url'),
    contributions: Field.int(),
    link: Field.string().nullable().default(null).named('html_url'),
  });

  /** @Keep @Serializable */
  export interface IvyWalletRepositoryInfo {
    /** @SerialName("forks") */
    readonly forks: number;
    /** @SerialName("stargazers_count") */
    readonly stars: number;
    /** @SerialName("html_url") */
    readonly url: string;
  }

  export const IvyWalletRepositoryInfo = serializable<IvyWalletRepositoryInfo>({
    forks: Field.int().named('forks'),
    stars: Field.int().named('stargazers_count'),
    url: Field.string().named('html_url'),
  });

  /**
   * NOTE(port): `body<List<ContributorDto>>()` — the runtime has no `ListSerializer(T)` for a top-level JSON array, so
   * this is a minimal KSerializer for `List<ContributorDto>` (same approach as `ExchangeRatesResponse`).
   */
  class ContributorDtoListSerializer extends KSerializerImpl<ContributorDto[]> {
    constructor() {
      super({} as FieldSpecs<ContributorDto[]>);
      (this as { schema: Schema.Top }).schema = Schema.Array(ContributorDto.schema as never) as unknown as Schema.Top;
    }

    override revive(json: Record<string, unknown>): ContributorDto[] {
      return (json as unknown as Record<string, unknown>[]).map((it) => ContributorDto.revive(it));
    }

    override encode(value: ContributorDto[]): Record<string, unknown> {
      return value.map((it) => ContributorDto.encode(it)) as unknown as Record<string, unknown>;
    }
  }

  /** @internal `List<ContributorDto>` serializer */
  export const ContributorDtoList: KSerializerImpl<ContributorDto[]> = new ContributorDtoListSerializer();
}
