import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

import '../theme/app_theme.dart';
import 'earth_studio_screen.dart';

/// Flo Spatial OS — main landing UI matching the HTML design.
class SpatialOsScreen extends StatefulWidget {
  const SpatialOsScreen({super.key});

  @override
  State<SpatialOsScreen> createState() => _SpatialOsScreenState();
}

class _SpatialOsScreenState extends State<SpatialOsScreen>
    with TickerProviderStateMixin {
  late AnimationController _pulseController;
  final TextEditingController _commandController = TextEditingController(
    text: 'Analyze population density in Sector 4',
  );
  final FocusNode _commandFocus = FocusNode();
  bool _showQuickPrompts = false;
  bool _inputHovered = false;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 3000),
    )..repeat(reverse: true);
    _commandFocus.addListener(() {
      setState(() => _showQuickPrompts = _commandFocus.hasFocus);
    });
  }

  @override
  void dispose() {
    _pulseController.dispose();
    _commandController.dispose();
    _commandFocus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvas,
      body: Stack(
        children: [
          // Subtle topographical dot pattern (topo-bg)
          _buildTopoPattern(context),
          // Architectural grid lines (background)
          _buildGridLines(context),
          // Main content
          SafeArea(
            child: Column(
              children: [
                _buildHeader(context),
                Expanded(
                  child: _buildMain(context),
                ),
                _buildFooter(context),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTopoPattern(BuildContext context) {
    return IgnorePointer(
      child: CustomPaint(
        size: MediaQuery.sizeOf(context),
        painter: _TopoDotPainter(),
      ),
    );
  }

  Widget _buildGridLines(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final height = MediaQuery.sizeOf(context).height;
    const padding = 24.0;
    const lgPadding = 48.0;
    final isWide = width >= 768;
    final horz = isWide ? 6 : 4;
    return IgnorePointer(
      child: Stack(
        children: [
          // Vertical lines
          ...List.generate(horz, (i) {
            final left = padding +
                (width - 2 * (isWide ? lgPadding : padding)) *
                    (i + 1) /
                    (horz + 1) +
                (isWide ? lgPadding - padding : 0);
            return Positioned(
              left: left,
              top: 0,
              bottom: 0,
              child: Container(
                width: 1,
                color: AppColors.grid,
              ),
            );
          }),
          // Horizontal lines
          ...List.generate(3, (i) {
            final top = padding +
                (height - 2 * padding) * (i + 1) / 4;
            return Positioned(
              left: 0,
              right: 0,
              top: top,
              child: Container(
                height: 1,
                color: AppColors.grid,
              ),
            );
          }),
        ],
      ),
    );
  }

  Widget _buildHeader(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 32, 24, 0),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Flo.',
                style: GoogleFonts.interTight(
                  fontSize: 24,
                  fontWeight: FontWeight.w600,
                  letterSpacing: -0.5,
                  color: AppColors.ink,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'BUILD 2.4.0',
                style: GoogleFonts.jetBrainsMono(
                  fontSize: 10,
                  color: AppColors.ink.withValues(alpha: 0.4),
                  letterSpacing: 2,
                ),
              ),
            ],
          ),
          const Spacer(),
          if (MediaQuery.sizeOf(context).width >= 768)
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                _navLink('Platform'),
                const SizedBox(width: 32),
                _navLink('Research'),
                const SizedBox(width: 32),
                _navLink('Manifesto'),
              ],
            ),
          const Spacer(),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 6,
                    height: 6,
                    decoration: const BoxDecoration(
                      color: Colors.green,
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    'SYSTEMS NORMAL',
                    style: GoogleFonts.jetBrainsMono(
                      fontSize: 10,
                      color: AppColors.ink.withValues(alpha: 0.6),
                      letterSpacing: 2,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                'LAT 37.7749° N',
                style: GoogleFonts.jetBrainsMono(
                  fontSize: 10,
                  color: AppColors.ink.withValues(alpha: 0.3),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _navLink(String label) {
    return MouseRegion(
      cursor: SystemMouseCursors.click,
      child: GestureDetector(
        onTap: () {},
        child: Text(
          label,
          style: GoogleFonts.interTight(
            fontSize: 14,
            fontWeight: FontWeight.w500,
            color: AppColors.ink.withValues(alpha: 0.6),
          ),
        ),
      ),
    );
  }

  Widget _buildMain(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    final mapWidth = size.width >= 768 ? 600.0 : size.height * 0.5;
    final mapHeight = size.width >= 768 ? 400.0 : size.height * 0.33;
    return SingleChildScrollView(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const SizedBox(height: 24),
          // Radar / map area
          SizedBox(
            width: mapWidth,
            height: mapHeight,
            child: Stack(
              alignment: Alignment.center,
              children: [
                // Pulse ring (border-ink/5, breathing animation)
                AnimatedBuilder(
                  animation: _pulseController,
                  builder: (context, child) {
                    final t = _pulseController.value;
                    final scale = 0.95 + 0.1 * (t < 0.5 ? t * 2 : 2 - t * 2);
                    final opacity = 0.05 + 0.25 * (t < 0.5 ? t * 2 : 2 - t * 2);
                    return Transform.scale(
                      scale: scale,
                      child: Container(
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: AppColors.ink.withValues(alpha: opacity),
                            width: 1,
                          ),
                        ),
                      ),
                    );
                  },
                ),
                // Inner circles
                Container(
                  width: mapWidth * 0.8,
                  height: mapHeight * 0.8,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: AppColors.ink.withValues(alpha: 0.1),
                      width: 1,
                    ),
                  ),
                ),
                Container(
                  width: mapWidth * 0.4,
                  height: mapHeight * 0.4,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: AppColors.ink.withValues(alpha: 0.1),
                      width: 1,
                    ),
                  ),
                ),
                // Map lines (abstract grid)
                ..._buildMapLines(mapWidth, mapHeight),
                // Target zone SEC_01 + connecting lines (offset box)
                Positioned(
                  left: mapWidth * 0.45 - 48 + 16,
                  top: mapHeight * 0.4 - 48 - 16,
                  child: Container(
                    width: 96,
                    height: 96,
                    decoration: BoxDecoration(
                      border: Border(
                        top: BorderSide(color: AppColors.ink),
                        right: BorderSide(color: AppColors.ink),
                      ),
                    ),
                  ),
                ),
                Positioned(
                  left: mapWidth * 0.45 - 48,
                  top: mapHeight * 0.4 - 48,
                  child: Container(
                    width: 96,
                    height: 96,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      border: Border.all(color: AppColors.ink),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.04),
                          blurRadius: 4,
                          offset: const Offset(0, 2),
                        ),
                      ],
                    ),
                    alignment: Alignment.center,
                    child: Text(
                      'SEC_01',
                      style: GoogleFonts.jetBrainsMono(
                        fontSize: 9,
                        color: AppColors.ink.withValues(alpha: 0.5),
                      ),
                    ),
                  ),
                ),
                // OBJECT_RECOGNITION label
                Positioned(
                  right: -48,
                  top: 40,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.azure.withValues(alpha: 0.05),
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Text(
                      'OBJECT_RECOGNITION: ACTIVE',
                      style: GoogleFonts.jetBrainsMono(
                        fontSize: 9,
                        color: AppColors.azure,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 32),
          // Command input
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: _buildCommandInput(context),
          ),
          const SizedBox(height: 24),
          // Quick prompts
          AnimatedOpacity(
            opacity: _showQuickPrompts ? 1 : 0,
            duration: const Duration(milliseconds: 300),
            child: Wrap(
              alignment: WrapAlignment.center,
              spacing: 12,
              runSpacing: 8,
              children: [
                _quickPrompt('Show Zoning'),
                _quickPrompt('Export CAD'),
                _quickPrompt('Route Logistics'),
              ],
            ),
          ),
          const SizedBox(height: 24),
        ],
      ),
    );
  }

  List<Widget> _buildMapLines(double w, double h) {
    return [
      Positioned(
        left: w * 0.2,
        top: h * 0.2,
        child: Container(
          width: 1,
          height: h * 0.6,
          color: AppColors.ink.withValues(alpha: 0.2),
        ),
      ),
      Positioned(
        right: w * 0.2,
        top: h * 0.2,
        child: Container(
          width: 1,
          height: h * 0.6,
          color: AppColors.ink.withValues(alpha: 0.2),
        ),
      ),
      Positioned(
        left: w * 0.1,
        top: h * 0.3,
        child: Container(
          width: w * 0.8,
          height: 1,
          color: AppColors.ink.withValues(alpha: 0.2),
        ),
      ),
      Positioned(
        left: w * 0.1,
        bottom: h * 0.3,
        child: Container(
          width: w * 0.8,
          height: 1,
          color: AppColors.ink.withValues(alpha: 0.2),
        ),
      ),
    ];
  }

  Widget _buildCommandInput(BuildContext context) {
    return MouseRegion(
      onEnter: (_) => setState(() {
        _showQuickPrompts = true;
        _inputHovered = true;
      }),
      onExit: (_) => setState(() {
        _showQuickPrompts = _commandFocus.hasFocus;
        _inputHovered = false;
      }),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 400),
        curve: Curves.easeOutCubic,
        transform: Matrix4.translationValues(0, _inputHovered ? -2 : 0, 0),
        child: Container(
          height: 64,
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(
              color: AppColors.ink.withValues(alpha: 0.05),
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(
                  alpha: _inputHovered ? 0.08 : 0.04,
                ),
                blurRadius: _inputHovered ? 40 : 24,
                offset: Offset(0, _inputHovered ? 20 : 4),
              ),
            ],
          ),
          padding: const EdgeInsets.all(8),
          child: Row(
            children: [
              const SizedBox(width: 4),
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: AppColors.canvas,
                  borderRadius: BorderRadius.circular(8),
                ),
                alignment: Alignment.center,
                child: Icon(
                  Icons.search,
                  size: 20,
                  color: AppColors.ink.withValues(alpha: 0.6),
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Focus(
                  focusNode: _commandFocus,
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        'AGENT COMMAND',
                        style: GoogleFonts.jetBrainsMono(
                          fontSize: 10,
                          color: AppColors.azure,
                          letterSpacing: 1,
                        ),
                      ),
                      const SizedBox(height: 2),
                      TextField(
                        controller: _commandController,
                        style: GoogleFonts.interTight(
                          fontSize: 18,
                          color: AppColors.ink,
                        ),
                        cursorColor: AppColors.azure,
                        decoration: InputDecoration(
                          isDense: true,
                          contentPadding: EdgeInsets.zero,
                          border: InputBorder.none,
                          hintText: 'Enter agent command...',
                          hintStyle: GoogleFonts.interTight(
                            fontSize: 18,
                            color: AppColors.ink.withValues(alpha: 0.4),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 8),
              FilledButton(
                onPressed: _onRunCommand,
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.ink,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  minimumSize: const Size(0, 40),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'Run',
                      style: GoogleFonts.interTight(
                        fontWeight: FontWeight.w500,
                        fontSize: 14,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '↵',
                      style: GoogleFonts.interTight(
                        color: Colors.white.withValues(alpha: 0.4),
                        fontSize: 14,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
            ],
          ),
        ),
      ),
    );
  }

  void _onRunCommand() {
    // TODO: wire to Gemini/Vertex AI
    final cmd = _commandController.text.trim();
    if (cmd.isEmpty) return;
    // Placeholder: could show Earth Studio or trigger AI
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (context) => const EarthStudioScreen(),
      ),
    );
  }

  Widget _quickPrompt(String label) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () => _commandController.text = label,
        borderRadius: BorderRadius.circular(8),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(
              color: AppColors.ink.withValues(alpha: 0.05),
            ),
          ),
          child: Text(
            label,
            style: GoogleFonts.interTight(
              fontSize: 12,
              color: AppColors.ink.withValues(alpha: 0.6),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildFooter(BuildContext context) {
    final isWide = MediaQuery.sizeOf(context).width >= 768;
    return Container(
      padding: const EdgeInsets.fromLTRB(24, 32, 24, 32),
      decoration: BoxDecoration(
        border: Border(
          top: BorderSide(color: AppColors.ink.withValues(alpha: 0.05)),
        ),
        color: AppColors.canvas,
      ),
      child: isWide
          ? Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                _footerColumn(
                  'CAPABILITIES',
                  ['Semantic Mapping', 'Satellite Vision'],
                ),
                const SizedBox(width: 32),
                _footerColumn(
                  'INTEGRATIONS',
                  ['Autodesk / CAD', 'ArcGIS'],
                ),
                const SizedBox(width: 32),
                Expanded(
                  child: _footerColumn(
                    'OUTPUT',
                    [
                      'Generates vector-perfect schematics and operational '
                          'JSON reports in < 400ms.',
                    ],
                    isParagraph: true,
                  ),
                ),
                const SizedBox(width: 24),
                _buildRequestApiCta(),
              ],
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _footerColumn(
                  'CAPABILITIES',
                  ['Semantic Mapping', 'Satellite Vision'],
                ),
                const SizedBox(height: 24),
                _footerColumn(
                  'INTEGRATIONS',
                  ['Autodesk / CAD', 'ArcGIS'],
                ),
                const SizedBox(height: 24),
                _footerColumn(
                  'OUTPUT',
                  [
                    'Generates vector-perfect schematics and operational '
                        'JSON reports in < 400ms.',
                  ],
                  isParagraph: true,
                ),
                const SizedBox(height: 24),
                _buildRequestApiCta(),
              ],
            ),
    );
  }

  Widget _footerColumn(
    String title,
    List<String> items, {
    bool isParagraph = false,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          title,
          style: GoogleFonts.jetBrainsMono(
            fontSize: 10,
            color: AppColors.ink.withValues(alpha: 0.4),
            letterSpacing: 2,
          ),
        ),
        const SizedBox(height: 12),
        if (isParagraph)
          Text(
            items.first,
            style: GoogleFonts.interTight(
              fontSize: 14,
              height: 1.5,
              color: AppColors.ink.withValues(alpha: 0.8),
            ),
          )
        else
          ...items.map(
            (item) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(
                children: [
                  Container(
                    width: 4,
                    height: 4,
                    decoration: BoxDecoration(
                      color: AppColors.ink.withValues(alpha: 0.2),
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    item,
                    style: GoogleFonts.interTight(
                      fontSize: 14,
                      color: AppColors.ink.withValues(alpha: 0.8),
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildRequestApiCta() {
    return MouseRegion(
      cursor: SystemMouseCursors.click,
      child: GestureDetector(
        onTap: () {},
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'Request API Keys',
              style: GoogleFonts.interTight(
                fontSize: 14,
                fontWeight: FontWeight.w500,
                color: AppColors.ink,
                decoration: TextDecoration.underline,
                decorationColor: AppColors.ink.withValues(alpha: 0.2),
                decorationThickness: 1,
              ),
            ),
            const SizedBox(width: 12),
            Icon(
              Icons.arrow_forward,
              size: 16,
              color: AppColors.ink,
            ),
          ],
        ),
      ),
    );
  }
}

/// Paints the subtle topographical dot pattern (24px grid, ink at 8% opacity).
class _TopoDotPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    const spacing = 24.0;
    final paint = Paint()
      ..color = AppColors.ink.withValues(alpha: 0.08)
      ..style = PaintingStyle.fill;
    for (var x = 0.0; x < size.width; x += spacing) {
      for (var y = 0.0; y < size.height; y += spacing) {
        canvas.drawCircle(Offset(x, y), 0.5, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
