# Overheard

A murder mystery for headphones, made for people who play by ear. There is nothing to see.

Tobias, the bell-ringer, was found dead in the village fountain this morning. Five people knew him well. They will talk to you, and they will not tell you everything. But you can take another shape, in which nobody sees you, and then you can hear what they tell each other.

*Overheard* runs in [Voxmate](https://voxmate.com). This page gives nothing of the story away.

## How to play

Headphones are best. Every sound comes from where it is, and gets louder as you come closer. The fountain in the middle of the village can be heard from everywhere outdoors, so you can always find your way back to it.

**The controls** can be changed in the settings, at any time:

| | Swipe to turn | Turn with your phone | Touch map |
| --- | --- | --- | --- |
| Turn | Swipe left or right | Turn yourself and the phone | You face where you walk |
| Walk | Swipe up | Swipe up | Double-tap a place on the map |
| Stop, or step back | Swipe down | Swipe down | Double-tap yourself to stop |
| Talk, open, look | Double-tap | Double-tap | Double-tap it on the map |

These are always the same:

- Swipe up with two fingers to hear where you are.
- Swipe down with two fingers to open the menu, with the journal, the settings, the help and the way out. Everybody waits while it is open.
- When people speak to you, any gesture goes on to the next line, and a swipe to the left skips the rest.

**Human or Wisp.** As a Human you can talk to people, open doors and look at things. As a Wisp you are invisible and silent, but you can touch nothing. You change form from the menu, and only in the Whispering Woods, where nobody ever goes.

**The day** has four parts, and each begins with the church bell. Every one of them has its own secret conversations. When the day is over it begins again, so whatever you have missed comes back. If nothing is going on, wait for the next bell from the menu.

**Clues** go into your journal when you have heard them. A new clue gives you new questions to ask. Some of them are key clues, and with three of those you can accuse somebody. Being wrong costs you a day, and never a clue.

**Voices** are recordings. In the settings you can have them made live instead, which needs the internet and can cost credits. The words are the same.

The game remembers everything whenever you leave. To begin again from the first word, pick Start over in the menu. The part of the day you were in begins again.

## For developers

The game is written in TypeScript on top of [`@voxmate/orc`](https://www.npmjs.com/package/@voxmate/orc), whose `spatial` part does the walking, the day, the hearing and the sound.

**`story.md`, `script.ts` and the tests give the whole story away.** Play first.

| File | What is in it |
| --- | --- |
| `story.md` | The outline |
| `script.ts` | Every line that is spoken, the day and the clues, in the shape that `story.ts` describes |
| `world.json`, `tuning.ts` | The village, and the numbers to change after playing |
| `OverheardActivity.ts` | One day after the other, and the new game after the last |
| `VillageActivity.ts` | What happens in the village and what the player can do there |
| `TalkActivity.ts`, `AccusationActivity.ts`, `LinesActivity.ts`, `conversation.ts` | Conversations and endings |
| `mystery.ts`, `journal.ts` | What follows from the clues the player has |
| `SavedGame.ts` | What is remembered |
| `storyCheck.ts` | Checks that the mystery can be solved and that everybody gets where they have to be in time |
| `tests/` | Whole games, played on the Voxmate engine |

The SDK comes from the package file of this repository, one folder up, and the tools for the tests from the one in this folder:

```sh
(cd .. && npm ci)
npm ci
npm test            # the logic, the story check, and the recording tools, which need ffmpeg 6 or newer
npm run typecheck
```

### Recordings

No sound is kept in git. `assets.lock.json` lists every file with its address in a [release of this repository](https://github.com/voxmate/voxlets/releases), its hash and its length, and Voxmate fetches them from there. The game builds without them, and `voxmate dev` puts them into `release-assets/`.

```sh
node scripts/make-placeholders.ts                            # computer-made sounds, to try the game
node scripts/render-overheard-voices.ts --release overheard-v1.0.1     # recordings of new and changed lines, with ElevenLabs
node scripts/render-overheard-sounds.ts --release overheard-v1.0.1     # real sounds in place of the computer-made ones, with ElevenLabs
node scripts/update-lock-file.ts --release overheard-v1.0.1            # after changing a sound by hand
```

After that, publish the files that the script names in a GitHub release of that version.

The voices are made by ElevenLabs. The sounds of the village are computed by `scripts/placeholderSounds.ts`. ElevenLabs does not allow its sound effects to be offered as separate files, so sounds from `render-overheard-sounds.ts` are for trying out and do not belong in a release.

Both ElevenLabs scripts read the key from `ELEVENLABS_API_KEY`. `--dry-run` says what they would make and what it costs, and `--again <part of a name>` makes something once more. They count what they spend in `scripts/spent.json` and stop before all recordings together cost more than $10. What ElevenLabs sent stays in `takes/`. `node scripts/pack-for-recording.ts <new folder>` makes a folder for recording on another computer.

## License

MIT
