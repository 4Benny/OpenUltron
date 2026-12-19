/**
 * The window answers only its owner's voice — including the short phrases that
 * used to skip the check and the local Whisper ears that never checked (#81).
 *
 * The server side of this (voice_id, MIN_SECONDS, the 0.30 cut-off) is covered
 * by tests/test_voice_id.py; here we cover what the window does with the answer.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkOwnerPcm, isOwnerBlob } from './voiceCheck';

type FetchArgs = [string, RequestInit];

/** fetch stub that answers `body`, remembering how it was called. */
function stubFetch(body: unknown) {
  const mock = vi.fn(async (..._args: FetchArgs) => ({ json: async () => body }));
  vi.stubGlobal('fetch', mock);
  return mock;
}

/** OfflineAudioContext stand-in: decodeAudioData hands back `samples` of audio. */
function stubDecode(samples: number) {
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      async decodeAudioData() {
        return { getChannelData: () => new Float32Array(samples).fill(0.1) };
      }
    },
  );
}

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('checkOwnerPcm', () => {
  it('posts the PCM and rejects a voice that is not the owner', async () => {
    const fetchMock = stubFetch({ owner: false, score: 0.1 });
    const pcm = new Int16Array(16000);

    expect(await checkOwnerPcm(pcm, 16000)).toBe(false);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/v1/ultron/voice/check?rate=16000');
    expect(init.method).toBe('POST');
    expect(init.body).toBe(pcm);
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/octet-stream');
  });

  it('accepts the owner, and a clip the server was too short to judge', async () => {
    stubFetch({ owner: true, score: 0.42 });
    expect(await checkOwnerPcm(new Int16Array(16000), 16000)).toBe(true);

    // voice_id.MIN_SECONDS: score is null and the server says owner.
    stubFetch({ owner: true, score: null });
    expect(await checkOwnerPcm(new Int16Array(3200), 16000)).toBe(true);
  });

  it('fails open when the check itself breaks', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('server unreachable');
      }),
    );
    expect(await checkOwnerPcm(new Int16Array(16000), 16000)).toBe(true);
  });
});

describe('isOwnerBlob', () => {
  it('decodes a recorded utterance to 16 kHz mono and checks it', async () => {
    const fetchMock = stubFetch({ owner: false, score: 0.05 });
    stubDecode(16000 * 2); // the recorder's clip, as the decoder sees it

    expect(await isOwnerBlob(new Blob([new Uint8Array(4000)]))).toBe(false);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/v1/ultron/voice/check?rate=16000');
    expect((init.body as Int16Array).length).toBe(16000 * 2); // samples, not seconds
  });

  it('lets a clip too short to judge through without asking the server', async () => {
    const fetchMock = stubFetch({ owner: true, score: null });
    stubDecode(16000 * 0.5); // half a second: voice_id.MIN_SECONDS would say the same

    expect(await isOwnerBlob(new Blob([new Uint8Array(4000)]))).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails open when the clip cannot be decoded', async () => {
    const fetchMock = stubFetch({ owner: false, score: 0.05 });
    vi.stubGlobal(
      'OfflineAudioContext',
      class {
        async decodeAudioData() {
          throw new Error('not audio');
        }
      },
    );

    expect(await isOwnerBlob(new Blob([new Uint8Array(4000)]))).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
