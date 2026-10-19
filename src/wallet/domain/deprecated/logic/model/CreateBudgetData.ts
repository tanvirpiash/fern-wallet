export interface CreateBudgetData {
  readonly name: string;
  readonly amount: number;
  readonly categoryIdsSerialized: string;
  readonly accountIdsSerialized: string;
}

export function CreateBudgetData(p: CreateBudgetData): CreateBudgetData {
  return p;
}
