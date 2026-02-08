/// App environment and API keys.
///
/// For production, use environment variables or a secure secrets manager.
/// Never commit real API keys to version control.
class Env {
  Env._();

  /// Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).
  /// Used by [GeminiService] for direct Gemini API calls.
  static const String geminiApiKey = String.fromEnvironment(
    'GEMINI_API_KEY',
    defaultValue: '',
  );

  /// Whether Earth Studio is enabled (WebView embed).
  static const bool earthStudioEnabled = true;
}
