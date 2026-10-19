import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Schema from 'effect/Schema';
import { HttpClient } from '@ivy/data/di/KtorClientModule';
import { injectable } from '@ivy/di/Hilt';
import { tryCatch } from '@ivy/kotlin/coroutines';
import { Field, KSerializerImpl, serializable, type FieldSpecs } from '@ivy/kotlinx/serialization';

export class ReleasesDataSource {
  static readonly Tag = Context.Service<ReleasesDataSource>('com.ivy.releases.ReleasesDataSource');
  static readonly layer: Layer.Layer<ReleasesDataSource> = injectable(
    ReleasesDataSource.Tag,
    () => [HttpClient] as const,
    (httpClient) => new ReleasesDataSource(httpClient),
  );

  constructor(private readonly httpClient: HttpClient) {}

  // NOTE(port): the nested `@Serializable data class ReleaseDto` is declared in the `ReleasesDataSource` namespace
  // below (TS class/namespace merging requires it to follow the class).

  fetchReleaseInfo(): Effect.Effect<ReleasesDataSource.ReleaseDto[] | null> {
    return tryCatch(
      // withContext(Dispatchers.IO)
      Effect.gen({ self: this }, function* () {
        return yield* (yield* this.httpClient.get('https://api.github.com/repos/Ivy-Apps/ivy-wallet/releases')).body(
          ReleasesDataSource.ReleaseDtoList,
        );
      }),
      () => null,
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace ReleasesDataSource {
  /** @Keep @Serializable */
  export interface ReleaseDto {
    /** @SerialName("tag_name") */
    readonly releaseName: string;
    /** @SerialName("html_url") */
    readonly releaseUrl: string;
    /** @SerialName("published_at") */
    readonly releaseDate: string;
    /** @SerialName("body") */
    readonly commits: string | null;
  }

  export const ReleaseDto = serializable<ReleaseDto>({
    releaseName: Field.string().named('tag_name'),
    releaseUrl: Field.string().named('html_url'),
    releaseDate: Field.string().named('published_at'),
    commits: Field.string().nullable().named('body'),
  });

  /**
   * NOTE(port): `body<List<ReleaseDto>?>()` — the runtime has no `ListSerializer(T).nullable` for a top-level JSON
   * array, so this is a minimal KSerializer for `List<ReleaseDto>?` (same approach as `ExchangeRatesResponse`).
   */
  class ReleaseDtoListSerializer extends KSerializerImpl<ReleaseDto[] | null> {
    constructor() {
      super({} as FieldSpecs<ReleaseDto[] | null>);
      (this as { schema: Schema.Top }).schema = Schema.NullOr(
        Schema.Array(ReleaseDto.schema as never),
      ) as unknown as Schema.Top;
    }

    override revive(json: Record<string, unknown>): ReleaseDto[] | null {
      const list = json as unknown as Record<string, unknown>[] | null;
      return list == null ? null : list.map((it) => ReleaseDto.revive(it));
    }

    override encode(value: ReleaseDto[] | null): Record<string, unknown> {
      return (value == null ? null : value.map((it) => ReleaseDto.encode(it))) as unknown as Record<string, unknown>;
    }
  }

  /** @internal `List<ReleaseDto>?` serializer */
  export const ReleaseDtoList: KSerializerImpl<ReleaseDto[] | null> = new ReleaseDtoListSerializer();
}
