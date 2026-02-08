import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Spatial OS color palette (matches HTML design).
class AppColors {
  AppColors._();

  static const Color canvas = Color(0xFFF5F5F7); // Apple warm grey
  static const Color ink = Color(0xFF1D1D1F); // Apple off-black
  static const Color grid = Color(0xFFE5E5EA); // Subtle grid line
  static const Color azure = Color(0xFF0071E3); // Timeless Blue
}

/// Flo Spatial OS theme.
class AppTheme {
  AppTheme._();

  static ThemeData get light {
    return ThemeData(
      useMaterial3: true,
      colorScheme: ColorScheme.light(
        surface: AppColors.canvas,
        onSurface: AppColors.ink,
        primary: AppColors.azure,
        onPrimary: Colors.white,
      ),
      scaffoldBackgroundColor: AppColors.canvas,
      textTheme: GoogleFonts.interTightTextTheme().copyWith(
        bodyMedium: GoogleFonts.interTight(
          fontSize: 14,
          fontWeight: FontWeight.w400,
          color: AppColors.ink,
        ),
        labelLarge: GoogleFonts.interTight(
          fontSize: 14,
          fontWeight: FontWeight.w500,
          color: AppColors.ink,
        ),
      ),
    );
  }
}
