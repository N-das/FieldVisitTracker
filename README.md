# Field Visit Tracker

A React Native CLI and TypeScript implementation of an offline-first field visit log.

## Project setup

This is a React Native CLI 0.89.1 TypeScript project with generated `android/` and `ios/` projects. Dependencies and the SQLite Android Gradle compatibility patch are recorded in `package-lock.json` and `patches/`.

Install dependencies with `npm install`. To run on Android, start an emulator or connect a device, then run `npm start` in one terminal and `npm run android` in another. On macOS, run `cd ios && pod install`, then use `npm run ios` with an available simulator.

## Data and sync behavior

SQLite stores the visit ID, shop name, outcome, notes, visit timestamp, sync status and last sync error. A visit is inserted as `pending` before the sync service runs. Offline saves remain pending. Failed sync attempts remain in SQLite and can be retried from the visit card; connectivity restoration retries pending and failed records. A process interrupted during `syncing` resets those records to `pending` at database initialization.

The fake API waits briefly and simulates occasional failure. Offline or unknown connectivity leaves a visit pending. Requests are bounded by a timeout, failures stay in SQLite for retry, and SQLite atomically claims only pending or failed visits. On startup, interrupted `syncing` rows return to `pending`. The sync API sends `visit.id` as its idempotency key; the real backend must enforce idempotency for that key so a retry after a lost response cannot create a duplicate server record.

## Checks

Run `npm run typecheck` for TypeScript validation and `cd android && gradlew.bat assembleDebug` on Windows to build the debug APK. React Native autolinks SQLite and NetInfo to both native projects.
