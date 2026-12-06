package com.huunhan.panel.ui.screens

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.huunhan.panel.data.model.PanelConfigDto
import com.huunhan.panel.ui.components.GlassCard
import com.huunhan.panel.ui.components.HuuNhanLogo
import com.huunhan.panel.ui.components.LuxuryBackground
import com.huunhan.panel.ui.components.NeonGradientButton
import com.huunhan.panel.ui.theme.LocalBrandColors
import com.huunhan.panel.ui.theme.RoseDanger
import com.huunhan.panel.ui.theme.TextMuted
import com.huunhan.panel.ui.theme.TextPrimary
import com.huunhan.panel.ui.theme.TextSecondary

@Composable
fun SplashScreen(
    config: PanelConfigDto,
    errorMessage: String?,
    onRetry: () -> Unit
) {
    val brand = LocalBrandColors.current
    val scale = remember { Animatable(0.72f) }
    val alpha = remember { Animatable(0f) }

    LaunchedEffect(Unit) {
        scale.animateTo(1f, animationSpec = tween(750, easing = FastOutSlowInEasing))
    }
    LaunchedEffect(Unit) {
        alpha.animateTo(1f, animationSpec = tween(650))
    }

    LuxuryBackground(backgroundUrl = config.backgroundUrl) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 32.dp)
                .alpha(alpha.value),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            HuuNhanLogo(
                size = 116.dp,
                logoUrl = config.logoUrl,
                animatedGlow = true,
                modifier = Modifier.scale(scale.value)
            )

            Spacer(modifier = Modifier.height(24.dp))

            Text(
                text = config.appName.uppercase(),
                color = TextPrimary,
                fontSize = 24.sp,
                fontWeight = FontWeight.ExtraBold,
                letterSpacing = 2.4.sp,
                textAlign = TextAlign.Center
            )

            Spacer(modifier = Modifier.height(8.dp))

            Text(
                text = config.subtitle.uppercase(),
                color = brand.primary,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 3.sp,
                textAlign = TextAlign.Center
            )

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = config.appVersionLabel,
                color = TextMuted,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium
            )

            Spacer(modifier = Modifier.height(40.dp))

            if (errorMessage != null) {
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    borderColor = RoseDanger.copy(alpha = 0.5f)
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = errorMessage,
                            color = Color(0xFFFCA5A5),
                            fontSize = 13.sp,
                            textAlign = TextAlign.Center
                        )
                        Spacer(modifier = Modifier.height(14.dp))
                        NeonGradientButton(
                            text = "THỬ KẾT NỐI LẠI",
                            onClick = onRetry,
                            height = 46.dp
                        )
                    }
                }
            } else {
                LinearProgressIndicator(
                    modifier = Modifier
                        .width(190.dp)
                        .height(4.dp)
                        .clip(RoundedCornerShape(99.dp)),
                    color = brand.primary,
                    trackColor = Color.White.copy(alpha = 0.1f)
                )
                Spacer(modifier = Modifier.height(14.dp))
                Text(
                    text = "Đang đồng bộ cấu hình từ máy chủ...",
                    color = TextSecondary,
                    fontSize = 12.sp
                )
            }
        }
    }
}
