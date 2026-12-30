# Blood Web GIS

A 3D GIS and BIM generator powered by a Blood CLI core and a browser mapping frontend.

## Architecture

- **Blood core:** validates AOI and building specifications, projects WGS84 coordinates into local meters, automatically lays out rooms and floors, and generates BIM/GIS outputs.
- **Web frontend:** MapLibre for 2D AOI drawing and bounding-box input, Three.js for the generated 3D building, and a dynamic room editor.
- **Backend:** a local Node.js service invokes the Blood CLI and serves the generated model and exports.

## Status

Initial scaffold. The implementation will be delivered on a task branch with a pull request.
