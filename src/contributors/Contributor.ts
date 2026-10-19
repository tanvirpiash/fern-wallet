export interface Contributor {
  readonly name: string;
  readonly photoUrl: string;
  readonly contributionsCount: string;
  readonly githubProfileUrl: string;
}

export function Contributor(p: Contributor): Contributor {
  return p;
}
