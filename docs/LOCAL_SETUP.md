# Local setup guide

This guide covers running Blood Web GIS on a laptop without installing Blood, Clang, or Node dependencies on the host system.

## Option A: Docker Compose

Prerequisites:

- Docker Engine with a running daemon.
- Docker Compose plugin (`docker compose version` should work).

From the repository root:

```sh
docker compose up --build
```

Open **http://127.0.0.1:8787**.

The Compose file publishes the container only to the laptop's loopback interface:

```text
127.0.0.1:8787 -> container:8787
```

The container listens on `0.0.0.0` only inside its own network namespace. Do not change the host publishing address to `0.0.0.0` unless you intentionally want to expose the service to other machines.

Useful commands:

```sh
docker compose logs -f
docker compose down
docker compose up --build --force-recreate
```

The image builds Blood `0.0.28`, Clang, Node dependencies, the Blood CLI binary, and the Vite frontend. The container runs as the non-root `node` user.

## Option B: VS Code Dev Containers

Prerequisites:

- Docker Engine with a running daemon.
- VS Code with the **Dev Containers** extension.

Open the repository in VS Code and choose **Dev Containers: Reopen in Container**. The configuration in `.devcontainer/devcontainer.json` builds the same image and installs dependencies inside the container.

After the container starts, run the API and Vite development server in separate container terminals:

```sh
npm run dev:server
```

```sh
npm run dev
```

Open the forwarded port shown by VS Code, normally **http://127.0.0.1:8787** for the production server or **http://127.0.0.1:5173** for Vite. Vite proxies API requests to the server on port `8787`.

## Option C: Host installation

If you prefer not to use Docker, install the prerequisites on the host:

- Node.js 22 or newer.
- Blood `0.0.28` and Clang 16 or newer. Blood's installer places the compiler in `~/.local/blood`; link `blood` into a directory on `PATH`.

Then run:

```sh
npm install
npm run build
npm start
```

Open **http://127.0.0.1:8787**. The host server binds to `127.0.0.1` by default.

## Verification

Run the Blood and Node tests inside the running Compose container:

```sh
docker compose exec app sh -c "cd blood && blood check . && blood test . && cd .. && npm test"
```

Run the production build inside the container:

```sh
docker compose exec app npm run build
```

For a host installation, run the same commands directly from the repository root.

## Configuration

The server reads these environment variables:

- `PORT`: listening port, default `8787`.
- `BLOOD_WEBGIS_HOST`: bind address, default `127.0.0.1`. Compose sets it to `0.0.0.0` only inside the container; the host port remains bound to `127.0.0.1`.
- `BLOOD_WEBGIS_BIN`: optional path to the compiled Blood CLI. The default is `/app/blood_webgis` in the container and `./blood_webgis` on the host.

The server proxies only validated basemap and terrain tile coordinates to fixed OpenStreetMap/CARTO and AWS elevation hosts. It does not provide a general-purpose proxy.

## Troubleshooting

- **`docker compose` is unknown:** install the Docker Compose plugin and confirm `docker compose version` works.
- **Cannot connect to the Docker daemon:** start Docker Engine or Docker Desktop.
- **Port already in use:** stop the existing process on host port `8787` or change `PORT` and the Compose publishing mapping together.
- **Tiles do not load:** the container needs outbound HTTPS access. The browser uses same-origin tile endpoints, so host proxy settings are not required.
- **Blood or Clang missing on the host:** use the Docker options instead of installing them on the host.
