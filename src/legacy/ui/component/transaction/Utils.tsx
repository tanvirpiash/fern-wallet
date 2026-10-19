import type { Category } from '@ivy/data/model/Category';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
// NOTE(port): `@Composable` returning a value -> plain function called during render.
export function category(categoryId: UUID | null, categories: readonly Category[]): Category | null {
  const targetId = categoryId;
  if (targetId == null) return null;
  return ivyWalletCtx().categoryMap.get(targetId) ?? categories.find((it) => it.id.value === targetId) ?? null;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
// NOTE(port): `@Composable` returning a value -> plain function called during render.
export function account(accountId: UUID | null, accounts: readonly Account[]): Account | null {
  const targetId = accountId;
  if (targetId == null) return null;
  return ivyWalletCtx().accountMap.get(targetId) ?? accounts.find((it) => it.id === targetId) ?? null;
}
