/** Credits shown on the Attributions screen: what the app is built with. */
export interface AttributionSection {
  readonly name: string;
  readonly items: readonly { readonly name: string; readonly link: string }[];
}

export const ATTRIBUTIONS: readonly AttributionSection[] = [
  {
    name: 'Icons',
    items: [
      { name: 'Lucide', link: 'https://lucide.dev' },
      { name: 'iconsax', link: 'https://iconsax.io' },
      { name: 'Material Symbols Google', link: 'https://fonts.google.com/icons' },
      { name: 'coolicons', link: 'https://github.com/krystonschwarze/coolicons' },
    ],
  },
  {
    name: 'Fonts',
    items: [{ name: 'Manrope', link: 'https://fonts.google.com/specimen/Manrope' }],
  },
  {
    name: 'Tech Stack',
    items: [
      { name: 'Expo', link: 'https://expo.dev' },
      { name: 'React Native', link: 'https://reactnative.dev' },
      { name: 'TypeScript', link: 'https://www.typescriptlang.org' },
      { name: 'Expo Router', link: 'https://docs.expo.dev/router/introduction' },
      { name: 'TanStack Query', link: 'https://tanstack.com/query' },
      { name: 'Zustand', link: 'https://zustand.docs.pmnd.rs' },
      { name: 'SQLite (expo-sqlite)', link: 'https://docs.expo.dev/versions/latest/sdk/sqlite' },
      { name: 'React Native Reanimated', link: 'https://docs.swmansion.com/react-native-reanimated' },
      { name: 'js-joda', link: 'https://js-joda.github.io/js-joda' },
      { name: 'decimal.js', link: 'https://mikemcl.github.io/decimal.js' },
      { name: 'fflate', link: 'https://github.com/101arrowz/fflate' },
    ],
  },
];
