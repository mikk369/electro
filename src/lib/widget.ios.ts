import { ExtensionStorage } from '@bacons/apple-targets';

/**
 * Ask iOS to refresh the Electro widgets. The widgets fetch prices themselves,
 * so this just makes them update right away. No-op in Expo Go.
 */
export function reloadWidgets(): void {
  try {
    ExtensionStorage.reloadWidget();
  } catch {
    // native module not available (Expo Go)
  }
}
