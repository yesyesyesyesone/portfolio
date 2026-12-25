# portfolio

My four apps, cut open with four swords.

**https://yesyesyesyesone.vercel.app**

[![Swords dropping through my name in ice](preview.jpg)](https://yesyesyesyesone.vercel.app)

First there is my name. Scroll, and four swords drop through it and into the ice, one for every app. Keep going and all four apps come up at once and race around them. After that the screen is cut open to the page of each app. Everything follows your scrolling: stop and it stops, scroll back and it goes back. In a hurry? Click a sword, or a name in the menu.

It's all real 3D, drawn live in the browser. No video.

## Run it on your computer

There is nothing to install or build:

```
python3 -m http.server 5180
```

Then open http://localhost:5180.

## Where things are

- `projects.js`: the texts, dates and links of the apps
- `pages.js`: the pages, and the names under the swords
- `main.js`: what you see at every step, the cuts, and the scrolling
- `blade.js`: the swords, the ice around them and the cracks
- `apps.js`: the apps that race around the swords
- `name.js`, `letters.js` and `ice.js`: the name in ice
- `sound.js`: when each sound plays
- `sharpness.js`: keeps it sharp and smooth on every computer

## Made with

- [three.js](https://threejs.org) for the 3D
- [Blender](https://www.blender.org) for the ring, the y and the chain of the swords
- Real recordings from Freesound: [glass](https://freesound.org/people/chewiesmissus/sounds/244238/), [comet](https://freesound.org/people/IENBA/sounds/698696/) and [explosion](https://freesound.org/people/craigsmith/sounds/674910/)
