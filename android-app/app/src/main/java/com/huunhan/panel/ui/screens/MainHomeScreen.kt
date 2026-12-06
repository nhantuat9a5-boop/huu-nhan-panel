package com.huunhan.panel.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.Dashboard
import androidx.compose.material.icons.rounded.Forum
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Logout
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material.icons.rounded.StopCircle
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.huunhan.panel.data.local.ServerClock
import com.huunhan.panel.data.model.AdminProfileDto
import com.huunhan.panel.data.model.BoxGroupDto
import com.huunhan.panel.data.repository.PanelAppState
import com.huunhan.panel.ui.components.GlassCard
import com.huunhan.panel.ui.components.HuuNhanLogo
import com.huunhan.panel.ui.components.LuxuryBackground
import com.huunhan.panel.ui.components.NeonGradientButton
import com.huunhan.panel.ui.components.StatusPill
import com.huunhan.panel.ui.theme.AmberWarning
import com.huunhan.panel.ui.theme.EmeraldSuccess
import com.huunhan.panel.ui.theme.LocalBrandColors
import com.huunhan.panel.ui.theme.NeonCyan
import com.huunhan.panel.ui.theme.RoseDanger
import com.huunhan.panel.ui.theme.TextMuted
import com.huunhan.panel.ui.theme.TextPrimary
import com.huunhan.panel.ui.theme.TextSecondary
import kotlinx.coroutines.delay

@Composable
fun MainHomeScreen(
    state: PanelAppState,
    onStartPanel: () -> Unit,
    onStopPanel: () -> Unit,
    onRefreshSync: () -> Unit,
    onLogout: () -> Unit
) {
    var selectedTab by remember { mutableIntStateOf(0) }
    val brand = LocalBrandColors.current

    LuxuryBackground(backgroundUrl = state.config.backgroundUrl) {
        Scaffold(
            containerColor = Color.Transparent,
            bottomBar = {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .navigationBarsPadding()
                        .padding(horizontal = 16.dp, vertical = 12.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(24.dp))
                            .background(Color(0xE60D0D1C))
                            .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(24.dp))
                            .padding(horizontal = 8.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceEvenly
                    ) {
                        BottomNavItem(
                            label = "HOME",
                            icon = Icons.Rounded.Home,
                            selected = selectedTab == 0,
                            onClick = { selectedTab = 0 },
                            modifier = Modifier.weight(1f)
                        )
                        BottomNavItem(
                            label = "BOX SYSTEM",
                            icon = Icons.Rounded.Groups,
                            selected = selectedTab == 1,
                            onClick = { selectedTab = 1 },
                            modifier = Modifier.weight(1f)
                        )
                        BottomNavItem(
                            label = "ADMIN PROFILE",
                            icon = Icons.Rounded.Person,
                            selected = selectedTab == 2,
                            onClick = { selectedTab = 2 },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        ) { innerPadding ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
                    .padding(bottom = innerPadding.calculateBottomPadding())
            ) {
                when (selectedTab) {
                    0 -> HomeTabContent(
                        state = state,
                        onStartPanel = onStartPanel,
                        onStopPanel = onStopPanel,
                        onRefreshSync = onRefreshSync,
                        onLogout = onLogout
                    )
                    1 -> BoxSystemTabContent(boxes = state.boxGroups)
                    2 -> AdminProfileTabContent(profile = state.adminProfile)
                }
            }
        }
    }
}

@Composable
private fun BottomNavItem(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalBrandColors.current
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(18.dp))
            .background(
                if (selected) Brush.horizontalGradient(
                    listOf(brand.primary.copy(alpha = 0.30f), brand.secondary.copy(alpha = 0.22f))
                ) else Brush.horizontalGradient(listOf(Color.Transparent, Color.Transparent))
            )
            .clickable(onClick = onClick)
            .padding(vertical = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            tint = if (selected) Color.White else TextMuted,
            modifier = Modifier.size(21.dp)
        )
        Spacer(modifier = Modifier.height(3.dp))
        Text(
            text = label,
            color = if (selected) Color.White else TextMuted,
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 0.6.sp
        )
    }
}

