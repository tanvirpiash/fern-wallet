/** `@react-native-community/datetimepicker` for unit tests (aliased in vitest.config.mts): the dialog never opens. */
import { nothing } from './host';

export const DateTimePickerAndroid = {
  open: (_props: unknown) => {},
  dismiss: (_mode: unknown) => Promise.resolve(true),
};
export default nothing('DateTimePicker');
