// Web Speech API fallback for cards/words with no human recording yet.
// speechSynthesis.getVoices() is standard but browser-inconsistent: the list
// is often empty until the async 'voiceschanged' event fires at least once,
// and some engines never fire it at all - so this polls briefly as well.
// Nothing here is specific to Chrome or any other browser/vendor; every
// property used (lang, localService, voiceschanged) is part of the Web
// Speech API spec.

import { getCharacter } from '../utils/database/characterDB.js';
import { extractToneAccent } from './pinyinDisplay.js';
import { speechTextFor } from './speechText.js';

const VOICE_RESOLVE_TIMEOUT_MS = 1000;
const VOICE_POLL_INTERVAL_MS = 100;
// Slower than the API default (1) so Mandarin tone contours have more room
// to actually be heard - the closest lever the Web Speech API gives us to
// "make tones clearer" (there's no per-syllable tone control; utterance.pitch
// shifts the whole voice uniformly and wouldn't help here).
const SPEECH_RATE = 0.5;
// 3rd tone (the dipping contour) is the one that reads least clearly at
// normal-ish speed - slow it down further than everything else.
const THIRD_TONE_RATE = 0.1;

// Soft, non-required tiebreaker only - many platforms surface a hint like
// this in the voice name, but plenty of legitimate zh voices won't match,
// and that's fine: the code falls back to the first available zh voice.
const FEMALE_NAME_HINT = /female|women|girl|(?:^|[^a-z])(?:ting-?ting|mei-?jia|yao-?yao|xiao-?xiao|jia-?jia)(?:[^a-z]|$)/i;

function pickZhVoice(voices) {
  const zhVoices = (voices || []).filter((voice) => voice.lang && voice.lang.toLowerCase().startsWith('zh'));
  if (!zhVoices.length) return null;

  const cnVoices = zhVoices.filter((voice) => voice.lang.toLowerCase() === 'zh-cn');
  const localePool = cnVoices.length ? cnVoices : zhVoices;

  const localVoices = localePool.filter((voice) => voice.localService);
  const pool = localVoices.length ? localVoices : localePool;

  const nameHinted = pool.find((voice) => FEMALE_NAME_HINT.test(voice.name || ''));
  return nameHinted || pool[0];
}

function resolveVoice() {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      resolve(null);
      return;
    }
    const synth = window.speechSynthesis;
    let settled = false;

    const finish = () => {
      if (settled) return;
      const voices = synth.getVoices();
      if (!voices || !voices.length) return;
      settled = true;
      cleanup();
      resolve(pickZhVoice(voices));
    };

    const cleanup = () => {
      synth.removeEventListener?.('voiceschanged', finish);
      window.clearInterval(pollId);
      window.clearTimeout(timeoutId);
    };

    synth.addEventListener?.('voiceschanged', finish);
    const pollId = window.setInterval(finish, VOICE_POLL_INTERVAL_MS);
    const timeoutId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      // Resolve with whatever's available now, even if still empty (-> no
      // zh voice on this browser/OS - callers must stay silent, not error).
      resolve(pickZhVoice(synth.getVoices()));
    }, VOICE_RESOLVE_TIMEOUT_MS);

    finish();
  });
}

/**
 * Says an utterance, working around two iPad bugs (Anna, 2026-12-13: no
 * sound any more when turning a card over):
 * - cancel() right before speak() can drop the new utterance too: cancel
 *   only when something is actually speaking or waiting;
 * - after an interruption the speech can stay paused, silent until
 *   resumed: resume() first;
 * and if it has not started 800 ms later, it is asked once more.
 */
function say(utterance) {
  const synth = window.speechSynthesis;
  let started = false;
  utterance.addEventListener?.('start', () => { started = true; });
  if (synth.speaking || synth.pending) synth.cancel();
  synth.resume?.();
  synth.speak(utterance);
  window.setTimeout(() => {
    if (started || synth.speaking) return;
    synth.cancel();
    synth.resume?.();
    synth.speak(utterance);
  }, 800);
}

// Resolved once per page load and reused - undefined means "not resolved
// yet", null means "resolved, no zh voice available".
let cachedVoicePromise;
// The voice once resolved (undefined until then), read without waiting.
let resolvedZhVoice;

function getZhVoice() {
  if (!cachedVoicePromise) {
    cachedVoicePromise = resolveVoice();
    cachedVoicePromise.then((voice) => { resolvedZhVoice = voice; });
  }
  return cachedVoicePromise;
}

// Start looking for the voice as soon as the app loads.
if (typeof window !== 'undefined' && window.speechSynthesis) getZhVoice();

