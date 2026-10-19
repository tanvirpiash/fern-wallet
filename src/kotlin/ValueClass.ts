/**
 * Kotlin `@JvmInline value class` equivalent.
 *
 * Instances are *interned* frozen objects: the same underlying value always yields the same object, so
 * `===`, `Map`/`Set` keys, `includes()` and Effect `Equal.equals` behave like Kotlin value-class equality,
 * while the property accessor (`.value`, `.id`, `.code`) stays 1:1 with Kotlin.
 *
 *   @JvmInline value class AccountId(override val value: UUID) : UniqueId
 *   -> export interface AccountId extends UniqueId { readonly value: UUID }
 *      export const AccountId = valueClass<AccountId, UUID>('AccountId', 'value');
 *      AccountId(uuid).value === uuid
 */
export type ValueClassFactory<T, V> = ((value: V) => T) & {
  /** `is AccountId` */
  is(x: unknown): x is T;
  readonly className: string;
};

const BRAND = Symbol.for('ivy.valueClass');

export function valueClass<T extends object, V>(
  className: string,
  property: keyof T & string,
): ValueClassFactory<T, V> {
  const cache = new Map<V, T>();
  const factory = (value: V): T => {
    let inst = cache.get(value);
    if (!inst) {
      inst = Object.freeze({
        [property]: value,
        [BRAND]: className,
        toString(): string {
          return `${className}(${property}=${String(value)})`;
        },
        toJSON(): unknown {
          return value;
        },
      }) as unknown as T;
      cache.set(value, inst);
    }
    return inst;
  };
  return Object.assign(factory, {
    is(x: unknown): x is T {
      return typeof x === 'object' && x !== null && (x as Record<symbol, unknown>)[BRAND] === className;
    },
    className,
  });
}
