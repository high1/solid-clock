import { flush } from 'solid-js';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { render } from '#src/testing/render';
import { TimezonePicker } from '#src/TimezonePicker';

const zones = [
  'Africa/Abidjan',
  'America/New_York',
  'Asia/Tokyo',
  'Europe/Berlin',
  'UTC',
];

let onchange: ReturnType<typeof vi.fn<(zone: string) => void>>;

beforeEach(() => {
  onchange = vi.fn<(zone: string) => void>();
});

const hasListbox = () => document.querySelector('[role="listbox"]') !== null;
const hasText = (text: string) => document.body.textContent.includes(text);

const pressKey = (element: Element, key: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key, ...init }));
  flush();
};

const typeQuery = (input: Element, value: string) => {
  if (input instanceof HTMLInputElement) input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  flush();
};

const renderPicker = (
  id: string,
  options: { value?: string; zones?: readonly string[] } = {},
) =>
  render(() => (
    <TimezonePicker
      id={id}
      onchange={onchange}
      value={options.value ?? 'UTC'}
      zones={options.zones ?? zones}
    />
  ));

describe('<TimezonePicker />', () => {
  test('opens the popup on trigger click and focuses the search input', async () => {
    const screen = renderPicker('tz');

    await screen.getByRole('button').click();

    const input = screen.getByRole('combobox');
    expect(input.element()).toHaveFocus();
    expect(hasListbox()).toBe(true);
  });

  test('closes on Escape and restores focus to the trigger', async () => {
    const screen = renderPicker('tz');

    const trigger = screen.getByRole('button').element();
    await screen.getByRole('button').click();

    const input = screen.getByRole('combobox').element();
    pressKey(input, 'Escape');

    expect(hasListbox()).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  test('closes on outside pointerdown without stealing focus', async () => {
    const screen = renderPicker('tz');

    await screen.getByRole('button').click();

    const outside = document.createElement('button');
    outside.textContent = 'outside';
    document.body.appendChild(outside);
    outside.focus();

    outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    flush();

    expect(hasListbox()).toBe(false);
    expect(document.activeElement).toBe(outside);

    outside.remove();
  });

  test('closes on Tab', async () => {
    const screen = renderPicker('tz');

    await screen.getByRole('button').click();

    const input = screen.getByRole('combobox').element();
    pressKey(input, 'Tab');

    expect(hasListbox()).toBe(false);
  });

  test('ArrowDown and ArrowUp move the highlight and clamp within bounds', async () => {
    const screen = renderPicker('tz');

    await screen.getByRole('button').click();

    const input = screen.getByRole('combobox').element();

    pressKey(input, 'ArrowDown');
    expect(input.getAttribute('aria-activedescendant')).toBe(
      'tz-listbox-option-4',
    );

    for (let i = 0; i < 4; i++)
      pressKey(input, 'ArrowUp');

    expect(input.getAttribute('aria-activedescendant')).toBe(
      'tz-listbox-option-0',
    );

    pressKey(input, 'ArrowUp');
    expect(input.getAttribute('aria-activedescendant')).toBe(
      'tz-listbox-option-0',
    );
  });

  test('Home and End move the active index to the first and last options', async () => {
    const screen = renderPicker('tz-home-end');

    await screen.getByRole('button').click();

    const input = screen.getByRole('combobox').element();

    pressKey(input, 'Home');
    expect(input.getAttribute('aria-activedescendant')).toBe(
      'tz-home-end-listbox-option-0',
    );

    pressKey(input, 'End');
    expect(input.getAttribute('aria-activedescendant')).toBe(
      'tz-home-end-listbox-option-4',
    );
  });

  test('Enter selects the highlighted option and restores focus', async () => {
    const screen = renderPicker('tz');

    const trigger = screen.getByRole('button').element();
    await screen.getByRole('button').click();

    const input = screen.getByRole('combobox').element();
    pressKey(input, 'Enter');

    expect(onchange).toHaveBeenCalledWith('UTC');
    expect(hasListbox()).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  test('Enter during IME composition does not commit', async () => {
    const screen = renderPicker('tz-ime');

    await screen.getByRole('button').click();

    const input = screen.getByRole('combobox').element();
    pressKey(input, 'Enter', { isComposing: true });

    expect(onchange).not.toHaveBeenCalled();
    expect(hasListbox()).toBe(true);
  });

  test('clicking an option selects it', async () => {
    const screen = renderPicker('tz');

    await screen.getByRole('button').click();

    await screen.getByText('Tokyo').click();

    expect(onchange).toHaveBeenCalledWith('Asia/Tokyo');
  });

  test('search filters the available zones', async () => {
    const screen = renderPicker('tz');

    await screen.getByRole('button').click();

    const input = screen.getByRole('combobox').element();
    typeQuery(input, 'tok');

    expect(hasText('Tokyo')).toBe(true);
    expect(hasText('Berlin')).toBe(false);
  });

  test('shows the empty state when nothing matches', async () => {
    const screen = renderPicker('tz');

    await screen.getByRole('button').click();

    const input = screen.getByRole('combobox').element();
    typeQuery(input, 'zzzzz');

    expect(hasText('No matching timezones')).toBe(true);
  });

  test('opens above when there is not enough room below', async () => {
    const screen = renderPicker('tz');

    const trigger = screen.getByRole('button').element();
    const vh = window.innerHeight;
    const rectSpy = vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
      bottom: vh - 5,
      height: 10,
      left: 0,
      right: 100,
      toJSON: () => ({}),
      top: vh - 15,
      width: 100,
      x: 0,
      y: vh - 15,
    });

    await screen.getByRole('button').click();

    const popup = document.querySelector('[role="listbox"]')?.parentElement;
    expect(popup?.className).toContain('inset-be-full');

    rectSpy.mockRestore();
  });

  test('opens with no options when zones is empty', async () => {
    const screen = renderPicker('tz', { zones: [] });

    await screen.getByRole('button').click();

    expect(hasText('No matching timezones')).toBe(true);
  });
});

describe('<TimezonePicker /> additional branches', () => {
  test('opens on ArrowDown when the trigger is focused', () => {
    const screen = renderPicker('tz2');

    const trigger = screen.getByRole('button').element();
    trigger.focus();
    pressKey(trigger, 'ArrowDown');

    expect(hasListbox()).toBe(true);
  });

  test('opens on ArrowUp when the trigger is focused', () => {
    const screen = renderPicker('tz3');

    const trigger = screen.getByRole('button').element();
    trigger.focus();
    pressKey(trigger, 'ArrowUp');

    expect(hasListbox()).toBe(true);
  });

  test('toggles closed when the trigger is clicked while open', async () => {
    const screen = renderPicker('tz4');

    await screen.getByRole('button').click();
    expect(hasListbox()).toBe(true);

    await screen.getByRole('button').click();
    expect(hasListbox()).toBe(false);
  });

  test('move does nothing when there are no options', async () => {
    const screen = renderPicker('tz5');

    await screen.getByRole('button').click();

    const input = screen.getByRole('combobox').element();
    typeQuery(input, 'zzzzz');

    const before = input.getAttribute('aria-activedescendant');
    pressKey(input, 'ArrowDown');

    expect(input.getAttribute('aria-activedescendant')).toBe(before);
  });

  test('Enter does nothing when there are no options', async () => {
    const screen = renderPicker('tz6');

    await screen.getByRole('button').click();

    const input = screen.getByRole('combobox').element();
    typeQuery(input, 'zzzzz');

    pressKey(input, 'Enter');

    expect(onchange).not.toHaveBeenCalled();
  });

  test('closes the popup on window resize', async () => {
    const screen = renderPicker('tz7');

    await screen.getByRole('button').click();
    expect(hasListbox()).toBe(true);

    // Resizing without changing width keeps the popup open.
    window.dispatchEvent(new Event('resize'));
    flush();
    expect(hasListbox()).toBe(true);

    // A resize that changes the viewport width closes the popup.
    const width = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: width + 100,
      writable: true,
    });
    window.dispatchEvent(new Event('resize'));
    flush();
    expect(hasListbox()).toBe(false);

    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: width,
      writable: true,
    });
  });

  test('ignores non-arrow keys on the closed trigger', () => {
    const screen = renderPicker('tz10');

    const trigger = screen.getByRole('button').element();
    trigger.focus();
    pressKey(trigger, 'Tab');

    expect(hasListbox()).toBe(false);
  });

  test('ignores pointerdown outside while closed', () => {
    renderPicker('tz8');

    const outside = document.createElement('button');
    outside.textContent = 'outside';
    document.body.appendChild(outside);

    outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    flush();

    expect(hasListbox()).toBe(false);

    outside.remove();
  });
});

