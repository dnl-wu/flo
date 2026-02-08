import 'package:firebase_ai/firebase_ai.dart';

/// Service for Vertex AI (Gemini) via Firebase AI Logic.
///
/// Requires Firebase to be initialized and Vertex AI enabled in your
/// Firebase / Google Cloud project.
class VertexAiService {
  VertexAiService() : _model = null {
    final vertexAi = FirebaseAI.vertexAI();
    _model = vertexAi.generativeModel(model: 'gemini-1.5-flash');
  }

  final GenerativeModel? _model;

  bool get isConfigured => _model != null;

  /// Generate text from a prompt using Vertex AI.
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
