# Skyline Cruise

[Fly over New York City](https://shishir-dey.github.io/skyline-cruise/)

On desktop, press **F** or click the fullscreen icon beside the sound button to toggle fullscreen before or during flight. Press **Esc** to exit.

Press **Fly** for nonstop free flight. Use **A/D** or **←/→** to turn, **W/S** or **↑/↓** to climb and dive, and hold **Shift** to boost. On touchscreens, drag the left stick and hold the right button to boost. Rings are optional and earn 100 points each. The plane recovers after collisions and turns back at the edges.

The sky follows your device's local clock. It fades from predawn to sunrise around 6:30 am, daylight, sunset around 6 pm, and a starry night by 8 pm. These times are fixed year-round. The game has no time selector and requests no location access.

For tight passes, allow space for the wings, tail, propeller, and landing gear. Banking reduces the wingspan you need between buildings. You can skim rooftops and fly under bridges as long as the plane clears the visible surfaces.

## Run locally

Use Node.js 24 or later.

```sh
npm ci
npm run dev
```

Run `npm test` for the flight, collision, and daylight tests. Use `npm run build` followed by `npm run preview` to try the static production build. Vite writes relative URLs to `dist/`. Three.js uses WebGPU where available and falls back to WebGL 2.

## Enable GitHub Pages

1. Push the project to a GitHub repository on the `main` branch.
2. In **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source.
3. Run **Publish Skyline Cruise** from **Actions**, or push another commit to `main`. The workflow tests, builds, and publishes `dist/`. Open the URL from the deployment job.

## Map and credits

The build compiles the bundled Manhattan snapshot into 800 m tiles plus a distant skyline. Buildings use tagged heights, floor counts, or a 12 m estimate. Flight streams nearby tiles from the same static site. The surrounding boroughs are simplified. Individual landmarks are hand-modeled and exaggerated slightly for visibility.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See the [data notes and refresh instructions](data/README.md).

The aircraft, landmarks, sky, boats, textures, and sound effects are original procedural work. [License notices](public/licenses/) cover Three.js and three-mesh-bvh (MIT) and the Lilita One, Racing Sans One, and Nunito Sans fonts (SIL Open Font License).
