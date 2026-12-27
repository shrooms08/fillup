// Only one voice plays at a time: read-backs, questions and Play buttons share one player.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createVoicePlayer, type Sound } from "../lib/voice-player";

type FakeSound = Sound & { src: string; playing: boolean; finish: () => void };

// A fake browser sound: play() starts it, pause() stops it, finish() ends it like the browser does.
function fakeSounds() {
  const made: FakeSound[] = [];
  const makeSound = (src: string): Sound => {
    let handler: (() => void) | null = null;
    const sound: FakeSound = {
      src,
      playing: false,
      async play() {
        sound.playing = true;
      },
      pause() {
        sound.playing = false;
      },
      onEnded(h) {
        handler = h;
      },
      finish() {
        if (sound.playing && handler) {
          sound.playing = false;
          handler();
        }
      },
    };
    made.push(sound);
    return sound;
  };
  return { made, makeSound };
}

test("a read-back still playing stops when the next question starts", async () => {
  const { made, makeSound } = fakeSounds();
  const player = createVoicePlayer(makeSound);
  let readbackEnded = 0;
  let questionEnded = 0;

  const readbackTicket = player.begin();
  assert.equal(await player.play(readbackTicket, "readback", () => readbackEnded++), true);
  assert.equal(made[0].playing, true);

  // The next question starts while the read-back is still going.
  const questionTicket = player.begin();
  assert.equal(made[0].playing, false, "the read-back is stopped");

  assert.equal(await player.play(questionTicket, "question", () => questionEnded++), true);
  made[0].finish(); // the stopped read-back must not report an end
  assert.equal(readbackEnded, 0);
  assert.equal(made.length, 2);
  assert.equal(made[1].playing, true);

  made[1].finish();
  assert.equal(questionEnded, 1);
});

test("a slow sound that arrives after the user moved on never starts", async () => {
  const { made, makeSound } = fakeSounds();
  const player = createVoicePlayer(makeSound);

  // The question's sound is still loading...
  const slowTicket = player.begin();
  // ...when the user taps Skip, which starts the next prompt.
  const nextTicket = player.begin();

  // The slow sound finally arrives: it must not play over the next one.
  assert.equal(await player.play(slowTicket, "slow-question", () => {}), false);
  assert.equal(made.length, 0, "no sound was even made for the stale request");
  assert.equal(player.isLive(slowTicket), false);

  // The next prompt still plays.
  assert.equal(await player.play(nextTicket, "next-question", () => {}), true);
  assert.equal(made.length, 1);
  assert.equal(made[0].src, "next-question");
  assert.equal(made[0].playing, true);
});

test("a sound that finishes loading after Yes or Change it stays silent", async () => {
  const { made, makeSound } = fakeSounds();
  const player = createVoicePlayer(makeSound);

  const readbackTicket = player.begin();
  // The user taps Yes (stop) while the read-back is still loading.
  player.stop();
  assert.equal(await player.play(readbackTicket, "readback", () => {}), false);
  assert.equal(made.length, 0);
});

test("tapping the mic during a question stops the question and a late load stays silent", async () => {
  const { made, makeSound } = fakeSounds();
  const player = createVoicePlayer(makeSound);

  const questionTicket = player.begin();
  assert.equal(await player.play(questionTicket, "question", () => {}), true);
  assert.equal(made[0].playing, true);

  // The mic is tapped: the app stops every voice before recording starts.
  player.stop();
  assert.equal(made[0].playing, false, "the question is silent when recording starts");
  assert.equal(player.isLive(questionTicket), false);

  // A repeat of the same question that arrives late does not play over the recording.
  assert.equal(await player.play(questionTicket, "question-again", () => {}), false);
  assert.equal(made.length, 1);
  assert.equal(made.some((s) => s.playing), false, "nothing plays while the app records");
});

test("a held sound can be played again after a blocked play", async () => {
  let blocked = true;
  const made: Array<{ playing: boolean }> = [];
  const player = createVoicePlayer((src) => {
    void src;
    const sound = {
      playing: false,
      async play() {
        if (blocked) {
          blocked = false;
          throw new Error("NotAllowedError");
        }
        sound.playing = true;
      },
      pause() {
        sound.playing = false;
      },
      onEnded() {},
    };
    made.push(sound);
    return sound;
  });

  const ticket = player.begin();
  await assert.rejects(player.play(ticket, "question", () => {}));
  assert.equal(await player.resume(), true);
  assert.equal(made[0].playing, true);
});
