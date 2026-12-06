package com.huunhan.panel.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.scaleIn
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ContentPaste
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.SupportAgent
import androidx.compose.material.icons.rounded.VpnKey
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.huunhan.panel.data.model.AdminProfileDto
import com.huunhan.panel.data.model.AppVersionDto
import com.huunhan.panel.data.model.PanelConfigDto
import com.huunhan.panel.data.repository.LicenseErrorCode
import com.huunhan.panel.data.repository.LicenseVerifyResult
import com.huunhan.panel.ui.components.GlassCard
import com.huunhan.panel.ui.components.HuuNhanLogo
import com.huunhan.panel.ui.components.LuxuryBackground
import com.huunhan.panel.ui.components.NeonGradientButton
import com.huunhan.panel.ui.components.StatusPill
import com.huunhan.panel.ui.theme.AmberWarning
import com.huunhan.panel.ui.theme.EmeraldSuccess
import com.huunhan.panel.ui.theme.LocalBrandColors
import com.huunhan.panel.ui.theme.RoseDanger
import com.huunhan.panel.ui.theme.TextPrimary
import com.huunhan.panel.ui.theme.TextSecondary
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun KeyAuthScreen(
    config: PanelConfigDto,
    version: AppVersionDto,
    adminProfile: AdminProfileDto,
    initialBannerMessage: String?,
    onVerifyKey: suspend (String) -> LicenseVerifyResult,
    onBack: () -> Unit,
    onAuthenticated: () -> Unit
) {
    val brand = LocalBrandColors.current
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    val scope = rememberCoroutineScope()

    var keyInput by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var statusMessage by remember { mutableStateOf(initialBannerMessage) }
    var statusColor by remember { mutableStateOf(if (initialBannerMessage != null) RoseDanger else TextSecondary) }
    var showSuccessOverlay by remember { mutableStateOf(false) }
    var showContactDialog by remember { mutableStateOf(false) }

    LuxuryBackground(backgroundUrl = config.backgroundUrl) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 22.dp, vertical = 16.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(
                    onClick = onBack,
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.06f))
                ) {
                    Icon(Icons.Rounded.ArrowBack, contentDescription = "Quay lại", tint = Color.White)
                }
                Spacer(modifier = Modifier.weight(1f))
                StatusPill(label = version.name, color = brand.secondary)
            }

            Spacer(modifier = Modifier.height(22.dp))

            HuuNhanLogo(size = 86.dp, logoUrl = config.logoUrl, animatedGlow = true)

            Spacer(modifier = Modifier.height(16.dp))

            Text(
                text = config.appName.uppercase(),
                color = TextPrimary,
                fontSize = 22.sp,
                fontWeight = FontWeight.ExtraBold,
                letterSpacing = 2.sp
            )

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = "LICENSE AUTHENTICATION",
                color = brand.primary,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 2.8.sp
            )

            Spacer(modifier = Modifier.height(28.dp))

            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                cornerRadius = 24.dp
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text(
                        text = "MÃ KEY BẢN QUYỀN",
                        color = TextSecondary,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.4.sp
                    )
                    Spacer(modifier = Modifier.height(10.dp))

                    OutlinedTextField(
                        value = keyInput,
                        onValueChange = { keyInput = it.uppercase() },
                        placeholder = {
                            Text(
                                "HNP-XXXX-XXXX-XXXX",
                                color = Color.White.copy(alpha = 0.25f),
                                fontFamily = FontFamily.Monospace
                            )
                        },
                        leadingIcon = {
                            Icon(Icons.Rounded.VpnKey, contentDescription = null, tint = brand.primary)
                        },
                        trailingIcon = {
                            IconButton(onClick = {
                                clipboard.getText()?.text?.trim()?.let {
                                    keyInput = it.uppercase()
                                }
                            }) {
                                Icon(
                                    Icons.Rounded.ContentPaste,
                                    contentDescription = "Dán KEY",
                                    tint = TextSecondary
                                )
                            }
                        },
                        singleLine = true,
                        textStyle = androidx.compose.ui.text.TextStyle(
                            color = Color.White,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp,
                            letterSpacing = 1.sp
                        ),
                        shape = RoundedCornerShape(16.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = brand.primary,
                            unfocusedBorderColor = Color.White.copy(alpha = 0.14f),
                            focusedContainerColor = Color(0xAA070712),
                            unfocusedContainerColor = Color(0xAA070712)
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )

                    if (!statusMessage.isNullOrBlank()) {
                        Spacer(modifier = Modifier.height(14.dp))
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(statusColor.copy(alpha = 0.14f))
                                .border(1.dp, statusColor.copy(alpha = 0.4f), RoundedCornerShape(14.dp))
                                .padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = if (statusColor == EmeraldSuccess) Icons.Rounded.CheckCircle else Icons.Rounded.ErrorOutline,
                                contentDescription = null,
                                tint = statusColor,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = statusMessage!!,
                                color = Color.White,
                                fontSize = 12.sp,
                                lineHeight = 17.sp
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(18.dp))

                    NeonGradientButton(
                        text = "XÁC NHẬN KEY",
                        loading = loading,
                        enabled = keyInput.trim().length >= 4,
                        onClick = {
                            scope.launch {
                                loading = true
                                statusMessage = null
                                when (val result = onVerifyKey(keyInput.trim())) {
                                    is LicenseVerifyResult.Success -> {
                                        statusColor = EmeraldSuccess
                                        statusMessage = "KEY hợp lệ! Đang khởi tạo phiên làm việc..."
                                        showSuccessOverlay = true
                                        delay(1100)
                                        onAuthenticated()
                                    }
                                    is LicenseVerifyResult.Error -> {
                                        statusColor = when (result.code) {
                                            LicenseErrorCode.KEY_EXPIRED,
                                            LicenseErrorCode.VERSION_MISMATCH -> AmberWarning
                                            else -> RoseDanger
                                        }
                                        statusMessage = result.message
                                    }
                                }
                                loading = false
                            }
                        }
                    )

                    Spacer(modifier = Modifier.height(12.dp))

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Color.White.copy(alpha = 0.05f))
                            .border(1.dp, Color.White.copy(alpha = 0.1f), RoundedCornerShape(14.dp))
                            .clickable { showContactDialog = true }
                            .padding(vertical = 13.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            Icons.Rounded.SupportAgent,
                            contentDescription = null,
                            tint = brand.secondary,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "LIÊN HỆ ADMIN",
                            color = Color.White,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 0.8.sp
                        )
                    }
                }
            }
        }

        // Animated SUCCESS Overlay
        AnimatedVisibility(
            visible = showSuccessOverlay,
            enter = fadeIn() + scaleIn(initialScale = 0.85f),
            modifier = Modifier.fillMaxSize()
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xD905050A)),
                contentAlignment = Alignment.Center
            ) {
                GlassCard(
                    modifier = Modifier.padding(32.dp),
                    borderColor = EmeraldSuccess.copy(alpha = 0.6f)
                ) {
                    Column(
                        modifier = Modifier.padding(32.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Icon(
                            Icons.Rounded.CheckCircle,
                            contentDescription = "Success",
                            tint = EmeraldSuccess,
                            modifier = Modifier.size(72.dp)
                        )
                        Spacer(modifier = Modifier.height(16.dp))
                        Text(
                            text = "XÁC THỰC THÀNH CÔNG",
                            color = Color.White,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = 1.2.sp,
                            textAlign = TextAlign.Center
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "Phiên đăng nhập đã được mã hóa an toàn",
                            color = TextSecondary,
                            fontSize = 12.sp,
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }
        }

        if (showContactDialog) {
            AlertDialog(
                onDismissRequest = { showContactDialog = false },
                containerColor = Color(0xFF121224),
                title = {
                    Text(
                        text = "Liên hệ ${adminProfile.name}",
                        color = Color.White,
                        fontWeight = FontWeight.Bold
                    )
                },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(adminProfile.bio, color = TextSecondary, fontSize = 13.sp)
                        adminProfile.contactInfo?.let {
                            Text(it, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                        }
                        if (!adminProfile.telegramUrl.isNullOrBlank()) {
                            NeonGradientButton(
                                text = "MỞ TELEGRAM ADMIN",
                                height = 44.dp,
                                onClick = {
                                    context.startActivity(
                                        Intent(Intent.ACTION_VIEW, Uri.parse(adminProfile.telegramUrl))
                                    )
                                }
                            )
                        }
                        if (!adminProfile.facebookUrl.isNullOrBlank()) {
                            NeonGradientButton(
                                text = "MỞ FACEBOOK ADMIN",
                                height = 44.dp,
                                onClick = {
                                    context.startActivity(
                                        Intent(Intent.ACTION_VIEW, Uri.parse(adminProfile.facebookUrl))
                                    )
                                }
                            )
                        }
                    }
                },
                confirmButton = {
                    TextButton(onClick = { showContactDialog = false }) {
                        Text("Đóng", color = brand.primary)
                    }
                }
            )
        }
    }
}