describe('<TimezonePicker /> document pointerdown', () => {
  test('closes via document pointerdown when focus stays in the input', async () => {
    const screen = renderPicker('tz9');

    await screen.getByRole('button').click();
    expect(hasListbox()).toBe(true);

    const outside = document.createElement('div');
    document.body.appendChild(outside);

    outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    flush();

    expect(hasListbox()).toBe(false);

    outside.remove();
  });
});

describe('<TimezonePicker /> closed-state trigger', () => {
  test('keeps the popup open and query intact when ArrowDown is dispatched on the trigger while open', async () => {
    const screen = renderPicker('tz-open');

    await screen.getByRole('button').click();

    const input = screen.getByRole('combobox').element();
    typeQuery(input, 'tok');

    const trigger = screen.getByRole('button').element();
    const activeBefore = input.getAttribute('aria-activedescendant');

    trigger.focus();
    pressKey(trigger, 'ArrowDown');

    expect(hasListbox()).toBe(true);
    expect(input instanceof HTMLInputElement ? input.value : '').toBe('tok');
    expect(input.getAttribute('aria-activedescendant')).toBe(activeBefore);
    expect(onchange).not.toHaveBeenCalled();
  });
});

describe('<TimezonePicker /> scroll reset', () => {
  test('resets list scroll when the search query changes', async () => {
    const scrollZones = Array.from(
      { length: 40 },
      (_, index) => `Europe/City${index}`,
    );
    const screen = renderPicker('tz-scroll', { zones: scrollZones });

    await screen.getByRole('button').click();

    const listbox = screen.getByRole('listbox').element();
    listbox.style.maxHeight = '100px';
    listbox.style.overflowY = 'auto';

    // Ensure the list is actually scrollable.
    expect(listbox.scrollHeight).toBeGreaterThan(listbox.clientHeight);

    listbox.scrollTop = 200;
    expect(listbox.scrollTop).toBeGreaterThan(0);

    const input = screen.getByRole('combobox').element();
    typeQuery(input, 'europe');

    expect(listbox.scrollTop).toBe(0);
  });

  test('does not scroll the page when opening or navigating the list', () => {
    const scrollZones = Array.from(
      { length: 40 },
      (_, index) => `Europe/City${index}`,
    );
    const screen = renderPicker('tz-page-scroll', {
      value: scrollZones[0] ?? '',
      zones: scrollZones,
    });

    const spacer = document.createElement('div');
    spacer.style.height = '2000px';
    document.body.appendChild(spacer);

    // The test page lacks app CSS, so make options tall enough to scroll.
    const style = document.createElement('style');
    style.textContent
      = '[role="option"] { display: block; height: 30px; width: 100%; }';
    document.head.appendChild(style);

    const html = document.documentElement;
    const originalOverflowAnchor = html.style.overflowAnchor;

    try {
      html.style.overflowAnchor = 'none';

      window.scrollTo(0, 300);
      const initialScrollY = window.scrollY;
      expect(initialScrollY).toBe(300);

      // Use click() directly so the test doesn't scroll the trigger into view.
      const button = screen.getByRole('button').element();
      if (button instanceof HTMLButtonElement) button.click();
      flush();

      const listbox = screen.getByRole('listbox').element();
      const input = screen.getByRole('combobox').element();

      listbox.style.maxHeight = '100px';
      listbox.style.overflowY = 'auto';

      expect(listbox.scrollHeight).toBeGreaterThan(listbox.clientHeight);
      expect(window.scrollY).toBe(initialScrollY);

      for (let i = 0; i < 20; i++)
        pressKey(input, 'ArrowDown');

      expect(listbox.scrollTop).toBeGreaterThan(0);
      expect(window.scrollY).toBe(initialScrollY);
    }
    finally {
      html.style.overflowAnchor = originalOverflowAnchor;
      style.remove();
      spacer.remove();
      window.scrollTo(0, 0);
    }
  });
});
