/** `react-native-svg` for unit tests (aliased in vitest.config.mts): every shape is a host element. */
import { host } from './host';

const Svg = host('Svg');
export { Svg };
export const Circle = host('Circle');
export const G = host('G');
export const Line = host('Line');
export const Path = host('Path');
export const Rect = host('Rect');
export const Text = host('SvgText');
export const SvgXml = host('SvgXml');
export default Svg;
