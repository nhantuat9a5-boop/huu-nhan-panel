package com.huunhan.panel.ui.theme

import android.graphics.Color as AndroidColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val VoidBlack = Color(0xFF05050A)
val DeepSurface = Color(0xFF0B0B16)
val GlassSurface = Color(0xCC121224)
val GlassBorder = Color(0x26FFFFFF)
val DefaultNeonPurple = Color(0xFF8B5CF6)
val DefaultElectricBlue = Color(0xFF3B82F6)
val NeonCyan = Color(0xFF22D3EE)
val EmeraldSuccess = Color(0xFF10B981)
val AmberWarning = Color(0xFFF59E0B)
val RoseDanger = Color(0xFFEF4444)
val TextPrimary = Color(0xFFF8FAFC)
val TextSecondary = Color(0xFF94A3B8)
val TextMuted = Color(0xFF64748B)

@Immutable
data class BrandAccentColors(
    val primary: Color = DefaultNeonPurple,
    val secondary: Color = DefaultElectricBlue
)

val LocalBrandColors = staticCompositionLocalOf { BrandAccentColors() }

fun parseHexColor(hex: String?, fallback: Color): Color {
    if (hex.isNullOrBlank()) return fallback
    return try {
        Color(AndroidColor.parseColor(hex.trim()))
    } catch (_: Exception) {
        fallback
    }
}

private val LuxuryTypography = Typography(
    displaySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.ExtraBold,
        fontSize = 26.sp,
        letterSpacing = 1.5.sp,
        color = TextPrimary
    ),
    headlineMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 22.sp,
        letterSpacing = 0.5.sp,
        color = TextPrimary
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 18.sp,
        color = TextPrimary
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.sp,
        color = TextPrimary
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 13.sp,
        lineHeight = 19.sp,
        color = TextSecondary
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 11.sp,
        letterSpacing = 1.2.sp,
        color = TextSecondary
    )
)

@Composable
fun HuuNhanPanelTheme(
    primaryHex: String? = null,
    secondaryHex: String? = null,
    content: @Composable () -> Unit
) {
    val primary = parseHexColor(primaryHex, DefaultNeonPurple)
    val secondary = parseHexColor(secondaryHex, DefaultElectricBlue)
    val brand = BrandAccentColors(primary = primary, secondary = secondary)

    val colorScheme = darkColorScheme(
        primary = primary,
        secondary = secondary,
        tertiary = NeonCyan,
        background = VoidBlack,
        surface = DeepSurface,
        surfaceVariant = GlassSurface,
        onPrimary = Color.White,
        onSecondary = Color.White,
        onBackground = TextPrimary,
        onSurface = TextPrimary,
        error = RoseDanger
    )

    CompositionLocalProvider(LocalBrandColors provides brand) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = LuxuryTypography,
            content = content
        )
    }
}
