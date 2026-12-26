# Voxmate voxlets

Voxmate-provided public voxlets — audio-first apps for blind users, running on the [Voxmate](https://voxmate.com) platform. Each folder is one voxlet, buildable by the Voxmate platform via its github ident: `github.com/voxmate/voxlets/<name>`.

Voxlets are written against the published SDK packages [`@voxmate/voxmate`](https://www.npmjs.com/package/@voxmate/voxmate) (engine typings, intrinsics, utilities) and [`@voxmate/orc`](https://www.npmjs.com/package/@voxmate/orc) (Orchestrator and Activity bases), installed from this repo's `package.json` at build time.

| Voxlet | What it is |
|---|---|
| audiobooks | audiobook player (LibriVox) |
| battleship | classic battleship, by voice |
| blackjack | blackjack against the house |
| clips | short-audio clips player |
| fileplayer | play your own audio files |
| knowville | trivia town |
| mathdoku | KenKen-style number puzzles |
| news | news reader |
| overheard | a murder mystery for headphones |
| play | media playback hub |
| podcasts | podcast player |
| quietwalk | a walk for headphones, with nothing to win |
| quiz | quiz game |
| radio | internet radio |
| sudoku | sudoku, by voice |
| techdemo | a workbench for trying out sound and touch |
| voxville | word town |
| youtube | YouTube audio player |

## Sounds

Every sound here is computed by a script in `scripts/`. None is a recording, and none comes from anybody else, except for the [voices of the Tech Demo](techdemo/README.md#voices). `scripts/voxville.ts`, `scripts/quietwalk.ts`, `scripts/techdemo.ts`, `scripts/fourcolors.ts` and `scripts/mathdoku.ts` describe the sounds, and this makes the files, which needs Node 24 and ffmpeg:

```sh
node scripts/make-sounds.ts            # all of them
node scripts/make-sounds.ts rain ping  # only those with one of these words in their folder or name
```

The sounds of *Overheard* have [their own scripts](overheard/README.md#recordings).