@Composable
private fun HomeTabContent(
    state: PanelAppState,
    onStartPanel: () -> Unit,
    onStopPanel: () -> Unit,
    onRefreshSync: () -> Unit,
    onLogout: () -> Unit
) {
    val brand = LocalBrandColors.current
    val license = state.license
    var remainingSeconds by remember(license?.expiresAt, license?.isPermanent) {
        mutableLongStateOf(
            if (license == null || license.isPermanent) -1L
            else ServerClock.remainingSecondsUntil(license.expiresAt) ?: 0L
        )
    }

    LaunchedEffect(license?.expiresAt, license?.isPermanent) {
        if (license != null && !license.isPermanent) {
            while (true) {
                remainingSeconds = ServerClock.remainingSecondsUntil(license.expiresAt) ?: 0L
                delay(1000L)
            }
        }
    }

    LazyColumn(
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Header Bar
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                HuuNhanLogo(size = 46.dp, logoUrl = state.config.logoUrl, animatedGlow = false)
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = state.config.appName.uppercase(),
                        color = TextPrimary,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = 1.2.sp
                    )
                    Text(
                        text = state.config.homeSubtitle,
                        color = TextSecondary,
                        fontSize = 11.sp,
                        maxLines = 1
                    )
                }
                IconButton(onClick = onRefreshSync) {
                    Icon(Icons.Rounded.Refresh, contentDescription = "Đồng bộ", tint = brand.primary)
                }
                IconButton(onClick = onLogout) {
                    Icon(Icons.Rounded.Logout, contentDescription = "Đổi KEY", tint = TextMuted)
                }
            }
        }

        // Banner + Server Status
        item {
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                cornerRadius = 22.dp,
                borderColor = brand.primary.copy(alpha = 0.4f)
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(145.dp)
                        .background(
                            Brush.linearGradient(
                                listOf(
                                    brand.primary.copy(alpha = 0.35f),
                                    Color(0xFF0E0E24),
                                    brand.secondary.copy(alpha = 0.30f)
                                )
                            )
                        )
                ) {
                    if (!state.config.bannerUrl.isNullOrBlank()) {
                        AsyncImage(
                            model = state.config.bannerUrl,
                            contentDescription = "Banner",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize(),
                            alpha = 0.55f
                        )
                    }
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.verticalGradient(listOf(Color(0x3305050A), Color(0xE6080814)))
                            )
                    )
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(16.dp),
                        verticalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            StatusPill(
                                label = if (state.serverOnline) "SERVER ONLINE · ${state.serverLatencyMs}ms" else "OFFLINE",
                                color = if (state.serverOnline) EmeraldSuccess else RoseDanger
                            )
                            Text(
                                text = state.config.appVersionLabel,
                                color = Color.White.copy(alpha = 0.7f),
                                fontSize = 11.sp,
                                fontFamily = FontFamily.Monospace
                            )
                        }

                        Column {
                            Text(
                                text = state.config.homeTitle,
                                color = Color.White,
                                fontSize = 17.sp,
                                fontWeight = FontWeight.ExtraBold
                            )
                            Text(
                                text = "Phiên bản: ${license?.version?.name ?: state.selectedVersion?.name ?: "-"}",
                                color = brand.secondary,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }

        // License Summary + Floating Panel Launch CTA
        item {
            GlassCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 22.dp) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = "THÔNG TIN KEY BẢN QUYỀN",
                                color = TextMuted,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                letterSpacing = 1.2.sp
                            )
                            Text(
                                text = license?.keyCode ?: "-",
                                color = Color.White,
                                fontSize = 14.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        StatusPill(
                            label = if (license?.isPermanent == true) "PERMANENT" else ServerClock.formatCountdown(remainingSeconds),
                            color = if (license?.isPermanent == true) NeonCyan else EmeraldSuccess
                        )
                    }

                    if (state.isFloatingRunning) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(RoseDanger.copy(alpha = 0.2f))
                                .border(1.dp, RoseDanger.copy(alpha = 0.5f), RoundedCornerShape(16.dp))
                                .clickable(onClick = onStopPanel)
                                .padding(vertical = 15.dp),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Rounded.StopCircle, contentDescription = null, tint = Color.White)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "ĐÓNG FLOATING PANEL",
                                color = Color.White,
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp
                            )
                        }
                    } else {
                        NeonGradientButton(
                            text = "KHỞI ĐỘNG FLOATING PANEL",
                            onClick = onStartPanel,
                            height = 54.dp
                        )
                    }
                }
            }
        }

        // System Notice
        if (state.config.noticeText.isNotBlank()) {
            item {
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    borderColor = brand.secondary.copy(alpha = 0.35f)
                ) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Icon(
                            Icons.Rounded.Campaign,
                            contentDescription = null,
                            tint = brand.secondary,
                            modifier = Modifier.size(22.dp)
                        )
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text(
                                text = "THÔNG BÁO HỆ THỐNG",
                                color = brand.secondary,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                letterSpacing = 1.2.sp
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = state.config.noticeText,
                                color = TextPrimary,
                                fontSize = 13.sp,
                                lineHeight = 19.sp
                            )
                        }
                    }
                }
            }
        }

        // Announcements list
        items(state.announcements, key = { it.id }) { ann ->
            val sevColor = when (ann.severity) {
                "URGENT" -> RoseDanger
                "WARNING" -> AmberWarning
                "SUCCESS" -> EmeraldSuccess
                else -> brand.primary
            }
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                borderColor = sevColor.copy(alpha = 0.35f)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        StatusPill(label = ann.severity, color = sevColor)
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = ann.title,
                            color = Color.White,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(text = ann.content, color = TextSecondary, fontSize = 12.sp)
                }
            }
        }
    }
}

