import * as EffectContext from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { File } from 'expo-file-system';
import { Json } from '@ivy/base/di/KotlinxSerializationModule';
import { Charsets, toByteArray } from '@ivy/data/file/FileSystem';
import { injectable } from '@ivy/di/Hilt';
import { UUID } from '@ivy/kotlin/UUID';
import { Field, serializable } from '@ivy/kotlinx/serialization';
import { DriveHttpClient, type HttpClient, type HttpResponse } from '../di/DriveBackupModule';

export class DriveApiException extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'DriveApiException';
  }
}

/** @Keep @Serializable */
export interface DriveFileDto {
  readonly id: string;
  readonly name: string;
  readonly createdTime: string | null;
  // Drive v3 returns the size as a string
  readonly size: string | null;
}

export const DriveFileDto = serializable<DriveFileDto>({
  id: Field.string().named('id'),
  name: Field.string().named('name'),
  createdTime: Field.string().nullable().default(null).named('createdTime'),
  size: Field.string().nullable().default(null).named('size'),
});

/** @Keep @Serializable (private) */
interface DriveFileListDto {
  readonly files: readonly DriveFileDto[];
}

const DriveFileListDto = serializable<DriveFileListDto>({
  files: Field.list(DriveFileDto)
    .default(() => [])
    .named('files'),
});

/** @Keep @Serializable (private) */
interface DriveAboutDto {
  readonly user: DriveUserDto | null;
}

/** @Keep @Serializable (private) */
interface DriveUserDto {
  readonly emailAddress: string | null;
}

const DriveUserDto = serializable<DriveUserDto>({
  emailAddress: Field.string().nullable().default(null).named('emailAddress'),
});

const DriveAboutDto = serializable<DriveAboutDto>({
  user: Field.obj(DriveUserDto).nullable().default(null).named('user'),
});

/** @Keep @Serializable (private) */
interface DriveFileMetadataDto {
  readonly name: string;
  readonly parents: readonly string[];
}

const DriveFileMetadataDto = serializable<DriveFileMetadataDto>({
  name: Field.string().named('name'),
  parents: Field.list(Field.string()).named('parents'),
});

/**
 * A minimal Google Drive v3 REST client limited to the hidden "appDataFolder" space.
 * @see <a href="https://developers.google.com/drive/api/guides/appdata">Drive app data</a>
 *
 * NOTE(port): `java.io.File` → expo-file-system `File`.
 */
export class GoogleDriveApi {
  static readonly Tag = EffectContext.Service<GoogleDriveApi>('com.ivy.drivebackup.data.GoogleDriveApi');
  static readonly layer: Layer.Layer<GoogleDriveApi> = injectable(
    GoogleDriveApi.Tag,
    () => [DriveHttpClient, Json] as const,
    (httpClient, json) => new GoogleDriveApi(httpClient, json),
  );

  constructor(
    /** @DriveHttpClient */
    private readonly httpClient: HttpClient,
    private readonly json: Json,
  ) {}

  accountEmail(accessToken: string): Effect.Effect<string | null> {
    return Effect.gen({ self: this }, function* () {
      const response = yield* this.ensureSuccess(
        yield* this.httpClient.get(`${GoogleDriveApi.DRIVE_API}/about`, {
          bearerAuth: accessToken,
          parameters: { fields: 'user(emailAddress)' },
        }),
      );
      return response.body(DriveAboutDto).user?.emailAddress ?? null;
    });
  }

  listFiles(accessToken: string): Effect.Effect<readonly DriveFileDto[]> {
    return Effect.gen({ self: this }, function* () {
      const response = yield* this.ensureSuccess(
        yield* this.httpClient.get(`${GoogleDriveApi.DRIVE_API}/files`, {
          bearerAuth: accessToken,
          parameters: {
            spaces: GoogleDriveApi.APP_DATA_FOLDER,
            fields: `files(${GoogleDriveApi.FILE_FIELDS})`,
            orderBy: 'createdTime desc',
            pageSize: GoogleDriveApi.MAX_PAGE_SIZE,
          },
        }),
      );
      return response.body(DriveFileListDto).files;
    });
  }

