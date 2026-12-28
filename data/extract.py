"""Refresh the OSM snapshot. This optional step is separate from the Node tile compiler."""
from collections import defaultdict
from pathlib import Path
import argparse
import gzip
import json
import math
import re
import subprocess
import time

import shapely as geom
from shapely.ops import linemerge, polygonize, unary_union

ANGLE = math.radians(29)
C, S = math.cos(ANGLE), math.sin(ANGLE)
LAND_BOX = geom.box(-6200, -18250, 6200, 11500)
CITY_BOX = geom.box(-4350, -16200, 4350, 9500)
ROADS_BOX = geom.box(-4500, -16400, 4500, 9700)
PARK_BOX = geom.box(-1000, -6400, 160, -1900)
ROAD_WIDTH = dict(motorway=14, trunk=14, primary=15, secondary=12, tertiary=10, unclassified=8)


def project(lon, lat):
    east = (lon + 73.9857) * 84300
    north = (lat - 40.74844) * 111100
    return east * C - north * S, -east * S - north * C


def poly_filter(polygon):
    """Overpass expects latitude first."""
    points = []
    for x, z in polygon.exterior.coords[:-1]:
        lat = 40.74844 + (-x * S - z * C) / 111100
        lon = -73.9857 + (x * C - z * S) / 84300
        points.append(f'{lat:.5f} {lon:.5f}')
    return '(poly:"' + ' '.join(points) + '")'


class Snapshot:
    def __init__(self, folder, endpoint):
        self.folder = folder
        self.folder.mkdir(parents=True, exist_ok=True)
        self.endpoint = endpoint

    def query(self, name, query):
        """Keep successful downloads so interrupted imports need no duplicate requests."""
        path = self.folder / (name + '.json')
        if not path.exists():
            tmp = path.with_suffix('.part')
            print('Fetching', name, flush=True)
            subprocess.run([
                'curl', '-fsSL', '--max-time', '950', '-A',
                'NYCToyPlane/1.0 (One-time map extract for open city flying game)',
                '-G', '--data-urlencode', 'data=' + query, self.endpoint, '-o', str(tmp)
            ], check=True)
            response = json.loads(tmp.read_bytes())
            if 'remark' in response or not response['elements']:
                raise ValueError(response.get('remark', name + ' returned no features'))
            tmp.replace(path)
            time.sleep(5)
        return json.loads(path.read_bytes())['elements']

    def ways(self, name, polygon, selector, fields):
        query = (f'[out:json][timeout:120];way{selector}{poly_filter(polygon)};'
                 f'convert item {fields},::geom=geom(),::id=id();out geom;')
        return self.query(name, query)

    def land(self):
        coast = self.query('coast', '[out:json][timeout:45];way["natural"="coastline"]'
                           '(40.650,-74.104,40.910,-73.820);out geom;')
        edges = [LAND_BOX.exterior]
        for way in coast:
            edges.append(raw_line(way).intersection(LAND_BOX))
        # The Hudson, East River and harbor are a single connected water body.
        sea = geom.Point(-2400, 0)
        faces = list(polygonize(unary_union(edges)))
        assert any(p.contains(sea) and p.area > 5e7 for p in faces)
        return [p for p in faces if p.area > 2000 and not p.contains(sea)]

    def buildings(self, island):
        fields = 'h=t["height"],l=t["building:levels"]'
        buffered = island.buffer(65, quad_segs=1).simplify(62)
        for name, lo, hi in [('mid', -2900, 1400), ('south', 1400, 6500), ('north', -16500, -2900)]:
            region = buffered.intersection(geom.box(-4000, lo, 4000, hi))
            yield from self.ways(name, region, '["building"]', fields)
        # Limit surrounding boroughs to likely skyline buildings before download.
        core = island.buffer(95, quad_segs=1).simplify(90)
        query = (f'[out:json][timeout:140];(way["building"]{poly_filter(CITY_BOX)};'
                 f'-way["building"]{poly_filter(core)};);'
                 'way._(if:number(t["height"])>=20 || number(t["building:levels"])>=7 || length() >= 120);'
                 f'convert item {fields},::geom=geom(),::id=id();out geom;')
        yield from self.query('outside', query)


def raw_line(way):
    return geom.LineString([project(pt['lon'], pt['lat']) for pt in way['geometry']])


def line(way):
    return geom.LineString([project(*pt) for pt in way['geometry']['coordinates']])


def coords(sequence):
    return [round(number) for point in sequence for number in point]


def outline(polygon, tolerance):
    # Snap to a whole metre *after* simplification, fixing slivers from rounding.
    if not polygon.is_valid:
        polygon = polygon.buffer(0)
    polygon = geom.set_precision(polygon.simplify(tolerance), 1)
    if polygon.is_empty:
        return None
    if polygon.geom_type == 'MultiPolygon':
        polygon = max(polygon.geoms, key=lambda p: p.area)
    return coords(polygon.exterior.coords[:-1])


