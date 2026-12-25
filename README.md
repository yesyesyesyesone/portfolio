# portfolio

My four apps, cut open with four swords.

**[yesyesyesyesone.vercel.app](https://yesyesyesyesone.vercel.app)**

<a href="https://yesyesyesyesone.vercel.app"><picture><source media="(prefers-reduced-motion: reduce)" srcset="preview.jpg"><img src="intro.webp" width="100%" alt="Four swords drop through my name in ice, then my four apps race around them. Click to open the site."></picture></a>

The intro plays by itself: four swords drop through my name, one for every app, and then all four apps race around them. From there you scroll. Every scroll cuts the screen open to the page of the next app. Stop and it stops, scroll back and it goes back. In a hurry? Click a sword, or a name in the menu.

The picture above is a recording. The site is real 3D, drawn live in your browser.

## Run it on your computer

There is nothing to install or build:

```
python3 -m http.server 5180
```

Then open http://localhost:5180.

## Where things are

- `projects.js`: the texts, dates and links of the apps
- `pages.js`: the pages, and the names under the swords
- `main.js`: the intro, the cuts and the scrolling
- `blade.js`: the swords, the ice around them and the cracks
- `apps.js`: the apps that race around the swords
- `name.js`, `letters.js` and `ice.js`: the name in ice
- `sound.js`: when each sound plays
- `sharpness.js`: keeps it sharp and smooth on every computer

## Made with

- [three.js](https://threejs.org) for the 3D
- [Blender](https://www.blender.org) for the ring and the chain of the swords
- Real recordings from Freesound: [glass](https://freesound.org/people/chewiesmissus/sounds/244238/), [comet](https://freesound.org/people/IENBA/sounds/698696/) and [explosion](https://freesound.org/people/craigsmith/sounds/674910/)
