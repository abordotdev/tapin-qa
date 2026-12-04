import { expect } from '@playwright/test';

// Playwright's Windows WebKit build has no date control: the input reports type "text"
// and ignores typed characters. Set the value the way a native date picker would.
export async function fillDate(input, value) {
  if ((await input.evaluate((node) => node.type)) === 'date') return input.fill(value);
  await input.evaluate((node, next) => {
    node.value = next;
    node.dispatchEvent(new Event('input', { bubbles: true }));
    node.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
  await expect(input).toHaveValue(value);
}
