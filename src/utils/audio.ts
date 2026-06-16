import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';

// ─── WAV generation ───────────────────────────────────────────────────────────
// Generates an 8-bit, 8kHz mono WAV beep encoded as base64.
// Runs once at module load so playback has no generation latency.

function generateWavBase64(frequencyHz: number, durationSec: number, volume = 0.7): string {
  const sampleRate = 8000;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const str = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  str(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);  // PCM
  view.setUint16(22, 1, true);  // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true); // byteRate
  view.setUint16(32, 1, true);  // blockAlign
  view.setUint16(34, 8, true);  // 8-bit
  str(36, 'data');
  view.setUint32(40, dataSize, true);

  const fade = Math.min(Math.floor(sampleRate * 0.015), Math.floor(numSamples / 4));
  for (let i = 0; i < numSamples; i++) {
    let env = 1;
    if (i < fade) env = i / fade;
    else if (i > numSamples - fade) env = (numSamples - i) / fade;
    const sample = Math.sin((2 * Math.PI * frequencyHz * i) / sampleRate) * env * volume;
    view.setUint8(44 + i, Math.round(sample * 127 + 128));
  }

  const bytes = new Uint8Array(buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

// Pre-generate beeps at startup — no runtime cost when playing
const WAV = {
  transition: generateWavBase64(880, 0.25), // A5 — interval switch
  countdown: generateWavBase64(660, 0.15),  // E5 — 3-2-1 tick
  complete: generateWavBase64(1047, 0.5),   // C6 — workout done
};

let audioModeSet = false;

async function ensureAudioMode() {
  if (audioModeSet) return;
  await Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    playsInSilentModeIOS: true,
    shouldDuckAndroid: true,
    playThroughEarpieceAndroid: false,
  });
  audioModeSet = true;
}

async function playWav(base64: string): Promise<void> {
  await ensureAudioMode();
  const { sound } = await Audio.Sound.createAsync(
    { uri: `data:audio/wav;base64,${base64}` },
    { shouldPlay: true, volume: 1.0 },
  );
  sound.setOnPlaybackStatusUpdate(status => {
    if (status.isLoaded && status.didJustFinish) {
      sound.unloadAsync();
    }
  });
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function playTransitionBeep(soundEnabled: boolean): Promise<void> {
  if (soundEnabled) {
    try {
      await playWav(WAV.transition);
    } catch {
      /* ignore */
    }
  }
  await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

export async function playCountdownBeep(soundEnabled: boolean): Promise<void> {
  if (soundEnabled) {
    try {
      await playWav(WAV.countdown);
    } catch {
      /* ignore */
    }
  }
  await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

export async function playCompleteBeep(soundEnabled: boolean): Promise<void> {
  if (soundEnabled) {
    try {
      await playWav(WAV.complete);
    } catch {
      /* ignore */
    }
  }
  await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}
