package com.huunhan.panel

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.huunhan.panel.overlay.FloatingPanelService
import com.huunhan.panel.ui.screens.KeyAuthScreen
import com.huunhan.panel.ui.screens.LicenseInfoScreen
import com.huunhan.panel.ui.screens.MainHomeScreen
import com.huunhan.panel.ui.screens.SplashScreen
import com.huunhan.panel.ui.screens.VersionSelectScreen
import com.huunhan.panel.ui.theme.HuuNhanPanelTheme
import com.huunhan.panel.ui.theme.TextSecondary
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private enum class AppRoute {
    SPLASH,
    VERSION_SELECT,
    KEY_AUTH,
    LICENSE_INFO,
    MAIN_HOME
}

class MainActivity : ComponentActivity() {

    private var currentRoute by mutableStateOf(AppRoute.SPLASH)
    private var splashError by mutableStateOf<String?>(null)
    private var authBannerMessage by mutableStateOf<String?>(null)
    private var showOverlayPermissionDialog by mutableStateOf(false)
    private var pendingStartOverlayAfterPermission = false

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) {
        launchOverlayIfPermitted()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val repo = HuuNhanApp.instance.repository

        setContent {
            val appState by repo.state.collectAsState()
            val scope = rememberCoroutineScope()

            // Initial bootstrap from server
            LaunchedEffect(Unit) {
                runBootstrap()
            }

            // Handle live license revocation via WebSocket
            LaunchedEffect(Unit) {
                repo.revokedEvents.collect { reason ->
                    authBannerMessage = reason
                    currentRoute = if (appState.selectedVersion != null) {
                        AppRoute.KEY_AUTH
                    } else {
                        AppRoute.VERSION_SELECT
                    }
                }
            }

            HuuNhanPanelTheme(
                primaryHex = appState.config.primaryColor,
                secondaryHex = appState.config.secondaryColor
            ) {
                when (currentRoute) {
                    AppRoute.SPLASH -> SplashScreen(
                        config = appState.config,
                        errorMessage = splashError,
                        onRetry = {
                            scope.launch { runBootstrap() }
                        }
                    )

                    AppRoute.VERSION_SELECT -> VersionSelectScreen(
                        config = appState.config,
                        versions = appState.versions,
                        onSelectVersion = { version ->
                            repo.selectVersion(version)
                            authBannerMessage = null
                            currentRoute = AppRoute.KEY_AUTH
                        }
                    )

                    AppRoute.KEY_AUTH -> {
                        val ver = appState.selectedVersion ?: appState.versions.firstOrNull()
                        if (ver != null) {
                            KeyAuthScreen(
                                config = appState.config,
                                version = ver,
                                adminProfile = appState.adminProfile,
                                initialBannerMessage = authBannerMessage,
                                onVerifyKey = { key -> repo.verifyKey(key, ver) },
                                onBack = { currentRoute = AppRoute.VERSION_SELECT },
                                onAuthenticated = { currentRoute = AppRoute.LICENSE_INFO }
                            )
                        } else {
                            currentRoute = AppRoute.VERSION_SELECT
                        }
                    }

                    AppRoute.LICENSE_INFO -> {
                        val lic = appState.license
                        if (lic != null) {
                            LicenseInfoScreen(
                                config = appState.config,
                                license = lic,
                                adminProfile = appState.adminProfile,
                                onStartFloatingPanel = { requestAndStartFloatingPanel() },
                                onContinueToHome = { currentRoute = AppRoute.MAIN_HOME }
                            )
                        } else {
                            currentRoute = AppRoute.VERSION_SELECT
                        }
                    }

                    AppRoute.MAIN_HOME -> MainHomeScreen(
                        state = appState,
                        onStartPanel = { requestAndStartFloatingPanel() },
                        onStopPanel = { FloatingPanelService.stop(this@MainActivity) },
                        onRefreshSync = {
                            scope.launch { repo.syncPanel() }
                        },
                        onLogout = {
                            FloatingPanelService.stop(this@MainActivity)
                            repo.logoutSession()
                            currentRoute = AppRoute.VERSION_SELECT
                        }
                    )
                }

                if (showOverlayPermissionDialog) {
                    AlertDialog(
                        onDismissRequest = { showOverlayPermissionDialog = false },
                        containerColor = Color(0xFF121224),
                        title = {
                            Text(
                                text = "Cấp quyền hiển thị trên ứng dụng khác",
                                color = Color.White,
                                fontWeight = FontWeight.Bold,
                                fontSize = 17.sp
                            )
                        },
                        text = {
                            Text(
                                text = "Để khởi tạo HỮU NHÂN Floating Panel nổi trên màn hình Android, hãy bật quyền \"Hiển thị trên các ứng dụng khác\" cho ứng dụng này, sau đó quay lại.",
                                color = TextSecondary,
                                fontSize = 13.sp,
                                lineHeight = 19.sp
                            )
                        },
                        confirmButton = {
                            TextButton(onClick = {
                                showOverlayPermissionDialog = false
                                pendingStartOverlayAfterPermission = true
                                val intent = Intent(
                                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                                    Uri.parse("package:$packageName")
                                )
                                startActivity(intent)
                            }) {
                                Text("Mở Cài đặt Overlay", color = Color(0xFF8B5CF6), fontWeight = FontWeight.Bold)
                            }
                        },
                        dismissButton = {
                            TextButton(onClick = { showOverlayPermissionDialog = false }) {
                                Text("Để sau", color = TextSecondary)
                            }
                        }
                    )
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        if (pendingStartOverlayAfterPermission && Settings.canDrawOverlays(this)) {
            pendingStartOverlayAfterPermission = false
            launchOverlayIfPermitted()
        }
    }

    private suspend fun runBootstrap() {
        splashError = null
        val repo = HuuNhanApp.instance.repository
        val res = repo.bootstrap()
        if (res.isSuccess) {
            delay(800L)
            val validSession = repo.restoreAndValidateSession()
            currentRoute = if (validSession) AppRoute.MAIN_HOME else AppRoute.VERSION_SELECT
        } else {
            splashError = res.exceptionOrNull()?.message
                ?: "Không thể kết nối máy chủ HỮU NHÂN PANEL."
        }
    }

    private fun requestAndStartFloatingPanel() {
        if (!Settings.canDrawOverlays(this)) {
            showOverlayPermissionDialog = true
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                return
            }
        }
        launchOverlayIfPermitted()
    }

    private fun launchOverlayIfPermitted() {
        if (Settings.canDrawOverlays(this)) {
            FloatingPanelService.start(this)
            if (currentRoute == AppRoute.LICENSE_INFO) {
                currentRoute = AppRoute.MAIN_HOME
            }
        }
    }
}
