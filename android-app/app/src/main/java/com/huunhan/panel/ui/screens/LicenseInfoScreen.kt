package com.huunhan.panel.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AllInclusive
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Timer
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.huunhan.panel.data.local.ServerClock
import com.huunhan.panel.data.model.AdminProfileDto
import com.huunhan.panel.data.model.LicenseInfoDto
import com.huunhan.panel.data.model.PanelConfigDto
import com.huunhan.panel.ui.components.GlassCard
import com.huunhan.panel.ui.components.HuuNhanLogo
import com.huunhan.panel.ui.components.LuxuryBackground
import com.huunhan.panel.ui.components.NeonGradientButton
import com.huunhan.panel.ui.components.StatusPill
import com.huunhan.panel.ui.theme.EmeraldSuccess
import com.huunhan.panel.ui.theme.LocalBrandColors
import com.huunhan.panel.ui.theme.NeonCyan
import com.huunhan.panel.ui.theme.TextMuted
import com.huunhan.panel.ui.theme.TextPrimary
import com.huunhan.panel.ui.theme.TextSecondary
import kotlinx.coroutines.delay
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

private fun formatIsoDate(iso: String?): String {
    if (iso.isNullOrBlank()) return "Vĩnh viễn"
    return try {
        val formatter = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")
            .withZone(ZoneId.systemDefault())
        formatter.format(Instant.parse(iso))
    } catch (_: Exception) {
        iso
    }
}

@Composable
fun LicenseInfoScreen(
    config: PanelConfigDto,
    license: LicenseInfoDto,
    adminProfile: AdminProfileDto,
    onStartFloatingPanel: () -> Unit,
    onContinueToHome: () -> Unit
) {
    val brand = LocalBrandColors.current
    var remainingSeconds by remember(license.expiresAt, license.isPermanent) {
        mutableLongStateOf(
            if (license.isPermanent) -1L
            else ServerClock.remainingSecondsUntil(license.expiresAt) ?: (license.remainingSeconds ?: 0L)
        )
    }

    LaunchedEffect(license.expiresAt, license.isPermanent) {
        if (!license.isPermanent) {
            while (true) {
                remainingSeconds = ServerClock.remainingSecondsUntil(license.expiresAt) ?: 0L
                delay(1000L)
            }
        }
    }

    LuxuryBackground(backgroundUrl = config.backgroundUrl) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 20.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Top Header
            Row(verticalAlignment = Alignment.CenterVertically) {
                HuuNhanLogo(size = 52.dp, logoUrl = config.logoUrl, animatedGlow = false)
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = config.appName.uppercase(),
                        color = TextPrimary,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = 1.4.sp
                    )
                    Text(
                        text = license.version.name,
                        color = brand.secondary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
                StatusPill(
                    label = if (license.isPermanent) "PERMANENT" else license.status,
                    color = if (license.isPermanent) NeonCyan else EmeraldSuccess
                )
            }

            // Countdown Hero Card
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                cornerRadius = 24.dp,
                borderColor = brand.primary.copy(alpha = 0.5f)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(22.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = if (license.isPermanent) Icons.Rounded.AllInclusive else Icons.Rounded.Timer,
                            contentDescription = null,
                            tint = if (license.isPermanent) NeonCyan else brand.primary,
                            modifier = Modifier.size(20.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (license.isPermanent) "BẢN QUYỀN VĨNH VIỄN" else "THỜI GIAN CÒN LẠI (SERVER CLOCK)",
                            color = TextSecondary,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.4.sp
                        )
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    Text(
                        text = if (license.isPermanent) "PERMANENT" else ServerClock.formatCountdown(remainingSeconds),
                        color = if (license.isPermanent) NeonCyan else Color.White,
                        fontSize = 28.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = 1.5.sp
                    )

                    Spacer(modifier = Modifier.height(18.dp))

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(Color.White.copy(alpha = 0.04f))
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        InfoRow("Mã KEY", license.keyCode, isMono = true)
                        InfoRow("Phiên bản", license.version.name)
                        InfoRow("Thời điểm kích hoạt", formatIsoDate(license.activatedAt))
                        InfoRow(
                            "Ngày hết hạn",
                            if (license.isPermanent) "PERMANENT (Không giới hạn)" else formatIsoDate(license.expiresAt)
                        )
                    }
                }
            }

            // Admin Card
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                cornerRadius = 22.dp
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(58.dp)
                            .clip(CircleShape)
                            .background(
                                Brush.linearGradient(listOf(brand.primary, brand.secondary))
                            )
                            .padding(2.dp)
                            .clip(CircleShape)
                            .background(Color(0xFF101022)),
                        contentAlignment = Alignment.Center
                    ) {
                        if (!adminProfile.avatarUrl.isNullOrBlank()) {
                            AsyncImage(
                                model = adminProfile.avatarUrl,
                                contentDescription = adminProfile.name,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                        } else {
                            Icon(
                                Icons.Rounded.Person,
                                contentDescription = null,
                                tint = brand.primary,
                                modifier = Modifier.size(30.dp)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.width(14.dp))

                    Column(modifier = Modifier.weight(1f)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = adminProfile.name,
                                color = Color.White,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Icon(
                                Icons.Rounded.VerifiedUser,
                                contentDescription = null,
                                tint = brand.secondary,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                        Text(
                            text = adminProfile.title,
                            color = brand.primary,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = adminProfile.bio,
                            color = TextSecondary,
                            fontSize = 12.sp,
                            maxLines = 3
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            NeonGradientButton(
                text = "BẮT ĐẦU — KHỞI ĐỘNG PANEL HỮU NHÂN",
                onClick = onStartFloatingPanel,
                height = 56.dp
            )

            TextButton(
                onClick = onContinueToHome,
                modifier = Modifier.align(Alignment.CenterHorizontally)
            ) {
                Text(
                    text = "Vào Trang Chủ Ứng Dụng",
                    color = TextSecondary,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
    }
}

@Composable
private fun InfoRow(label: String, value: String, isMono: Boolean = false) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(text = label, color = TextMuted, fontSize = 12.sp)
        Text(
            text = value,
            color = Color.White,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            fontFamily = if (isMono) FontFamily.Monospace else FontFamily.SansSerif
        )
    }
}
