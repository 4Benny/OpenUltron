import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn(async () => undefined) }));
vi.mock('@tauri-apps/api/core', () => ({ Channel: class {}, invoke }));
import { gemmaGet, type GemmaState } from '../lib/brain';
import type { PhoneLink } from '../lib/phone';
import { GemmaStep } from './PhoneSetup';

const html = (state: GemmaState['state'], mobile = false) =>
  renderToStaticMarkup(<GemmaStep link={{} as PhoneLink} gemma={{ state, done: 0, lowMemory: false, mobile }} onSave={vi.fn()} />);

it('offers mobile data where the download can’t start on Wi‑Fi, and asks first (#388)', () => {
  for (const state of ['none', 'failed', 'waiting'] as const) {
    expect(html(state)).toContain('Use mobile data</button>');
    expect(html(state)).not.toContain('Yes, download');
  }
  for (const state of ['loading', 'checking', 'ready'] as const) expect(html(state)).not.toContain('Use mobile data');
});

it('doesn’t ask for Wi‑Fi once you chose mobile data', () => {
  expect(html('waiting', true)).toContain('Waiting for a connection');
  expect(html('waiting', true)).not.toContain('Use mobile data');
});

it('uses mobile data only when told to', async () => {
  await gemmaGet();
  expect(invoke).toHaveBeenLastCalledWith('plugin:ultronbrain|gemmaget', { mobile: false });
  await gemmaGet(true);
  expect(invoke).toHaveBeenLastCalledWith('plugin:ultronbrain|gemmaget', { mobile: true });
});
