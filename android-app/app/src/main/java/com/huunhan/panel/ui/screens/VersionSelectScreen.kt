package com.huunhan.panel.ui.screens

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.SportsEsports
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.huunhan.panel.data.model.AppVersionDto
import com.huunhan.panel.data.model.PanelConfigDto
import com.huunhan.panel.ui.components.GlassCard
import com.huunhan.panel.ui.components.HuuNhanLogo
import com.huunhan.panel.ui.components.LuxuryBackground
import com.huunhan.panel.ui.theme.LocalBrandColors
import com.huunhan.panel.ui.theme.TextPrimary
import com.huunhan.panel.ui.theme.TextSecondary
import com.huunhan.panel.ui.theme.parseHexColor

@Composable
fun VersionSelectScreen(
    config: PanelConfigDto,
    versions: List<AppVersionDto>,
    onSelectVersion: (AppVersionDto) -> Unit
) {
    val brand = LocalBrandColors.current
    val displayVersions = versions.ifEmpty {
        listOf(
            AppVersionDto(
                id = "default-normal",
                code = "FF_NORMAL",
                name = "FREE FIRE THƯỜNG",
                packageName = "com.dts.freefireth",
                description = "Phiên bản tiêu chuẩn ổn định, tối ưu hiển thị và điều khiển mượt mà.",
                accentColor = "#8B5CF6"
            ),
            AppVersionDto(
                id = "default-max",
                code = "FF_MAX",
                name = "FREE FIRE MAX",
                packageName = "com.dts.freefiremax",
                description = "Phiên bản đồ họa Ultra HD với bảng điều khiển nổi cao cấp.",
                accentColor = "#3B82F6"
            ),
            AppVersionDto(
                id = "default-vn",
                code = "FF_VN",
                name = "FREE FIRE VN",
                packageName = "com.dts.freefireth",
                description = "Phiên bản cộng đồng Việt Nam, đồng bộ BOX và sự kiện trực tiếp.",
                accentColor = "#A855F7"
            )
        )
    }

    LuxuryBackground(backgroundUrl = config.backgroundUrl) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding(),
            contentPadding = PaddingValues(horizontal = 20.dp, vertical = 22.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            item {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(bottom = 8.dp)
                ) {
                    HuuNhanLogo(size = 48.dp, logoUrl = config.logoUrl, animatedGlow = false)
                    Spacer(modifier = Modifier.width(12.dp))
                    Column {
                        Text(
                            text = config.appName.uppercase(),
                            color = TextPrimary,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = 1.4.sp
                        )
                        Text(
                            text = "CHỌN PHIÊN BẢN HOẠT ĐỘNG",
                            color = brand.primary,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.8.sp
                        )
                    }
                }
            }

            items(displayVersions, key = { it.code }) { version ->
                VersionCard(version = version, onClick = { onSelectVersion(version) })
            }
        }
    }
}

@Composable
private fun VersionCard(
    version: AppVersionDto,
    onClick: () -> Unit
) {
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(if (pressed) 0.97f else 1f, label = "cardScale")
    val accent = parseHexColor(version.accentColor, LocalBrandColors.current.primary)

    val icon = when (version.code) {
        "FF_MAX" -> Icons.Rounded.AutoAwesome
        "FF_VN" -> Icons.Rounded.Public
        else -> Icons.Rounded.SportsEsports
    }

    GlassCard(
        modifier = Modifier
            .fillMaxWidth()
            .scale(scale)
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                onClick = onClick
            ),
        cornerRadius = 24.dp,
        borderColor = accent.copy(alpha = 0.45f)
    ) {
        Column {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(126.dp)
                    .background(
                        Brush.linearGradient(
                            colors = listOf(
                                accent.copy(alpha = 0.35f),
                                Color(0xFF0E0E1F)
                            )
                        )
                    )
            ) {
                if (!version.coverImageUrl.isNullOrBlank()) {
                    AsyncImage(
                        model = version.coverImageUrl,
                        contentDescription = version.name,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize(),
                        alpha = 0.72f
                    )
                }

                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                colors = listOf(Color.Transparent, Color(0xE60B0B16))
                            )
                        )
                )

                Row(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(accent.copy(alpha = 0.25f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = icon,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(24.dp)
                        )
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = version.name,
                            color = Color.White,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = 0.6.sp
                        )
                        Text(
                            text = version.code,
                            color = accent,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.4.sp
                        )
                    }
                    Icon(
                        imageVector = Icons.Rounded.ChevronRight,
                        contentDescription = null,
                        tint = Color.White.copy(alpha = 0.85f),
                        modifier = Modifier.size(28.dp)
                    )
                }
            }

            Text(
                text = version.description,
                color = TextSecondary,
                fontSize = 13.sp,
                lineHeight = 19.sp,
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp)
            )
        }
    }
}
