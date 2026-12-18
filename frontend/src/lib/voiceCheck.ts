/**
 * "Is the owner talking?" for one utterance of the Ultron window.
 *
 * Two ways in, one server call: the browser ears keep raw mic audio in a ring
 * buffer, the local Whisper ears keep the recorded clip. Both POST raw 16-bit
 * mono PCM to /v1/ultron/voice/check, which answers { owner, score }.
 *
 * Everything here fails open: a broken check must never make Ultron deaf. Clips
 * the server can't judge (voice_id.MIN_SECONDS) also come back owner: true.
 */
import { authHeaders } from './api';
import { hub } from './phone';

/** Server voice check of raw 16-bit mono PCM at `rate` Hz. */
export async function checkOwnerPcm(pcm: Int16Array<ArrayBuffer>, rate: number): Promise<boolean> {
  try {
    const r = await fetch(`${hub()}/v1/ultron/voice/check?rate=${rate}`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/octet-stream' }),
      body: pcm,
    });
    const d = await r.json();
    console.info('[ultron] voice check', d.score);
    return d.owner !== false;
  } catch (e) {
    console.warn('[ultron] voice check failed:', e);
    return true;
  }
}

/** The same check for a recorded utterance (the local Whisper ears): decode the
 * clip to 16 kHz mono PCM first, since the browser recorded webm/opus. */
export async function isOwnerBlob(blob: Blob): Promise<boolean> {
  try {
    const audio = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await blob.arrayBuffer());
    const data = audio.getChannelData(0).subarray(0, 16000 * 25); // server takes at most 30 s
    if (data.length < 16000 * 0.8) return true; // too short to judge
    const pcm = new Int16Array(data.length);
    for (let i = 0; i < data.length; i++) pcm[i] = Math.max(-1, Math.min(1, data[i])) * 32767;
    return await checkOwnerPcm(pcm, 16000);
  } catch (e) {
    console.warn('[ultron] voice check: could not decode the recording:', e);
    return true;
  }
}
