# Tech Demo

A workbench for Voxmate, not a product. Each demo shows one thing that sound or touch can do, and asks what you think of it. The first words say which round you hear.

*Tech Demo* runs in [Voxmate](https://voxmate.com).

## How it works

Choose **Sound** or **Touch**, then a demo. A sentence says what to pay attention to, and then nobody talks into it. At the end you answer: good, not good, or say why. The answer is sent to Voxmate together with the numbers of the demo and the switches that were on. Without a connection it waits on the phone.

In the sound demos:

- Double-tap to switch between 3D sound and simple sound.
- Swipe down for the next one, up for the one before.
- Swipe left to leave. Where a swipe turns you, leave with two fingers.

## For developers

| File | What is in it |
| --- | --- |
| `demo.ts` | What a demo is: a name, a sentence about it, and an activity that ends with facts |
| `DemoListActivity.ts`, `QuestionActivity.ts`, `Remarks.ts` | The frame: list, question, and the remarks until they are sent |
| `round.ts` | Which round it is. Change it with every new version |
| `sound/scenes/` | One file for each experience, short enough to change quickly |
| `sound/Stage.ts` | What the scenes are written in: people who walk, sounds that stick to them, rooms, doors, turns |
| `sound/rehearse.ts` | Plays a scene without a phone and lists every call it makes |
| `sound/levels.json` | How loud each experience is played with each renderer, so that all are alike. Measured, not written by hand |
| `touch/` | The touch demos |
| `tests/` | Whole visits, on the Voxmate engine |

A new sound demo is a file in `sound/scenes/`. A new touch demo is an entry in `touch/index.ts`.

In the Voxmate repository, `scripts/tech-demo/render.sh` plays all experiences through both renderers, sets the levels, and makes a page to listen to on a computer.

## Voices

The voices are Voxmate's offline voices. They speak the lines in `voices.json`, made with `native/speech/lab/speak.sh` in the Voxmate repository. The voices are [Clean 100](https://brycebeattie.com/files/tts/) by Bryce Beattie, trained on LibriTTS-R, and [en_GB-vctk-medium](https://huggingface.co/rhasspy/piper-voices) by the Piper project, trained on the CSTR VCTK Corpus and Hi-Fi TTS. All are under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Voxmate chose twelve of their speakers, and raised the pitch for the children on the bench.

All other sounds are computed by [`scripts/techdemo.ts`](../scripts/techdemo.ts) and [`scripts/quietwalk.ts`](../scripts/quietwalk.ts).

## License

MIT. The voices are under CC BY 4.0.
