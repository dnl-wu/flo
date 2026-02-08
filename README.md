# Flo

Flutter app using **Gemini API**, **Firebase**, **Google Earth Studio**, and **Vertex AI**.

## Prerequisites

- [Flutter SDK](https://docs.flutter.dev/get-started/install)
- [Firebase CLI](https://firebase.google.com/docs/cli)
- Google account (for Firebase, AI Studio, Earth Studio)

## Setup

### 1. Firebase

1. Install Firebase CLI and log in:
   ```bash
   npm install -g firebase-tools
   firebase login
   ```
2. Install FlutterFire CLI and configure your app:
   ```bash
   dart pub global activate flutterfire_cli
   flutterfire configure
   ```
   This creates/updates `lib/firebase_options.dart` with your project’s config.  
   Enable **Vertex AI** (and any other products you need) in the [Firebase Console](https://console.firebase.google.com/) and in [Google Cloud Console](https://console.cloud.google.com/).

### 2. Gemini API (Google AI Studio)

- Get an API key from [Google AI Studio](https://aistudio.google.com/apikey).
- Run the app with the key:
  ```bash
  flutter run --dart-define=GEMINI_API_KEY=your_api_key
  ```
- Or set it in `lib/config/env.dart` for local development only (do not commit real keys).

Used by `lib/services/gemini_service.dart` for direct Gemini API calls.

### 3. Vertex AI (via Firebase)

- Use the same Firebase project from step 1.
- Enable the **Vertex AI API** and **Firebase AI** for your project (Firebase Console → Build → AI).
- The app uses `firebase_ai` and `FirebaseAI.vertexAI()` in `lib/services/vertex_ai_service.dart`; no extra env vars are required once Firebase is configured.

### 4. Google Earth Studio

- Earth Studio is a [browser-based tool](https://www.google.com/earth/studio/) (Chrome, Google account required).
- There is no public API; the app embeds it in a **WebView** via **Open Earth Studio** on the home screen.
- For full Earth Studio features, open [Earth Studio](https://www.google.com/earth/studio/) in Chrome.

## Project structure

- `lib/config/env.dart` – API keys and env (e.g. `GEMINI_API_KEY`).
- `lib/services/gemini_service.dart` – Gemini API (Google AI Studio, API key).
- `lib/services/vertex_ai_service.dart` – Vertex AI (Gemini) via Firebase AI.
- `lib/services/earth_studio_service.dart` – Earth Studio URL / WebView helper.
- `lib/screens/earth_studio_screen.dart` – WebView screen for Earth Studio.

## Run

```bash
flutter pub get
flutter run
```

With Gemini API key:

```bash
flutter run --dart-define=GEMINI_API_KEY=your_key
```

## Getting Started with Flutter

- [Lab: Write your first Flutter app](https://docs.flutter.dev/get-started/codelab)
- [Cookbook: Useful Flutter samples](https://docs.flutter.dev/cookbook)
- [Flutter documentation](https://docs.flutter.dev/)
