/// Google Earth Studio integration.
///
/// Earth Studio is a browser-based tool (https://www.google.com/earth/studio/).
/// There is no public API; use [EarthStudioScreen] to embed it in a WebView
/// or open the URL in an in-app browser / external browser.
class EarthStudioService {
  EarthStudioService();

  /// Earth Studio URL (Chrome-only; requires Google account).
  static const String earthStudioUrl = 'https://www.google.com/earth/studio/';

  /// Open Earth Studio in the default browser or use a WebView with this URL.
  String get url => earthStudioUrl;
}
