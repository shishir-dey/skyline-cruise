# Skyline Cruise

[Play Skyline Cruise](https://shishir-dey.github.io/skyline-cruise/)

Select the location name to open the destination gallery, or use the arrows beside it to preview each place. Swipe or drag across the aircraft, tap the arrows beside it, or press **A/D** to cycle through the three planes. Press **Fly** to launch the plane in the center. The **home button** or **M** ends the flight and returns to the menu with the same aircraft and location selected. Each flight starts with a fresh score.

Use **A/D** or **←/→** to turn, **W/S** or **↑/↓** to climb and dive, and hold **Shift** to boost. Rings are optional and earn 100 points each. The plane recovers after collisions and turns back at the edges.

On touchscreens, drag the joystick to steer and hold the yellow button to boost. Tap the **two arrows** between them to swap sides. The browser remembers your choice when local storage is available. On small screens, speed, score, local time and weather share one bar at the top.

On desktop, press **F** or click the fullscreen icon to toggle fullscreen. **Esc** exits fullscreen first. In windowed flight, **Esc** returns to the menu.

## Aircraft

| Menu key | Aircraft | Cruise | Boost | Ceiling |
| --- | --- | ---: | ---: | ---: |
| 1 | Toy Plane | 130 mph | 239 mph | 690 m |
| 2 | Paper Plane | 72 mph | 112 mph | 260 m |
| 3 | Fighter Jet | 206 mph | 412 mph | 900 m |

The original red toy is the default. The smaller paper plane glides quietly with shallow banks and a tight turning circle. Its rings sit lower where possible. A collision can carry it above its ceiling to clear a rooftop, then it glides back down. The slightly wider jet banks more steeply, climbs faster and lights both afterburners during boost. All three are for free flight.

## Destinations

Take off from New York City, Havana in Cuba, Bolivia’s Salar de Uyuni salt flats, Étretat in Normandy, Aït Benhaddou in Morocco, Istanbul, Namibia’s Sossusvlei dunes, Udupi in Karnataka, Chongqing in China, Russia’s Kamchatka Peninsula, or Antarctica. Look for rings inside the chalk arch in Normandy and the ice arch in Antarctica.

The clock at the top shows local time at the destination, including daylight saving where observed. The Antarctic scene uses Palmer Station. Changing your device’s time zone has no effect. The game uses the current UTC timestamp from the device and needs no location permission, external time service, or manual time setting.

Each preview and flight uses the destination’s coordinates and date to estimate sunlight with [NOAA's solar position equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF). Sunrise, sunset, twilight and night lighting change with the seasons. The sun and moon are positioned for the miniature scenery. The clock uses the browser’s [IANA time zone data](https://www.iana.org/time-zones), with compatibility for the [2026 changes in Morocco and Cuba](https://data.iana.org/time-zones/tzdb/NEWS).

The weather beside the clock shows the destination’s current conditions and temperature rounded to the nearest °C. On smaller screens, an icon replaces the description. Cloud cover, visibility and wind shape the sky, haze, water and falling rain, snow or hail. Wind leaves the flight controls unchanged.

The browser requests [Open-Meteo’s current weather estimates](https://open-meteo.com/en/docs) for the selected destination’s coordinates and reuses each result for 15 minutes. If a request fails, the game shows “Weather unavailable”, keeps local daylight running and retries after two minutes. Flights never wait for weather.

For tight passes, allow space for the wings, tail, propeller, and landing gear. Banking reduces the wingspan you need between buildings. You can skim rooftops and fly under bridges as long as the plane clears the visible surfaces.

## Run locally

Use Node.js 24 or later.

```sh
npm ci
npm run dev
```

Run `npm test` for the flight, destination, collision, daylight and weather tests. Use `npm run build` followed by `npm run preview` to try the static production build. Vite writes relative URLs to `dist/`. Three.js uses WebGPU where available and falls back to WebGL 2.

## Enable GitHub Pages

1. Push the project to a GitHub repository on the `main` branch.
2. In **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source.
3. Run **Publish Skyline Cruise** from **Actions**, or push another commit to `main`. The workflow tests, builds, and publishes `dist/`. Open the URL from the deployment job.

## Map and credits

Weather data by [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The game rounds temperatures and translates weather codes and measurements into stylized effects. The free endpoint requires no API key and is subject to [Open-Meteo’s non-commercial use and request limits](https://open-meteo.com/en/terms).

The build compiles the bundled Manhattan snapshot into 800 m tiles plus a distant skyline. Buildings use tagged heights, floor counts, or a 12 m estimate. Flight streams nearby tiles from the same static site. The surrounding boroughs are simplified. Individual landmarks are hand-modeled and exaggerated slightly for visibility.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See the [data notes and refresh instructions](data/README.md).

The other ten locations are original miniature landscapes. Their terrain and landmarks are arranged for flight, with simplified geography and exaggerated scale. Only the selected landscape is built and kept in memory during flight. The preview cards are screenshots from the game.

The aircraft, landmarks, sky, boats, textures, and sound effects are original procedural work. [License notices](public/licenses/) cover Three.js and three-mesh-bvh (MIT) and the Lilita One, Racing Sans One, and Nunito Sans fonts (SIL Open Font License).