  upload(accessToken: string, name: string, file: File): Effect.Effect<DriveFileDto> {
    return Effect.gen({ self: this }, function* () {
      const boundary = `ivy_wallet_${UUID.randomUUID()}`;
      const metadata = this.json.encodeToString(
        DriveFileMetadataDto,
        DriveFileMetadataDto.create({ name, parents: [GoogleDriveApi.APP_DATA_FOLDER] }),
      );
      const body = new ByteArrayOutputStream();
      body.writeUtf8(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`);
      body.writeUtf8(`${metadata}\r\n`);
      body.writeUtf8(`--${boundary}\r\nContent-Type: application/zip\r\n\r\n`);
      body.write(file.bytesSync());
      body.writeUtf8(`\r\n--${boundary}--\r\n`);

      const response = yield* this.ensureSuccess(
        yield* this.httpClient.post(`${GoogleDriveApi.DRIVE_UPLOAD_API}/files`, {
          bearerAuth: accessToken,
          parameters: {
            uploadType: 'multipart',
            fields: GoogleDriveApi.FILE_FIELDS,
          },
          // ByteArrayContent(bytes = body, contentType = ContentType.parse("multipart/related; boundary=$boundary"))
          body: body.toByteArray(),
          contentType: `multipart/related; boundary=${boundary}`,
        }),
      );
      return response.body(DriveFileDto);
    });
  }

  download(accessToken: string, fileId: string, destination: File): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const response = yield* this.ensureSuccess(
        yield* this.httpClient.get(`${GoogleDriveApi.DRIVE_API}/files/${fileId}`, {
          bearerAuth: accessToken,
          parameters: { alt: 'media' },
        }),
      );
      // destination.writeBytes(…)
      if (!destination.exists) destination.create({ intermediates: true });
      destination.writeSync(response.bodyAsBytes());
    });
  }

  delete(accessToken: string, fileId: string): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.ensureSuccess(
        yield* this.httpClient.delete(`${GoogleDriveApi.DRIVE_API}/files/${fileId}`, {
          bearerAuth: accessToken,
        }),
      );
    });
  }

  /**
   * Revokes the app's access to the user's Google Account.
   */
  revoke(accessToken: string): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.ensureSuccess(
        yield* this.httpClient.submitForm(
          /* url = */ GoogleDriveApi.OAUTH_REVOKE_URL,
          /* formParameters = */ { token: accessToken },
        ),
      );
    });
  }

  /** NOTE(port): `throw DriveApiException` → a defect (`Effect.die`), like an unchecked Kotlin exception. */
  private ensureSuccess(self: HttpResponse): Effect.Effect<HttpResponse> {
    if (!self.isSuccess()) {
      return Effect.die(
        new DriveApiException(
          /* statusCode = */ self.status,
          /* message = */ `Google Drive error ${self.status}: ${self.bodyAsText().slice(0, GoogleDriveApi.MAX_ERROR_LENGTH)}`,
        ),
      );
    }
    return Effect.succeed(self);
  }

  private static readonly DRIVE_API = 'https://www.googleapis.com/drive/v3';
  private static readonly DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
  private static readonly OAUTH_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
  private static readonly APP_DATA_FOLDER = 'appDataFolder';
  private static readonly FILE_FIELDS = 'id,name,createdTime,size';
  private static readonly MAX_PAGE_SIZE = 100;
  private static readonly MAX_ERROR_LENGTH = 300;
}

/**
 * NOTE(port): `java.io.ByteArrayOutputStream` + the private `ByteArrayOutputStream.writeUtf8(text)` extension.
 */
class ByteArrayOutputStream {
  private readonly chunks: Uint8Array[] = [];
  private size = 0;

  write(bytes: Uint8Array): void {
    this.chunks.push(bytes);
    this.size += bytes.length;
  }

  writeUtf8(text: string): void {
    this.write(toByteArray(text, Charsets.UTF_8));
  }

  toByteArray(): Uint8Array {
    const out = new Uint8Array(this.size);
    let offset = 0;
    for (const c of this.chunks) {
      out.set(c, offset);
      offset += c.length;
    }
    return out;
  }
}
