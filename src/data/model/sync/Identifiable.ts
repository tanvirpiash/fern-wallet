import type { UniqueId } from './UniqueId';

export interface Identifiable<ID extends UniqueId> {
  readonly id: ID;
}
