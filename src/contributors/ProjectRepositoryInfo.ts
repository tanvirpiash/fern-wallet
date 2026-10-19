export interface ProjectRepositoryInfo {
  readonly forks: string;
  readonly stars: string;
  readonly url: string;
}

export function ProjectRepositoryInfo(p: ProjectRepositoryInfo): ProjectRepositoryInfo {
  return p;
}
