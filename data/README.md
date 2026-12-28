# New York map data

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), retrieved on 28 December 2026 through the [Overpass API](https://overpass-api.de/). The derived database in `nyc.json.gz` and the tiles compiled from it are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

The snapshot covers Manhattan and selected large or tall buildings in the surrounding area. It includes closed building ways of at least 45 m², with simplified exteriors. Heights use OSM `height`, then `building:levels` × 3.3 m, then a 12 m estimate. Minor streets, interior courtyards and individual building parts are omitted. Road widths are visual estimates by highway class.

Each pair of integers represents metres east and south in a grid rotated 29° to follow Manhattan's avenues, with the Empire State Building at the origin. `buildings` prepends height to each polygon, `roads` prepends width to each polyline. `land`, `piers`, `parks` and `water` contain polygons. Polygons omit the repeated closing point.

## Optional refresh

The normal game build uses the included snapshot. To update it, use Python 3.11 or later with curl and Shapely. Start with a fresh cache folder for each new snapshot.

```sh
python3 -m venv /tmp/nyc-map-tools
/tmp/nyc-map-tools/bin/python -m pip install shapely==2.2.0
/tmp/nyc-map-tools/bin/python data/extract.py /tmp/nyc-map-cache
npm run tiles
```

The script requests each layer once and caches the responses. After a failed download, wait for the service to recover and rerun with the same cache. For repeated imports use `--endpoint` with a self-hosted Overpass interpreter. Check shoreline and landmark alignment after an update, and record the new retrieval date here.