def polygons(shapes, tolerance, minimum):
    result = []
    for shape in sorted(shapes, key=lambda p: -p.area):
        if shape.area >= minimum:
            ring = outline(shape, tolerance)
            if ring:
                result.append(ring)
    return result


def number(value):
    match = re.match(r'\s*(\d+(?:\.\d+)?)', value)
    if not match:
        return 0
    amount = float(match[1])
    return amount * .3048 if re.search(r"ft|feet|'", value, re.I) else amount


def buildings(snapshot, island):
    result = []
    seen = set()
    geom.prepare(island)
    for way in snapshot.buildings(island):
        if way['id'] in seen:
            continue
        seen.add(way['id'])
        path = line(way)
        if not path.is_closed or len(path.coords) < 4:
            continue
        polygon = geom.Polygon(path)
        center = polygon.centroid
        if polygon.area < 45 or not CITY_BOX.contains(center):
            continue
        tags = way['tags']
        h = number(tags['h']) or number(tags['l']) * 3.3 or 12
        if h < 20 and polygon.area < 500 and not island.contains(center):
            continue
        ring = outline(polygon, 1.6)
        if ring:
            result.append([max(3, min(550, round(h))), *ring])
    return result


def roads(snapshot, land):
    ways = snapshot.ways('roads', ROADS_BOX,
                         '["highway"~"^(primary|secondary|tertiary|trunk|motorway|unclassified)$"]'
                         '["tunnel"!~"yes"]', 't=t["highway"],n=t["name"]')
    groups = defaultdict(list)
    for way in ways:
        t = way['tags']
        groups[ROAD_WIDTH[t['t']], t['n']].append(line(way))
    # Drop bridge spans here. The bridge models have their own elevated roadways.
    ground = unary_union(land).simplify(3)
    geom.prepare(ground)
    result = []
    for (width, _), sections in groups.items():
        for path in geom.get_parts(linemerge(sections)):
            if not ground.contains(path):
                path = path.intersection(ground)
            for part in geom.get_parts(path):
                if part.length > 9:
                    result.append([width, *coords(part.simplify(3).coords)])
    return result


def parks_and_water(snapshot):
    green = snapshot.ways('parks', ROADS_BOX, '["leisure"="park"]', 'n=t["name"]')
    blue = snapshot.ways('water', PARK_BOX, '["natural"="water"]', 'n=t["name"]')
    parks = [geom.Polygon(path) for path in map(line, green) if path.is_closed]
    ponds = [geom.Polygon(path) for path in map(line, blue) if path.is_closed]
    # Several lakes are multipolygons, with islands or multiple shoreline sections.
    relations = snapshot.query('lakes', '[out:json][timeout:45];'
        '(rel["natural"="water"](40.7650,-73.986,40.802,-73.948);'
        'rel["leisure"="park"]["name"="Central Park"](40.7650,-73.986,40.802,-73.948););out geom;')
    for relation in relations:
        lines = [raw_line(m) for m in relation['members'] if m['role'] == 'outer' and 'geometry' in m]
        for poly in polygonize(lines):
            if PARK_BOX.contains(poly.centroid):
                (parks if relation['tags'].get('leisure') == 'park' else ponds).append(poly)
    return polygons(parks, 5, 2500), polygons(ponds, 3, 900)


def piers(snapshot):
    shapes = []
    for way in snapshot.ways('piers', ROADS_BOX, '["man_made"="pier"]', 'w=t["width"]'):
        path = line(way)
        if path.is_ring:
            shapes.append(geom.Polygon(path))
        elif path.length > 35:
            width = number(way['tags']['w']) or 7
            shapes.append(path.buffer(width / 2, cap_style='flat'))
    return polygons(shapes, 1, 220)


def extract(snapshot, output):
    land = snapshot.land()
    manhattan = next(p for p in land if p.contains(geom.Point(0, 0)))
    assert 5e7 < manhattan.area < 6e7
    parks, water = parks_and_water(snapshot)
    data = dict(land=polygons(land, 5, 2000), parks=parks, water=water, piers=piers(snapshot),
                roads=roads(snapshot, land), buildings=buildings(snapshot, manhattan))
    print({k: len(v) for k, v in data.items()})
    encoded = json.dumps(data, separators=(',', ':')).encode()
    output.write_bytes(gzip.compress(encoded, compresslevel=9, mtime=0))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path, help='Working folder outside the repository')
    parser.add_argument('--endpoint', default='https://overpass-api.de/api/interpreter')
    parser.add_argument('--output', type=Path, default=Path(__file__).with_name('nyc.json.gz'))
    args = parser.parse_args()
    extract(Snapshot(args.cache, args.endpoint), args.output)
