export function balancePrefix(income: number, expenses: number): string | null {
  if (expenses !== 0.0 && income !== 0.0) {
    return null;
  } else if (expenses < 0.0 && income === 0.0) {
    return '-';
  } else if (income > 0.0 && expenses === 0.0) {
    return '+';
  } else {
    return null;
  }
}

export function compactBalancePrefix(income = 0.0, expenses = 0.0): string {
  const balance = income - expenses;
  if (balance > 0) {
    return '+';
  } else if (balance < 0) {
    return '-';
  } else {
    return '';
  }
}
