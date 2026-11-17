/** Some remote keyboards omit code or report a generic Shift code. */
export function updateShiftKeys(keys: Set<string>, event: Pick<KeyboardEvent, 'key' | 'code' | 'location' | 'shiftKey'>, down: boolean) {
  if (event.key === 'Shift' || event.code.startsWith('Shift')) {
    const code = event.code === 'ShiftLeft' || event.code === 'ShiftRight' ? event.code : event.location === 2 ? 'ShiftRight' : 'ShiftLeft';
    if (down) keys.add(code); else keys.delete(code);
  } else if (!event.shiftKey) {
    keys.delete('ShiftLeft'); keys.delete('ShiftRight');
  } else if (down && !keys.has('ShiftLeft') && !keys.has('ShiftRight')) {
    // Recover when focus changed while Shift was already held.
    keys.add('ShiftLeft');
  }
}