@Composable
private fun BoxSystemTabContent(boxes: List<BoxGroupDto>) {
    val context = LocalContext.current
    val brand = LocalBrandColors.current

    LazyColumn(
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Column {
                Text(
                    text = "BOX SYSTEM",
                    color = TextPrimary,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = 1.4.sp
                )
                Text(
                    text = "Cộng đồng chính thức được quản lý từ máy chủ",
                    color = TextSecondary,
                    fontSize = 12.sp
                )
            }
        }

        if (boxes.isEmpty()) {
            item {
                GlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = "ADMIN chưa thêm BOX nào cho phiên bản này.",
                        color = TextSecondary,
                        fontSize = 13.sp,
                        textAlign = TextAlign.Center,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(28.dp)
                    )
                }
            }
        } else {
            items(boxes, key = { it.id }) { box ->
                GlassCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 22.dp) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(56.dp)
                                    .clip(RoundedCornerShape(16.dp))
                                    .background(brand.primary.copy(alpha = 0.2f)),
                                contentAlignment = Alignment.Center
                            ) {
                                if (!box.avatarUrl.isNullOrBlank()) {
                                    AsyncImage(
                                        model = box.avatarUrl,
                                        contentDescription = box.name,
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier.fillMaxSize()
                                    )
                                } else {
                                    Icon(
                                        Icons.Rounded.Forum,
                                        contentDescription = null,
                                        tint = brand.primary,
                                        modifier = Modifier.size(28.dp)
                                    )
                                }
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = box.name,
                                    color = Color.White,
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = box.versionName,
                                        color = brand.secondary,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    box.memberCountLabel?.let {
                                        Text(text = "• $it", color = TextMuted, fontSize = 11.sp)
                                    }
                                }
                            }
                        }

                        Text(
                            text = box.description,
                            color = TextSecondary,
                            fontSize = 13.sp,
                            lineHeight = 19.sp
                        )

                        NeonGradientButton(
                            text = "THAM GIA BOX",
                            height = 44.dp,
                            onClick = {
                                try {
                                    context.startActivity(
                                        Intent(Intent.ACTION_VIEW, Uri.parse(box.joinUrl))
                                    )
                                } catch (_: Exception) {
                                }
                            }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun AdminProfileTabContent(profile: AdminProfileDto) {
    val context = LocalContext.current
    val brand = LocalBrandColors.current

    LazyColumn(
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 18.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            GlassCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 24.dp) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(130.dp)
                            .background(
                                Brush.linearGradient(
                                    listOf(brand.primary.copy(alpha = 0.45f), brand.secondary.copy(alpha = 0.35f))
                                )
                            )
                    ) {
                        if (!profile.coverUrl.isNullOrBlank()) {
                            AsyncImage(
                                model = profile.coverUrl,
                                contentDescription = null,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                        }
                    }

                    Box(
                        modifier = Modifier
                            .padding(top = 14.dp)
                            .size(86.dp)
                            .clip(CircleShape)
                            .border(2.5.dp, brand.primary, CircleShape)
                            .background(Color(0xFF141428)),
                        contentAlignment = Alignment.Center
                    ) {
                        if (!profile.avatarUrl.isNullOrBlank()) {
                            AsyncImage(
                                model = profile.avatarUrl,
                                contentDescription = profile.name,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                        } else {
                            Icon(
                                Icons.Rounded.Person,
                                contentDescription = null,
                                tint = brand.primary,
                                modifier = Modifier.size(44.dp)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = profile.name,
                            color = Color.White,
                            fontSize = 20.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Icon(
                            Icons.Rounded.VerifiedUser,
                            contentDescription = null,
                            tint = brand.secondary,
                            modifier = Modifier.size(20.dp)
                        )
                    }

                    Text(
                        text = profile.title,
                        color = brand.primary,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold
                    )

                    Text(
                        text = profile.bio,
                        color = TextSecondary,
                        fontSize = 13.sp,
                        lineHeight = 20.sp,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(horizontal = 20.dp, vertical = 14.dp)
                    )

                    profile.contactInfo?.takeIf { it.isNotBlank() }?.let { info ->
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 20.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color.White.copy(alpha = 0.05f))
                                .padding(12.dp)
                        ) {
                            Text(
                                text = info,
                                color = Color.White,
                                fontSize = 12.sp,
                                textAlign = TextAlign.Center,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    }

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(20.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        profile.telegramUrl?.takeIf { it.isNotBlank() }?.let { url ->
                            ContactActionRow("Telegram Chính Chủ", Icons.Rounded.Send, Color(0xFF38BDF8)) {
                                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                            }
                        }
                        profile.facebookUrl?.takeIf { it.isNotBlank() }?.let { url ->
                            ContactActionRow("Facebook Admin", Icons.Rounded.Public, Color(0xFF60A5FA)) {
                                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                            }
                        }
                        profile.customLinks.forEach { link ->
                            ContactActionRow(link.label, Icons.Rounded.OpenInNew, brand.primary) {
                                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(link.url)))
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ContactActionRow(
    label: String,
    icon: ImageVector,
    tint: Color,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(tint.copy(alpha = 0.14f))
            .border(1.dp, tint.copy(alpha = 0.38f), RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center
    ) {
        Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(18.dp))
        Spacer(modifier = Modifier.width(8.dp))
        Text(text = label, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold)
    }
}
