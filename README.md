# Field Visit Tracker

An offline-first field visit logging application built using **React Native CLI, TypeScript, and SQLite**.

Designed for field agents who visit shops throughout the day, even when internet connectivity is unreliable or unavailable.

## Features

- Log shop visits with shop name, outcome, and notes.
- View today's visits.
- Persist visits locally using SQLite.
- Retain visit records across app restarts.
- Track synchronization status: `pending`, `syncing`, `synced`, and `failed`.
- Automatically synchronize pending visits when connectivity is available.
- Retry failed synchronization from the visit card.
- Recover interrupted synchronization after an application restart.
- Prevent concurrent synchronization attempts for the same visit.

## Demo Video

Watch the application demonstration:

[**View Field Visit Tracker Demo (Google Photos)**](https://photos.app.goo.gl/ZpP3ytHwjxBN3iGs9)

The recording demonstrates:

- Creating and logging shop visits.
- Viewing today's visits.
- Offline visit persistence.
- Synchronization status and retry behavior.


## Tech Stack

- React Native CLI 0.89.1
- TypeScript
- SQLite (`react-native-sqlite-storage`)
- NetInfo (`@react-native-community/netinfo`)
- Jest

## Project Setup

### Prerequisites

- Node.js
- npm
- Android Studio and Android SDK
- Android emulator or physical Android device

### Installation

```bash
git clone "https://github.com/N-das/FieldVisitTracker.git"
cd FieldVisitTracker
npm install
```

### Run on Android

Start Metro:

```bash
npm start
```

In another terminal:

```bash
npm run android
```

### Run on iOS

On macOS:

```bash
cd ios
pod install
cd ..
npm run ios
```

## Offline Storage and Synchronization

SQLite is the source of truth for visit records.

When an agent logs a visit:

1. The visit is immediately saved to SQLite with `pending` status.
2. The sync service checks network connectivity.
3. If offline, the visit remains safely stored locally.
4. When connectivity becomes available, pending visits are synchronized.
5. Successful requests update the status to `synced`.
6. Failed requests update the status to `failed` and retain the error for retry.

### Reliability

- Visits are persisted before synchronization begins.
- SQLite atomically claims visits to prevent duplicate concurrent attempts.
- Failed requests are retained locally.
- Requests have a timeout.
- Interrupted `syncing` records are reset to `pending` during database initialization.
- Visit IDs are sent as idempotency keys.

**Backend consideration:** The current implementation uses a simulated API. A production backend must enforce server-side idempotency using the supplied visit ID to prevent duplicate records after retries or lost responses.

## Testing

Run TypeScript validation:

```bash
npm run typecheck
```

Run unit tests:

```bash
npm test
```

The test suites cover:

- SQLite persistence and database initialization.
- Offline visit handling.
- Unknown connectivity.
- Successful synchronization.
- API failures and retries.
- Request timeouts.
- Duplicate synchronization prevention.

## Android Debug Build

On Windows:

```bash
cd android
gradlew.bat assembleDebug
```

The generated APK is located at:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

## Architecture

```text
React Native Screens
        |
        v
   Visit Repository
        |
        v
      SQLite
        |
        v
    Sync Service
        |
        +---- NetInfo
        |
        +---- Fake API
        |
        v
   Update Sync Status
```

## What I'd Improve Next

- Integrate a real backend with server-enforced idempotency.
- Add exponential backoff for failed requests.
- Support shop addresses or locations to distinguish shops with identical names.
- Add shop-front photo capture with persistent local file storage.
- Add integration tests for network transitions and app restarts.
- Improve background synchronization for longer-running offline workflows.

## Current Limitations

- The API is simulated; no production backend is connected.
- Synchronization depends on the application running and the sync service being triggered.
- Background synchronization is not implemented.
- Shop-front photo capture is not implemented.
