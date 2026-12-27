// The one shared voice for the whole app: only one sound plays at a time.
// Every new request takes a ticket. Starting a new request or stopping cancels the older
// tickets, so a sound that finishes loading late never starts over the next one.

// The small part of an audio element the player uses (kept small so tests can fake it).
export type Sound = {
  play(): Promise<void>;
  pause(): void;
  onEnded(handler: (() => void) | null): void;
};

export type SoundMaker = (src: string) => Sound;

export function createVoicePlayer(makeSound: SoundMaker) {
  let latest = 0;
  let current: Sound | null = null;

  // Stops the sound that is playing (or held after a blocked play) and its end handler.
  function silence(): void {
    const sound = current;
    current = null;
    if (sound) {
      sound.onEnded(null);
      sound.pause();
    }
  }

  // Stops what plays now and cancels any sound still loading. Returns the ticket for the new request.
  function begin(): number {
    latest += 1;
    silence();
    return latest;
  }

  // Stops everything: the mic, a confirmed answer, leaving the screen.
  function stop(): void {
    begin();
  }

  function isLive(ticket: number): boolean {
    return ticket === latest;
  }

  // Plays a loaded sound for this ticket. Resolves false when the ticket is no longer live
  // (nothing plays). Throws when the browser refuses to play, so the caller can offer a tap.
  async function play(ticket: number, src: string, onEnded: () => void): Promise<boolean> {
    if (!isLive(ticket)) return false;
    silence();
    const sound = makeSound(src);
    current = sound;
    sound.onEnded(() => {
      if (current === sound) {
        current = null;
        onEnded();
      }
    });
    try {
      await sound.play();
    } catch (err) {
      if (isLive(ticket)) throw err;
      return false;
    }
    return isLive(ticket);
  }

  // Plays again the sound the browser held back (after a tap). Resolves false when there is none.
  async function resume(): Promise<boolean> {
    const sound = current;
    if (!sound) return false;
    await sound.play();
    return true;
  }

  return { begin, stop, isLive, play, resume };
}

export type VoicePlayer = ReturnType<typeof createVoicePlayer>;

// The browser sound: an HTML audio element made only when a sound is actually played.
function browserSound(src: string): Sound {
  const audio = new Audio(src);
  return {
    play: () => audio.play(),
    pause: () => audio.pause(),
    onEnded: (handler) => {
      audio.onended = handler;
    },
  };
}

// The single shared player used by the Fill screen and the Check step.
export const voice: VoicePlayer = createVoicePlayer(browserSound);
