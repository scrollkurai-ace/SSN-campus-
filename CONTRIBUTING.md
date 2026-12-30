# Contributing

Thanks for helping improve **SSN Campus World** (unofficial alumni project). Memory fixes from SSN alumni and students are just as valuable as code.

## Without code

- **Something is in the wrong place or looks off:** open a campus fix issue describing the landmark and what is really there.
- **You know a campus detail:** check [docs/OPEN-QUESTIONS.md](docs/OPEN-QUESTIONS.md).
- **Something broke:** open a bug report with your device/browser and Graphics setting from Options (`O`).

Describe places in words. Please do not upload photos of people, official logos, or details about campus security or private room numbers.

## With code

1. Open an issue first for larger changes so efforts don't overlap.
2. Fork the repository and create a branch.
3. Run locally with `npm install` and `npm run dev`.
4. Before opening a pull request, run:

   ```bash
   npm run typecheck
   npm test
   npm run build
   ```

5. Visit the area you edited at both desktop and phone viewport sizes and attach a screenshot.

### Where to look

- [docs/ENGINE.md](docs/ENGINE.md): engine architecture rules.
- [docs/KIT.md](docs/KIT.md): how to build walls, doors, signs, and rooms.
- `src/world/ssnLandmarks.ts`: single source of truth for all campus coordinates.
- `src/world/buildings.ts` and `src/world/rooms.ts`: enterable buildings and rooms.
- `src/game/data`: quests, NPCs, trivia, menu, tour, and Campus Dash data.

## What we can't accept

- Real people's names, faces, or likenesses.
- Private room numbers, hostel access, or security camera details.
- Official university logos or branding that implies official affiliation.
- Unlicensed photos, satellite imagery, models, or audio.
- Trackers, logins, or external network requests.

## Licence

Code contributions are under the [MIT licence](LICENSE). Original engine by [sshivanshg](https://github.com/sshivanshg). Everyone follows the [code of conduct](CODE_OF_CONDUCT.md).
