package com.huunhan.panel.ui.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.huunhan.panel.ui.theme.DeepSurface
import com.huunhan.panel.ui.theme.LocalBrandColors
import com.huunhan.panel.ui.theme.VoidBlack
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

@Composable
fun LuxuryBackground(
    backgroundUrl: String? = null,
    content: @Composable BoxScope.() -> Unit
) {
    val brand = LocalBrandColors.current
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(VoidBlack)
    ) {
        if (!backgroundUrl.isNullOrBlank()) {
            AsyncImage(
                model = backgroundUrl,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
                alpha = 0.25f
            )
        }
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(brand.primary.copy(alpha = 0.22f), Color.Transparent),
                    center = Offset(size.width * 0.15f, size.height * 0.08f),
                    radius = size.width * 0.85f
                ),
                radius = size.width * 0.85f,
                center = Offset(size.width * 0.15f, size.height * 0.08f)
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(brand.secondary.copy(alpha = 0.18f), Color.Transparent),
                    center = Offset(size.width * 0.88f, size.height * 0.85f),
                    radius = size.width * 0.8f
                ),
                radius = size.width * 0.8f,
                center = Offset(size.width * 0.88f, size.height * 0.85f)
            )
        }
        content()
    }
}

@Composable
fun HuuNhanLogo(
    size: Dp = 76.dp,
    logoUrl: String? = null,
    animatedGlow: Boolean = true,
    modifier: Modifier = Modifier
) {
    val brand = LocalBrandColors.current
    val pulse = if (animatedGlow) {
        val transition = rememberInfiniteTransition(label = "logoGlow")
        val value by transition.animateFloat(
            initialValue = 0.28f,
            targetValue = 0.62f,
            animationSpec = infiniteRepeatable(
                animation = tween(1800, easing = FastOutSlowInEasing),
                repeatMode = RepeatMode.Reverse
            ),
            label = "glowAlpha"
        )
        value
    } else 0.35f

    Box(
        modifier = modifier.size(size),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(brand.primary.copy(alpha = pulse), Color.Transparent),
                    radius = this.size.minDimension * 0.68f
                ),
                radius = this.size.minDimension * 0.68f
            )
        }

        if (!logoUrl.isNullOrBlank()) {
            AsyncImage(
                model = logoUrl,
                contentDescription = "HỮU NHÂN PANEL Logo",
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .size(size * 0.82f)
                    .clip(RoundedCornerShape(18.dp))
                    .border(
                        width = 1.5.dp,
                        brush = Brush.linearGradient(listOf(brand.primary, brand.secondary)),
                        shape = RoundedCornerShape(18.dp)
                    )
            )
        } else {
            Canvas(modifier = Modifier.size(size * 0.86f)) {
                val cx = this.size.width / 2f
                val cy = this.size.height / 2f
                val r = this.size.minDimension * 0.46f
                val hex = Path().apply {
                    for (i in 0 until 6) {
                        val angle = (PI / 3.0 * i) - (PI / 2.0)
                        val x = cx + (r * cos(angle)).toFloat()
                        val y = cy + (r * sin(angle)).toFloat()
                        if (i == 0) moveTo(x, y) else lineTo(x, y)
                    }
                    close()
                }
                drawPath(
                    path = hex,
                    brush = Brush.linearGradient(
                        colors = listOf(Color(0xFF1A1634), DeepSurface)
                    )
                )
                drawPath(
                    path = hex,
                    brush = Brush.linearGradient(listOf(brand.primary, brand.secondary)),
                    style = Stroke(width = this.size.minDimension * 0.045f, join = StrokeJoin.Round)
                )

                // Minimalist H-N monogram
                val strokeW = this.size.minDimension * 0.06f
                val top = cy - r * 0.36f
                val bot = cy + r * 0.36f
                val hLeft = cx - r * 0.42f
                val hRight = cx - r * 0.08f
                val nLeft = cx + r * 0.08f
                val nRight = cx + r * 0.42f

                val hnPath = Path().apply {
                    // H
                    moveTo(hLeft, top); lineTo(hLeft, bot)
                    moveTo(hLeft, cy); lineTo(hRight, cy)
                    moveTo(hRight, top); lineTo(hRight, bot)
                    // N
                    moveTo(nLeft, bot); lineTo(nLeft, top); lineTo(nRight, bot); lineTo(nRight, top)
                }
                drawPath(
                    path = hnPath,
                    brush = Brush.linearGradient(listOf(Color.White, brand.secondary)),
                    style = Stroke(
                        width = strokeW,
                        cap = StrokeCap.Round,
                        join = StrokeJoin.Round
                    )
                )
            }
        }
    }
}

@Composable
fun GlassCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 20.dp,
    borderColor: Color? = null,
    content: @Composable BoxScope.() -> Unit
) {
    val brand = LocalBrandColors.current
    val shape = RoundedCornerShape(cornerRadius)
    Box(
        modifier = modifier
            .clip(shape)
            .background(
                Brush.linearGradient(
                    colors = listOf(
                        Color(0xCC16162A),
                        Color(0xDD0B0B16)
                    )
                )
            )
            .border(
                width = 1.dp,
                brush = if (borderColor != null) {
                    Brush.linearGradient(listOf(borderColor, borderColor.copy(alpha = 0.4f)))
                } else {
                    Brush.linearGradient(
                        listOf(
                            Color.White.copy(alpha = 0.14f),
                            brand.primary.copy(alpha = 0.18f),
                            Color.White.copy(alpha = 0.05f)
                        )
                    )
                },
                shape = shape
            ),
        content = content
    )
}

@Composable
fun NeonGradientButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    height: Dp = 52.dp
) {
    val brand = LocalBrandColors.current
    val shape = RoundedCornerShape(16.dp)
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(shape)
            .background(
                if (enabled) {
                    Brush.horizontalGradient(listOf(brand.primary, brand.secondary))
                } else {
                    Brush.horizontalGradient(listOf(Color(0xFF28283E), Color(0xFF1E1E30)))
                }
            )
            .clickable(enabled = enabled && !loading, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        if (loading) {
            CircularProgressIndicator(
                modifier = Modifier.size(22.dp),
                color = Color.White,
                strokeWidth = 2.5.dp
            )
        } else {
            Text(
                text = text,
                color = Color.White,
                fontWeight = FontWeight.Bold,
                fontSize = 14.sp,
                letterSpacing = 1.sp
            )
        }
    }
}

@Composable
fun StatusPill(
    label: String,
    color: Color,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .clip(CircleShape)
            .background(color.copy(alpha = 0.14f))
            .border(1.dp, color.copy(alpha = 0.45f), CircleShape)
            .padding(horizontal = 10.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(7.dp)
                .clip(CircleShape)
                .background(color)
        )
        Spacer(modifier = Modifier.width(6.dp))
        Text(
            text = label,
            color = color,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 0.6.sp
        )
    }
}
