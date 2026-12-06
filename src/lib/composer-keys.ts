/** Whether Enter should send the composer message (IME-safe). */
export function shouldSubmitOnEnter(event: {
  key: string;
  shiftKey: boolean;
  keyCode?: number;
  nativeEvent?: { isComposing?: boolean };
}): boolean {
  const isComposing =
    event.nativeEvent?.isComposing === true || event.keyCode === 229;
  return event.key === "Enter" && !event.shiftKey && !isComposing;
}
