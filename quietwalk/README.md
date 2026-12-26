# Quiet Walk

A walk for headphones. There is nothing to see, nothing to win and nothing to lose.

You start on a shore, with the waves to your left. If you only ever walk straight on, you come over an old bridge, through a wood and across a village square into a barn, just as it begins to rain. That takes two minutes. There is also a meadow, a cave and a cat, and most of it is worth standing still for. The day goes by while you listen, from morning to night, and a bell rings when a new part of it begins.

*Quiet Walk* runs in [Voxmate](https://voxmate.com).

## How to walk

The controls are those of [Overheard](../overheard/README.md#how-to-play), and can be changed in the settings at any time.

- Swipe up to walk, down to stop, left or right to turn. Or use the touch map, or turn with your phone.
- Swipe up with two fingers to hear where you are.
- Swipe down with two fingers to open the menu. **Walk to a place** lists every place with its distance and direction, and takes you there.
- Double-tap to touch what is beside you, such as the fountain or the wind chime.

It remembers where you were and which part of the day it was.

## For developers

| File | What is in it |
| --- | --- |
| `place.ts` | The map, the named places and the parts of the day |
| `scenery.ts` | Everything that sounds: where it is, how loud, when, and in which weather |
| `Soundscape.ts`, `Bed.ts` | Play it: loops that swell and fade, animals that call now and then, and those that travel |
| `Weather.ts` | When it rains |
| `Awake.ts` | Keeps a locked phone awake for half an hour after the last gesture |
| `Clips.ts`, `loadingOrder.ts` | Load the sounds while the walk is under way, the nearest first |
| `QuietWalkActivity.ts` | The words, the menu and what is remembered |
| `tests/` | Whole walks, on the Voxmate engine |

Every sound is computed by [`scripts/quietwalk.ts`](../scripts/quietwalk.ts). None is a recording.

```sh
(cd .. && npm ci)
npm ci
npm test
npm run typecheck
node ../scripts/make-sounds.ts quietwalk       # all sounds of this folder
node ../scripts/make-sounds.ts quietwalk/assets/loops/waves
```

### Which sounds to trust

Nobody has listened to them yet. This is judged from their spectrograms and from measurements, so your ears count for more.

- **Most natural by that measure:** water (`brook`, `drip`, `rain`, `roof`), which is thousands of single bubbles and drops; `waves`, above all when several spots play it 1.3 seconds apart, so that a wave runs along the beach; `leaves` and `wind`; struck things (`bell`, `chime`, `steps_planks`), because metal and wood ring in a few known tones; and the simple singers (`cuckoo`, `owl`, `pigeon`, `blackbird`).
- **Least sure:** `gull` and `sparrows`, whose voices are too clean; `lark`, which repeats itself like a machine; `bee`; `purr`; `creak`; `boat`; and `steps_straw`, which is close to `steps_grass`.
- **They are mono**, and wide only through their places: wind and rain need three spots around the listener. `volume`, `near` and `far` in `scenery.ts` set how loud each one is. Through headphones the whole walk came out about 4 dB louder than with the simple renderer.

### A walk as a stereo file

This works in the Voxmate repository, on the test server and not on a Mac. Write a smoke scenario that walks, such as `quietwalk_two_minutes` in `cli/src/smoke/kotlin/smoke_voxlet_quietwalk.kt`, with `freeze()` first and `pump()` for the time that passes. Build the voxlet with `build-smoke-voxlets`, and then:

```sh
rx scripts/queue native/world/record.sh quietwalk_two_minutes native/world/dist/linux/walk.wav
```

It plays the real voxlet on the real engine and writes 48 kHz stereo through Steam Audio, as on a phone with headphones, with the echo of rooms. Without Steam Audio it stops instead of writing something else. Only the first world of the run is recorded, and speech is missing. A file under `native/world/dist/linux/` comes back to the Mac by itself.

## License

MIT
