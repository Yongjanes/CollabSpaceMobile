import { Keyboard } from 'react-native';

export const navigateAfterKeyboardDismiss = (callback, delayMs = 120) => {
  Keyboard.dismiss();
  setTimeout(callback, delayMs);
};
