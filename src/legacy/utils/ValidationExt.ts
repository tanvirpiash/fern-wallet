import { isNotBlank } from '@ivy/kotlin/Kotlin';

export function isNotNullOrBlank(self: string | null | undefined): self is string {
  return self != null && isNotBlank(self);
}