// Looks up a character's own tone via the shared character dictionary
// (character-database.json, synchronous/localStorage-backed) - the same
// source lesson text and HSK/Colors glosses already use. Returns null when
// the character isn't in the dictionary or carries no parseable tone; those
// just speak at the normal rate rather than blocking on the lookup.
function getCharTone(char) {
  const entry = getCharacter(char);
  if (!entry?.pinyin) return null;
  const { tone } = extractToneAccent(entry.pinyin);
  return tone || null;
}

// Speaking mixed rates as separate queued utterances (one per syllable)
// leaves an audible, mechanical-sounding seam between them - the Web Speech
// API has no way to vary rate continuously within a single utterance. So
// instead of splitting, the whole word/sentence shares one rate: if it
// contains any 3rd-tone character, the entire thing is spoken at the slow
// rate (no seam, at the cost of also slowing down its other syllables).
function containsThirdTone(value) {
  return Array.from(value).some((char) => /[㐀-鿿]/.test(char) && getCharTone(char) === 3);
}

/**
 * Speak Chinese text (hanzi, not pinyin) via the Web Speech API, using
 * whatever zh voice this browser/OS actually offers. The whole utterance
 * slows down further when it contains a 3rd tone (the tone that reads least
 * clearly otherwise) - one utterance, one rate, no mid-word seam. Fails
 * silently (no sound, no thrown error) if the API isn't available - never
 * lets a TTS problem break the calling UI.
 *
 * It speaks at once, inside the tap: the iPad plays no speech started after
 * waiting (the Évaluation's 🔊 was silent, Anna 2026-12-13). The voice
 * list is read again at each tap (the iPad may give it late, after the
 * first look found it empty); without a Chinese voice in it, the device
 * picks its own voice for zh-CN.
 */
export function speakHanzi(text) {
  const value = typeof text === 'string' ? text.trim() : '';
  if (!value) return;
  if (typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
    return;
  }

  try {
    getZhVoice();
    const voice = resolvedZhVoice || pickZhVoice(window.speechSynthesis.getVoices());

    const utterance = new SpeechSynthesisUtterance(value);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || 'zh-CN';
    utterance.rate = containsThirdTone(value) ? THIRD_TONE_RATE : SPEECH_RATE;
    say(utterance);
  } catch {
    // Silent by design - see module comment.
  }
}

// The device's voices for other languages (the meaning of a card in French
// or English), resolved once per language like the Chinese one.
const otherVoices = new Map();

function getVoiceFor(lang) {
  if (!otherVoices.has(lang)) {
    otherVoices.set(lang, getZhVoice().then(() => {
      const voices = window.speechSynthesis?.getVoices() || [];
      const matching = voices.filter((voice) => voice.lang && voice.lang.toLowerCase().startsWith(lang));
      const local = matching.filter((voice) => voice.localService);
      return (local.length ? local : matching)[0] || null;
    }));
  }
  return otherVoices.get(lang);
}

/**
 * Speak French or English text ('fr' / 'en') with the device's voice for
 * that language, at a normal pace. Silent when there is none, like
 * speakHanzi. The text is first made readable (speechText.js: « ; »
 * lists, the English « I »).
 */
export async function speakText(text, lang = 'fr') {
  const value = typeof text === 'string' ? speechTextFor(text, lang) : '';
  if (!value) return;
  if (typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
    return;
  }
  try {
    const voice = await getVoiceFor(lang);
    const utterance = new SpeechSynthesisUtterance(value);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = lang === 'en' ? 'en-GB' : 'fr-FR';
    }
    utterance.rate = 0.9;
    say(utterance);
  } catch {
    // Silent by design - see module comment.
  }
}

/**
 * Called from a tap (pointerdown): lets the iPad play sound a moment later,
 * outside that tap, e.g. once a character is written (Anna, 2026-12-12).
 * iOS lets speech and an <audio> play from code only after each has been
 * started once inside a gesture: this starts them silently, once.
 */
let speechPrimed = false;
export function primeSound(audio = null) {
  try {
    if (!speechPrimed && typeof window !== 'undefined' && window.speechSynthesis && window.SpeechSynthesisUtterance) {
      const silent = new window.SpeechSynthesisUtterance(' ');
      silent.volume = 0;
      window.speechSynthesis.speak(silent);
      speechPrimed = true;
    }
    if (audio && !audio.dataset.primed) {
      audio.dataset.primed = '1';
      audio.muted = true;
      const done = () => { audio.pause(); audio.currentTime = 0; audio.muted = false; };
      const played = audio.play();
      if (played?.then) played.then(done).catch(() => { audio.muted = false; });
      else done();
    }
  } catch {
    // sound is a bonus
  }
}
