import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../services/earth_studio_service.dart';

/// Embeds Google Earth Studio in a WebView.
///
/// Note: Earth Studio is designed for Chrome and may have limited
/// functionality in a WebView. For full features, open in Chrome.
class EarthStudioScreen extends StatefulWidget {
  const EarthStudioScreen({super.key});

  @override
  State<EarthStudioScreen> createState() => _EarthStudioScreenState();
}

class _EarthStudioScreenState extends State<EarthStudioScreen> {
  WebViewController? _controller;
  final EarthStudioService _earthStudio = EarthStudioService();
  bool _isWebViewSupported = false;
  bool _isInitialized = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _initializeWebView();
  }

  void _initializeWebView() {
    // Check if WebView is supported on current platform
    try {
      if (kIsWeb ||
          defaultTargetPlatform == TargetPlatform.android ||
          defaultTargetPlatform == TargetPlatform.iOS) {
        setState(() {
          _isWebViewSupported = true;
        });
        // Create controller in a post-frame callback to avoid build-time errors
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) {
            try {
              _controller = WebViewController()
                ..setJavaScriptMode(JavaScriptMode.unrestricted)
                ..setNavigationDelegate(
                  NavigationDelegate(
                    onPageStarted: (url) {},
                    onPageFinished: (url) {},
                    onWebResourceError: (error) {},
                  ),
                )
                ..loadRequest(Uri.parse(_earthStudio.url));
              setState(() {
                _isInitialized = true;
              });
            } catch (e) {
              setState(() {
                _error = e.toString();
                _isWebViewSupported = false;
              });
            }
          }
        });
      }
    } catch (e) {
      setState(() {
        _error = e.toString();
      });
    }
  }

  Future<void> _openInBrowser() async {
    final uri = Uri.parse(_earthStudio.url);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Google Earth Studio'),
        actions: [
          IconButton(
            icon: const Icon(Icons.open_in_browser),
            onPressed: _openInBrowser,
            tooltip: 'Open in Browser',
          ),
        ],
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_error != null) {
      return _buildError();
    }
    if (!_isWebViewSupported) {
      return _buildUnsupportedPlatform();
    }
    if (!_isInitialized || _controller == null) {
      return const Center(child: CircularProgressIndicator());
    }
    return WebViewWidget(controller: _controller!);
  }

  Widget _buildError() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.error_outline,
              size: 64,
              color: Colors.red[400],
            ),
            const SizedBox(height: 24),
            Text(
              'Error initializing WebView',
              style: Theme.of(context).textTheme.titleLarge,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 16),
            Text(
              _error ?? 'Unknown error',
              style: Theme.of(context).textTheme.bodySmall,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            ElevatedButton.icon(
              onPressed: _openInBrowser,
              icon: const Icon(Icons.open_in_browser),
              label: const Text('Open in External Browser'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildUnsupportedPlatform() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.web_asset_off,
              size: 64,
              color: Colors.grey[400],
            ),
            const SizedBox(height: 24),
            Text(
              'WebView not supported on ${defaultTargetPlatform.name}',
              style: Theme.of(context).textTheme.titleLarge,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 16),
            Text(
              'Please run on Android, iOS, or Web to use WebView features.',
              style: Theme.of(context).textTheme.bodyMedium,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            ElevatedButton.icon(
              onPressed: _openInBrowser,
              icon: const Icon(Icons.open_in_browser),
              label: const Text('Open in External Browser'),
            ),
          ],
        ),
      ),
    );
  }
}
