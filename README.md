# Blood Web GIS

A local 3D GIS and BIM generator with a Blood CLI core and a MapLibre/Three.js frontend.

## Features

- Draw an AOI polygon on a 3D terrain map or enter WGS84 bounding-box coordinates.
- Define floors, floor height, wall thickness, and a dynamic list of rooms with type, dimensions, floor, and furniture options.
- Automatically lay out rooms, exterior and interior walls, door and window openings, slabs, stairs, and type-based furniture.
- Place the generated Three.js model on the map at the building footprint.
- Download GeoJSON, structured model JSON, IFC4, and CityGML outputs.

## Architecture

- `blood/`: Blood package containing AOI validation, WGS84-to-local-meter projection, automatic layout, BIM model generation, and exporters.
- `server/`: Node.js API and static file server, loopback by default. It invokes the compiled Blood CLI for each generation request and proxies validated open basemap/terrain tile requests; Compose publishes only to the host's loopback interface.
- `web/`: MapLibre map with open Carto basemap and terrarium elevation tiles, polygon/bbox editing, dynamic room editor, and Three.js model rendering. Vite bundles MapLibre’s classic worker for production and development.

## Docker quick start

With Docker Engine and the Compose plugin installed:

```sh
docker compose up --build
```

Open **http://127.0.0.1:8787**. Compose publishes the container only to the laptop's loopback interface. For VS Code Dev Containers and host-installation instructions, see the [local setup guide](docs/LOCAL_SETUP.md).

## Prerequisites

- Blood `0.0.28` and Clang 16 or newer. The Blood installer places `blood` in `~/.local/blood`; link it into a directory on `PATH`.
- Node.js 22 or newer.

## Build and run

```sh
npm install
npm run build
npm start
```

Open `http://127.0.0.1:8787`. The server binds to `127.0.0.1` by default; set `BLOOD_WEBGIS_HOST` only when running inside an isolated container with loopback-only port publishing.

For development, run the API and Vite dev server in separate terminals:

```sh
npm run dev:server
npm run dev
```

Vite listens on port `5173` and proxies `/api` to `127.0.0.1:8787`.

## Blood CLI

Run the Blood tests and build the generator directly:

```sh
cd blood
blood test .
blood build blood_webgis.main -o ../blood_webgis
cd ..
./blood_webgis examples/house.json generated
```

The CLI writes:

- `model.json`: floors, rooms, footprint, AOI, and 3D box elements.
- `aoi.geojson`: AOI and building footprint as GeoJSON.
- `building.ifc`: IFC4 STEP model with spatial structure, storeys, placements, and extruded geometry.
- `building.xml`: CityGML 2.0 with box surfaces and room floor polygons.

## Project JSON

See `examples/house.json` for a complete two-floor example. The AOI is either `polygon` or `bbox`; provide one, not both. Room floors are 1-based.

## Verification

```sh
cd blood && blood check . && blood test .
npm test
npm run build
```

The generated IFC can be opened with IfcOpenShell, and the CityGML can be parsed as XML.

## Current scope

The automatic layout uses the AOI bounding rectangle inset from its edges and shelf-packs rooms on each floor. IFC and CityGML geometry is procedural box geometry rather than a full architectural CAD model. Furniture is generated from room type. The app is intended for local exploration and generation, not construction-document certification.
