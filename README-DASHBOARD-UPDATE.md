# CIT Guard Control Center – Dashboard Update

This package combines the supplied `citguard-local-bundle.zip` project with the supplied `cit_guard_assets.zip` image assets.

## Dashboard updates
- Reused the existing React dashboard and API/query hooks so backend integration remains intact.
- Replaced the sidebar logo and navigation icons with the supplied CIT Guard assets.
- Added the supplied armored-van artwork to the lower sidebar and vehicle detail popup.
- Replaced the four dashboard statistic icons with the supplied vehicle/device/trip/alert artwork.
- Applied the supplied section-header icons to the map, active trips, critical alerts, device list, telemetry chart, and activity panels.
- Applied the supplied vehicle markers and map-detail icons in the Leaflet map.
- Used the supplied search, refresh, notification, and operator-avatar images in the header.
- Retained responsive layouts, live query hooks, route/device/alert panels, and existing backend/API behavior.

## Run locally

1. Extract the archive.
2. Open `citguard-control-center` in a terminal.
3. Run `npm install`.
4. Copy `.env.example` to `.env` and set the API URL as described in the project's README.
5. Run `npm run dev`.

The backend remains in `citguard-backend` and is unchanged.
