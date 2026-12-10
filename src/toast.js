// A message with no button hides after 3 seconds. A toast with Undo or another action waits for
// the user: Undo, Dismiss or the next change to the doc hides it (PLC-8).
export const MESSAGE_MS = 3000;

export const toastTimeout = ({ undo = null, action = null } = {}) => (undo || action ? null : MESSAGE_MS);
