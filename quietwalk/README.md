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

In the Voxmate repository, `native/world/record.sh quietwalk_two_minutes walk.wav` writes down what a walk sounds like through headphones.

## License

MIT
