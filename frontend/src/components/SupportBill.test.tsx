import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { PilotAbout, PilotButton } from './PhoneHud';
import { SupportBill, WAYS } from './SupportBill';

afterEach(() => vi.restoreAllMocks());

const smallest = (timeZone: string) => {
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone } as Intl.ResolvedDateTimeFormatOptions);
  const html = renderToStaticMarkup(<SupportBill bill={{ rows: [], total: 0 }} onClose={() => undefined}>{null}</SupportBill>);
  return /<small>([^<]*)<\/small>/.exec(html)?.[1];
};

it('calls the smallest tip a coffee abroad and a chai in India', () => {
  expect(smallest('America/New_York')).toBe('a coffee');
  expect(smallest('Asia/Kolkata')).toBe('a chai');
});

it('never shows a chai next to crypto, and shows both in India', () => {
  expect(WAYS.usdt.cups.join(' ')).not.toMatch(/chai|चाय/);
  expect(WAYS.upi.cups).toEqual(expect.arrayContaining(['a chai', 'a coffee', 'चाय']));
});

it('opens at every tap on Pilot, with the tips and the button to start', () => {
  const banner = (state: 'off' | 'ready') =>
    renderToStaticMarkup(
      <SupportBill bill={{ rows: [], total: 0 }} title="Pilot is a premium feature. You get it free." onClose={() => undefined} foot={<PilotButton state={state} onStart={() => undefined} />}>
        <PilotAbout state={state} onRun={() => undefined} />
      </SupportBill>,
    );
  expect(banner('ready')).toMatch(/premium feature.*jv-tips.*support\/.*\.png.*Start Pilot/s);
  expect(banner('off')).toContain('Open Android settings');
});
