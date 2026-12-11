// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bindKeyboard, input, type Button } from './input';

describe('Space and Enter on a focused button', () => {
  let unbind: () => void, off: () => void, pressed: Button[], button: HTMLButtonElement;
  const key = (code: string) => button.ownerDocument.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
  beforeEach(() => {
    pressed = [];
    unbind = bindKeyboard(window);
    off = input.on((b) => pressed.push(b));
    button = document.body.appendChild(document.createElement('button'));
  });
  afterEach(() => {
    unbind();
    off();
    button.remove();
  });

  it('belongs to the button you got to with the keyboard', () => {
    button.focus();
    expect(key('Space')).toBe(true); // not prevented: the browser clicks the button
    expect(pressed).toEqual([]);
  });

  it('belongs to the map after you clicked the button, which lets go of the focus', () => {
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    button.focus();
    expect(key('Space')).toBe(false);
    expect(pressed).toEqual(['a']);
    expect(document.activeElement).not.toBe(button);
  });

  it('goes back to the button once you Tab to it', () => {
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    button.focus();
    key('Tab');
    expect(key('Enter')).toBe(true);
    expect(pressed).toEqual([]);
  });
});
