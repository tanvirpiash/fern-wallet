import type { StringResId } from '@ivy/android/content/Context';
import { binding, type Injectable } from '@ivy/di/Hilt';
import { BaseHiltBindings } from '../di/BaseHiltBindings';

export interface ResourceProvider {
  /** `getString(@StringRes resId: Int)` and `getString(@StringRes resId: Int, vararg args: Any)` */
  getString(resId: StringResId, ...args: unknown[]): string;
}

export const ResourceProvider: Injectable<ResourceProvider> = binding<ResourceProvider>(
  'com.ivy.base.resource.ResourceProvider',
  () => BaseHiltBindings.resourceProvider,
);
