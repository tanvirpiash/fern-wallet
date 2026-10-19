import { describe, expect, it } from 'vitest';
import { Json } from '@ivy/base/di/KotlinxSerializationModule';
import { UUID } from '@ivy/kotlin/UUID';
import { Field, ListSerializer, SerializationException, serializable } from '@ivy/kotlinx/serialization';

interface ReleaseDto {
  readonly name: string;
  readonly tagName: string;
  readonly draft: boolean;
  readonly assets: readonly string[];
}

const ReleaseDto = serializable<ReleaseDto>({
  name: Field.string(),
  tagName: Field.string().named('tag_name'),
  draft: Field.boolean().default(false),
  assets: Field.list(Field.string()).default(() => []),
});

describe('kotlinx.serialization ListSerializer', () => {
  const json = new Json(/* ignoreUnknownKeys = */ true, /* isLenient = */ true);

  it('decodes a top-level JSON array of @Serializable objects', () => {
    const text = JSON.stringify([
      { name: 'v1', tag_name: '1.0.0', draft: 'true', unknown: 1 },
      { name: 'v2', tag_name: '2.0.0', assets: ['apk'] },
    ]);
    expect(json.decodeFromString(ListSerializer(ReleaseDto), text)).toEqual([
      { name: 'v1', tagName: '1.0.0', draft: true, assets: [] },
      { name: 'v2', tagName: '2.0.0', draft: false, assets: ['apk'] },
    ]);
    expect(json.decodeFromString(ListSerializer(ReleaseDto), '[]')).toEqual([]);
  });

  it('decodes primitive elements (revived like fields)', () => {
    const id = UUID.randomUUID();
    expect(ListSerializer(Field.string()).decodeFromString('["a", 1]')).toEqual(['a', '1']);
    expect(ListSerializer(Field.int()).decodeFromString('[1, "2"]')).toEqual([1, 2]);
    expect(ListSerializer(Field.uuid()).decodeFromString(JSON.stringify([id.toUpperCase()]))).toEqual([id]);
    expect(ListSerializer(Field.string().nullable()).decodeFromString('["a", null]')).toEqual(['a', null]);
  });

  it('rejects non-arrays and invalid elements', () => {
    expect(() => ListSerializer(ReleaseDto).decodeFromString('{"name":"v1","tag_name":"1"}')).toThrow(
      SerializationException,
    );
    expect(() => ListSerializer(ReleaseDto).decodeFromString('[{"name":"v1"}]')).toThrow(SerializationException);
    expect(() => ListSerializer(Field.string()).decodeFromString('["a", null]')).toThrow(SerializationException);
  });

  it('encodes to a JSON array (encodeDefaults = false)', () => {
    const releases: readonly ReleaseDto[] = [
      ReleaseDto.create({ name: 'v1', tagName: '1.0.0' }),
      ReleaseDto.create({ name: 'v2', tagName: '2.0.0', draft: true, assets: ['apk'] }),
    ];
    const text = json.encodeToString(ListSerializer(ReleaseDto), releases);
    expect(JSON.parse(text)).toEqual([
      { name: 'v1', tag_name: '1.0.0' },
      { name: 'v2', tag_name: '2.0.0', draft: true, assets: ['apk'] },
    ]);
    expect(json.decodeFromString(ListSerializer(ReleaseDto), text)).toEqual(releases);
  });

  it('nests as a field and as a list element', () => {
    const Matrix = ListSerializer(ListSerializer(Field.int()));
    expect(Matrix.decodeFromString('[[1,2],[],[3]]')).toEqual([[1, 2], [], [3]]);
    expect(Matrix.encodeToString([[1], [2, 3]])).toBe('[[1],[2,3]]');
  });
});
