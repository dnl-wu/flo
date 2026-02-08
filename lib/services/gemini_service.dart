import 'package:google_generative_ai/google_generative_ai.dart';

import '../config/env.dart';

/// Service for calling the Gemini API (Google AI Studio).
///
/// Set GEMINI_API_KEY via --dart-define=GEMINI_API_KEY=your_key
/// or use [GenerativeModel] with your own API key.
class GeminiService {
  GeminiService({String? apiKey})
      : _apiKey = apiKey ?? Env.geminiApiKey,
        _model = null {
    if (_apiKey.isNotEmpty) {
      _model = GenerativeModel(
        model: 'gemini-1.5-flash',
        apiKey: _apiKey,
      );
    }
  }

  final String _apiKey;
  GenerativeModel? _model;

  bool get isConfigured => _model != null;

  /// Generate text from a prompt.
  Future<String?> generateContent(String prompt) async {
    if (_model == null) return null;
    final response = await _model!.generateContent([Content.text(prompt)]);
    return response.text;
  }

  /// Generate content with streaming.
  Stream<String> generateContentStream(String prompt) async* {
    if (_model == null) return;
    final response = _model!.generateContentStream([Content.text(prompt)]);
    await for (final chunk in response) {
      final text = chunk.text;
      if (text != null && text.isNotEmpty) yield text;
    }
  }
}
