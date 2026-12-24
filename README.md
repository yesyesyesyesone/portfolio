# portfolio

My four apps, inside one scroll through the Earth.

**https://yesyesyesyesone.vercel.app**

[![My name in ice, above the Earth](preview.jpg)](https://yesyesyesyesone.vercel.app)

A sword smashes through my name and stabs into the Earth. It goes down through four layers with one app in each, until the Earth breaks in two and four crystals come out. Every crystal opens the page of one app. In a hurry? "Skip intro" goes straight to the crystals.

It's all real 3D, drawn live in the browser. No video.

## Run it on your computer

There is nothing to install or build:

```
python3 -m http.server 5180
```

Then open http://localhost:5180.

## Where things are

- `projects.js`: the texts, dates and links of the apps
- `earth.js`: the start, from the name to the moment the sword hits
- `journey.js`: everything after that, from the layers to the ending
- `shaft.js` and `crystals.js`: the inside of the Earth and the ice
- `sound.js`: when each sound plays

## Made with

- [three.js](https://threejs.org) for the 3D
- [Blender](https://www.blender.org) for the sword and the Earth
- [Natural Earth](https://www.naturalearthdata.com) for the coastlines
- Real recordings from Freesound: [glass](https://freesound.org/people/chewiesmissus/sounds/244238/), [comet](https://freesound.org/people/IENBA/sounds/698696/) and [explosion](https://freesound.org/people/craigsmith/sounds/674910/)
