/** `react-native-svg` for unit tests (aliased in vitest.config.mts): every shape is a host element. */
import { host } from './host';

const Svg = host('Svg');
export { Svg };
export const Circle = host('Circle');
export const Ellipse = host('Ellipse');
export const G = host('G');
export const Line = host('Line');
export const Path = host('Path');
export const Polygon = host('Polygon');
export const Polyline = host('Polyline');
export const Rect = host('Rect');
export const Text = host('SvgText');
export default Svg;
