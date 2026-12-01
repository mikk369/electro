/** Simple message box (React Native's Alert does nothing on the web). */
export function showMessage(title: string, message: string): void {
  window.alert(`${title}\n\n${message}`);
}
