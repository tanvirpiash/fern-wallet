import { beforeEach, describe, it } from 'vitest';
import { DeviceTimeProvider } from './DeviceTimeProvider';

describe('DeviceTimeProviderTest', () => {
  let timeProvider: DeviceTimeProvider;

  beforeEach(() => {
    timeProvider = new DeviceTimeProvider();
  });

  it('validate no crashes', () => {
    // When
    timeProvider.getZoneId();
    timeProvider.utcNow();
    timeProvider.localNow();

    // Then
    // there are no crashes
  });
});
