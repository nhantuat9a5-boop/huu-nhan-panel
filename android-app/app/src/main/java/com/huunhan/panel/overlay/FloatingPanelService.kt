package com.huunhan.panel.overlay

import android.app.ActivityManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.IBinder
import android.util.DisplayMetrics
import android.view.Choreographer
import android.view.Gravity
import android.view.WindowManager
import android.widget.Toast
import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DragHandle
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.VolumeUp
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.ViewCompositionStrategy
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.app.NotificationCompat
import androidx.lifecycle.LifecycleService
import androidx.lifecycle.ViewModelStore
import androidx.lifecycle.ViewModelStoreOwner
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.lifecycle.setViewTreeViewModelStoreOwner
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.savedstate.SavedStateRegistry
import androidx.savedstate.SavedStateRegistryController
import androidx.savedstate.SavedStateRegistryOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner
import coil.compose.AsyncImage
import com.huunhan.panel.HuuNhanApp
import com.huunhan.panel.MainActivity
import com.huunhan.panel.data.model.AdminProfileDto
import com.huunhan.panel.data.model.MusicTrackDto
import com.huunhan.panel.data.model.PanelFeatureDto
import com.huunhan.panel.data.repository.PanelAppState
import com.huunhan.panel.ui.components.HuuNhanLogo
import com.huunhan.panel.ui.theme.EmeraldSuccess
import com.huunhan.panel.ui.theme.HuuNhanPanelTheme
import com.huunhan.panel.ui.theme.LocalBrandColors
import com.huunhan.panel.ui.theme.NeonCyan
import com.huunhan.panel.ui.theme.RoseDanger
import com.huunhan.panel.ui.theme.TextMuted
import com.huunhan.panel.ui.theme.TextSecondary
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

class FloatingPanelService : LifecycleService(), ViewModelStoreOwner, SavedStateRegistryOwner {

    private val store = ViewModelStore()
    private val savedStateRegistryController = SavedStateRegistryController.create(this)

    override val viewModelStore: ViewModelStore
        get() = store

    override val savedStateRegistry: SavedStateRegistry
        get() = savedStateRegistryController.savedStateRegistry

    private lateinit var windowManager: WindowManager
    private var mainOverlayView: ComposeView? = null
    private var mainParams: WindowManager.LayoutParams? = null

    private var hudOverlayView: ComposeView? = null
    private var crosshairOverlayView: ComposeView? = null

    private var exoPlayer: ExoPlayer? = null
    private var loadedTrackUrls: List<String> = emptyList()

    // Preserved state across minimize/expand
    private var isMinimized by mutableStateOf(false)
    private var selectedTab by mutableIntStateOf(0)
    private var panelWidthPx = 900
    private var panelHeightPx = 1180
    private var savedPanelX = 48
    private var savedPanelY = 180
    private var bubbleX = 24
    private var bubbleY = 260

    // Music player reactive state
    private var currentTrackIndex by mutableIntStateOf(0)
    private var isPlaying by mutableStateOf(false)
    private var currentPosMs by mutableLongStateOf(0L)
    private var durationMs by mutableLongStateOf(1L)
    private var playerVolume by mutableFloatStateOf(0.85f)

    // Telemetry state for legitimate HUD features
    private var currentFps by mutableIntStateOf(60)
    private var batteryTempC by mutableFloatStateOf(0f)
    private var ramUsedPercent by mutableIntStateOf(0)
    private var pingMs by mutableLongStateOf(0L)
    private var showFpsHud by mutableStateOf(false)
    private var showTempHud by mutableStateOf(false)
    private var showPingHud by mutableStateOf(false)
    private var showCrosshair by mutableStateOf(false)

    private var frameCount = 0
    private var lastFpsTimeNs = 0L
    private var fpsCallbackActive = false

    private val choreographerCallback = object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
            if (!fpsCallbackActive) return
            if (lastFpsTimeNs == 0L) lastFpsTimeNs = frameTimeNanos
            frameCount++
            val elapsed = frameTimeNanos - lastFpsTimeNs
            if (elapsed >= 1_000_000_000L) {
                currentFps = ((frameCount * 1_000_000_000L) / elapsed).toInt().coerceIn(1, 240)
                frameCount = 0
                lastFpsTimeNs = frameTimeNanos
            }
            Choreographer.getInstance().postFrameCallback(this)
        }
    }

    override fun onCreate() {
        savedStateRegistryController.performAttach()
        savedStateRegistryController.performRestore(null)
        super.onCreate()

        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        initScreenBounds()
        initNotificationAndForeground()
        initExoPlayer()
        attachMainOverlay()

        val repo = HuuNhanApp.instance.repository
        repo.setFloatingRunning(true)

        // Observe revoked license events -> close panel immediately
        lifecycleScope.launch {
            repo.revokedEvents.collect { reason ->
                Toast.makeText(applicationContext, reason, Toast.LENGTH_LONG).show()
                shutdownService()
            }
        }

        // Sync tracks & feature states reactively
        lifecycleScope.launch {
            repo.state.collect { appState ->
                syncMusicPlaylist(appState.musicTracks)
                applyActiveUtilityFeatures(appState)
            }
        }

        // Music progress & device telemetry ticker
        lifecycleScope.launch {
            var tick = 0
            while (isActive) {
                exoPlayer?.let { p ->
                    currentPosMs = p.currentPosition.coerceAtLeast(0L)
                    durationMs = p.duration.coerceAtLeast(1L)
                    isPlaying = p.isPlaying
                    if (p.currentMediaItemIndex >= 0) {
                        currentTrackIndex = p.currentMediaItemIndex
                    }
                }
                if (tick % 3 == 0 && (showTempHud || showFpsHud || showPingHud)) {
                    updateDeviceTelemetry()
                }
                if (tick % 6 == 0 && showPingHud) {
                    launch(Dispatchers.IO) {
                        val ms = repo.pingServerMs()
                        if (ms >= 0) pingMs = ms
                    }
                }
                tick++
                delay(500L)
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        super.onStartCommand(intent, flags, startId)
        if (intent?.action == ACTION_STOP) {
            shutdownService()
            return START_NOT_STICKY
        }
        return START_STICKY
    }

    override fun onBind(intent: Intent): IBinder? {
        super.onBind(intent)
        return null
    }

    private fun initScreenBounds() {
        val metrics = DisplayMetrics()
        @Suppress("DEPRECATION")
        windowManager.defaultDisplay.getMetrics(metrics)
        panelWidthPx = (metrics.widthPixels * 0.88f).roundToInt().coerceIn(720, 1080)
        panelHeightPx = (metrics.heightPixels * 0.58f).roundToInt().coerceIn(920, 1480)
        savedPanelX = ((metrics.widthPixels - panelWidthPx) / 2).coerceAtLeast(16)
        savedPanelY = (metrics.heightPixels * 0.14f).roundToInt()
    }

    private fun initNotificationAndForeground() {
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val channel = NotificationChannel(
            CHANNEL_ID,
            "HỮU NHÂN PANEL Floating Service",
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = "Dịch vụ duy trì Floating Control Panel và trình phát nhạc nền"
        }
        manager.createNotificationChannel(channel)

        val openAppIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val stopIntent = PendingIntent.getService(
            this,
            1,
            Intent(this, FloatingPanelService::class.java).apply { action = ACTION_STOP },
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val notification: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("HỮU NHÂN PANEL đang hoạt động")
            .setContentText("Chạm để mở ứng dụng hoặc nhấn Đóng để tắt Floating Panel")
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setOngoing(true)
            .setContentIntent(openAppIntent)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Đóng Panel", stopIntent)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE or
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun initExoPlayer() {
        exoPlayer = ExoPlayer.Builder(this).build().apply {
            volume = playerVolume
            repeatMode = Player.REPEAT_MODE_ALL
            addListener(object : Player.Listener {
                override fun onIsPlayingChanged(playing: Boolean) {
                    this@FloatingPanelService.isPlaying = playing
                }

                override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                    currentTrackIndex = currentMediaItemIndex
                }
            })
        }
    }

    private fun syncMusicPlaylist(tracks: List<MusicTrackDto>) {
        val urls = tracks.map { it.audioUrl }
        if (urls == loadedTrackUrls) return
        loadedTrackUrls = urls
        val player = exoPlayer ?: return
        val wasPlaying = player.isPlaying
        player.stop()
        player.clearMediaItems()
        if (tracks.isNotEmpty()) {
            tracks.forEach { t ->
                player.addMediaItem(MediaItem.fromUri(t.audioUrl))
            }
            player.prepare()
            if (wasPlaying) player.play()
        }
    }

    private fun attachMainOverlay() {
        val params = WindowManager.LayoutParams(
            panelWidthPx,
            panelHeightPx,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = savedPanelX
            y = savedPanelY
        }
        mainParams = params

        val composeView = ComposeView(this).apply {
            setViewTreeLifecycleOwner(this@FloatingPanelService)
            setViewTreeViewModelStoreOwner(this@FloatingPanelService)
            setViewTreeSavedStateRegistryOwner(this@FloatingPanelService)
            setViewCompositionStrategy(ViewCompositionStrategy.DisposeOnDetachedFromWindow)
            setContent {
                val appState by HuuNhanApp.instance.repository.state.collectAsState()
                HuuNhanPanelTheme(
                    primaryHex = appState.config.primaryColor,
                    secondaryHex = appState.config.secondaryColor
                ) {
                    if (isMinimized) {
                        FloatingBubbleIcon(
                            logoUrl = appState.config.logoUrl,
                            onDrag = { dx, dy -> moveOverlayBy(dx, dy) },
                            onExpand = { toggleMinimize(false) }
                        )
                    } else {
                        FloatingGlassPanelContent(
                            appState = appState,
                            selectedTab = selectedTab,
                            onSelectTab = { selectedTab = it },
                            onDragHeader = { dx, dy -> moveOverlayBy(dx, dy) },
                            onResize = { dw, dh -> resizeOverlayBy(dw, dh) },
                            onMinimize = { toggleMinimize(true) },
                            onClose = { shutdownService() },
                            onToggleFeature = { feature, enabled ->
                                handleFeatureToggle(feature, enabled, appState)
                            },
                            currentTrackIndex = currentTrackIndex,
                            isPlaying = isPlaying,
                            currentPosMs = currentPosMs,
                            durationMs = durationMs,
                            volume = playerVolume,
                            onPlayPause = { togglePlayPause() },
                            onNext = { exoPlayer?.seekToNextMediaItem() },
                            onPrevious = { exoPlayer?.seekToPreviousMediaItem() },
                            onSeek = { ms -> exoPlayer?.seekTo(ms) },
                            onVolumeChange = { v ->
                                playerVolume = v
                                exoPlayer?.volume = v
                            },
                            onSelectTrack = { idx ->
                                exoPlayer?.seekTo(idx, 0L)
                                exoPlayer?.play()
                            },
                            onOpenExternalUrl = { url -> openExternalUrl(url) }
                        )
                    }
                }
            }
        }

        mainOverlayView = composeView
        windowManager.addView(composeView, params)
    }

    private fun moveOverlayBy(dx: Float, dy: Float) {
        val view = mainOverlayView ?: return
        val params = mainParams ?: return
        params.x += dx.roundToInt()
        params.y += dy.roundToInt()
        if (isMinimized) {
            bubbleX = params.x
            bubbleY = params.y
        } else {
            savedPanelX = params.x
            savedPanelY = params.y
        }
        try {
            windowManager.updateViewLayout(view, params)
        } catch (_: Exception) {
        }
    }

    private fun resizeOverlayBy(dw: Float, dh: Float) {
        if (isMinimized) return
        val view = mainOverlayView ?: return
        val params = mainParams ?: return
        val metrics = DisplayMetrics()
        @Suppress("DEPRECATION")
        windowManager.defaultDisplay.getMetrics(metrics)
        val minW = (280 * metrics.density).roundToInt()
        val maxW = (metrics.widthPixels * 0.95f).roundToInt()
        val minH = (320 * metrics.density).roundToInt()
        val maxH = (metrics.heightPixels * 0.80f).roundToInt()

        panelWidthPx = (panelWidthPx + dw.roundToInt()).coerceIn(minW, maxW)
        panelHeightPx = (panelHeightPx + dh.roundToInt()).coerceIn(minH, maxH)
        params.width = panelWidthPx
        params.height = panelHeightPx
        try {
            windowManager.updateViewLayout(view, params)
        } catch (_: Exception) {
        }
    }

    private fun toggleMinimize(minimize: Boolean) {
        val view = mainOverlayView ?: return
        val params = mainParams ?: return
        val density = resources.displayMetrics.density
        isMinimized = minimize
        if (minimize) {
            val sizePx = (64 * density).roundToInt()
            params.width = sizePx
            params.height = sizePx
            params.x = bubbleX
            params.y = bubbleY
            params.flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
        } else {
            params.width = panelWidthPx
            params.height = panelHeightPx
            params.x = savedPanelX
            params.y = savedPanelY
            params.flags = WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
        }
        try {
            windowManager.updateViewLayout(view, params)
        } catch (_: Exception) {
        }
    }

    private fun togglePlayPause() {
        val player = exoPlayer ?: return
        if (player.mediaItemCount == 0) return
        if (player.isPlaying) player.pause() else player.play()
    }

    private fun handleFeatureToggle(feature: PanelFeatureDto, enabled: Boolean, appState: PanelAppState) {
        HuuNhanApp.instance.repository.toggleFeature(feature, enabled)
        if (feature.actionType == "QUICK_LAUNCH_GAME" && enabled) {
            val pkg = appState.license?.version?.packageName
                ?: appState.selectedVersion?.packageName
                ?: "com.dts.freefireth"
            val launchIntent = packageManager.getLaunchIntentForPackage(pkg)
            if (launchIntent != null) {
                launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(launchIntent)
                toggleMinimize(true)
            } else {
                Toast.makeText(
                    applicationContext,
                    "Chưa cài đặt gói $pkg trên thiết bị.",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
    }

    private fun applyActiveUtilityFeatures(appState: PanelAppState) {
        var keepScreenOn = false
        var brightnessBoost = false
        var fpsOn = false
        var tempOn = false
        var pingOn = false
        var crosshairOn = false

        appState.features.forEach { feature ->
            val active = appState.featureStates[feature.id] ?: feature.defaultState
            if (active) {
                when (feature.actionType) {
                    "KEEP_SCREEN_ON" -> keepScreenOn = true
                    "BRIGHTNESS_BOOST" -> brightnessBoost = true
                    "FPS_MONITOR" -> fpsOn = true
                    "DEVICE_TEMP_HUD" -> tempOn = true
                    "NETWORK_PING_HUD" -> pingOn = true
                    "CROSSHAIR_OVERLAY" -> crosshairOn = true
                }
            }
        }

        // Update screen flags on main overlay
        val view = mainOverlayView
        val params = mainParams
        if (view != null && params != null) {
            params.flags = if (keepScreenOn) {
                params.flags or WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
            } else {
                params.flags and WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON.inv()
            }
            params.screenBrightness = if (brightnessBoost) 0.92f else WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
            try {
                windowManager.updateViewLayout(view, params)
            } catch (_: Exception) {
            }
        }

        showFpsHud = fpsOn
        showTempHud = tempOn
        showPingHud = pingOn
        showCrosshair = crosshairOn

        if (fpsOn && !fpsCallbackActive) {
            fpsCallbackActive = true
            lastFpsTimeNs = 0L
            frameCount = 0
            Choreographer.getInstance().postFrameCallback(choreographerCallback)
        } else if (!fpsOn) {
            fpsCallbackActive = false
        }

        syncTelemetryHudOverlay(fpsOn || tempOn || pingOn)
        syncCrosshairOverlay(crosshairOn)
    }

    private fun syncTelemetryHudOverlay(visible: Boolean) {
        if (visible && hudOverlayView == null) {
            val hudParams = WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.TOP or Gravity.END
                x = 24
                y = 90
            }
            val view = ComposeView(this).apply {
                setViewTreeLifecycleOwner(this@FloatingPanelService)
                setViewTreeViewModelStoreOwner(this@FloatingPanelService)
                setViewTreeSavedStateRegistryOwner(this@FloatingPanelService)
                setContent {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xCC090916))
                            .border(1.dp, Color(0x668B5CF6), RoundedCornerShape(12.dp))
                            .padding(horizontal = 10.dp, vertical = 5.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        if (showFpsHud) {
                            Text(
                                text = "FPS $currentFps",
                                color = EmeraldSuccess,
                                fontSize = 11.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        if (showPingHud) {
                            Text(
                                text = "${pingMs}ms",
                                color = NeonCyan,
                                fontSize = 11.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        if (showTempHud) {
                            Text(
                                text = String.format("%.1f°C · RAM %d%%", batteryTempC, ramUsedPercent),
                                color = Color(0xFFC4B5FD),
                                fontSize = 11.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
            hudOverlayView = view
            try {
                windowManager.addView(view, hudParams)
            } catch (_: Exception) {
            }
        } else if (!visible && hudOverlayView != null) {
            try {
                windowManager.removeView(hudOverlayView)
            } catch (_: Exception) {
            }
            hudOverlayView = null
        }
    }

    private fun syncCrosshairOverlay(visible: Boolean) {
        if (visible && crosshairOverlayView == null) {
            val sizePx = (28 * resources.displayMetrics.density).roundToInt()
            val cParams = WindowManager.LayoutParams(
                sizePx,
                sizePx,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.CENTER
            }
            val view = ComposeView(this).apply {
                setViewTreeLifecycleOwner(this@FloatingPanelService)
                setViewTreeViewModelStoreOwner(this@FloatingPanelService)
                setViewTreeSavedStateRegistryOwner(this@FloatingPanelService)
                setContent {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val c = Offset(size.width / 2f, size.height / 2f)
                        drawCircle(color = Color(0xFF22D3EE), radius = 4f, center = c)
                        drawLine(Color(0xCC8B5CF6), Offset(c.x - 18f, c.y), Offset(c.x - 7f, c.y), 3f)
                        drawLine(Color(0xCC8B5CF6), Offset(c.x + 7f, c.y), Offset(c.x + 18f, c.y), 3f)
                        drawLine(Color(0xCC8B5CF6), Offset(c.x, c.y - 18f), Offset(c.x, c.y - 7f), 3f)
                        drawLine(Color(0xCC8B5CF6), Offset(c.x, c.y + 7f), Offset(c.x, c.y + 18f), 3f)
                    }
                }
            }
            crosshairOverlayView = view
            try {
                windowManager.addView(view, cParams)
            } catch (_: Exception) {
            }
        } else if (!visible && crosshairOverlayView != null) {
            try {
                windowManager.removeView(crosshairOverlayView)
            } catch (_: Exception) {
            }
            crosshairOverlayView = null
        }
    }

    private fun updateDeviceTelemetry() {
        val batteryIntent = registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val tempTenths = batteryIntent?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0
        batteryTempC = tempTenths / 10f

        val am = getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val mi = ActivityManager.MemoryInfo()
        am.getMemoryInfo(mi)
        if (mi.totalMem > 0) {
            val used = mi.totalMem - mi.availMem
            ramUsedPercent = ((used * 100) / mi.totalMem).toInt()
        }
    }

    private fun openExternalUrl(url: String) {
        try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
        } catch (_: Exception) {
        }
    }

    private fun shutdownService() {
        fpsCallbackActive = false
        syncTelemetryHudOverlay(false)
        syncCrosshairOverlay(false)
        mainOverlayView?.let {
            try {
                windowManager.removeView(it)
            } catch (_: Exception) {
            }
        }
        mainOverlayView = null
        exoPlayer?.release()
        exoPlayer = null
        HuuNhanApp.instance.repository.setFloatingRunning(false)
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onDestroy() {
        fpsCallbackActive = false
        syncTelemetryHudOverlay(false)
        syncCrosshairOverlay(false)
        mainOverlayView?.let {
            try {
                windowManager.removeView(it)
            } catch (_: Exception) {
            }
        }
        mainOverlayView = null
        exoPlayer?.release()
        exoPlayer = null
        HuuNhanApp.instance.repository.setFloatingRunning(false)
        store.clear()
        super.onDestroy()
    }

    companion object {
        private const val CHANNEL_ID = "huu_nhan_panel_overlay"
        private const val NOTIFICATION_ID = 2026
        const val ACTION_STOP = "com.huunhan.panel.ACTION_STOP_OVERLAY"

        fun start(context: Context) {
            val intent = Intent(context, FloatingPanelService::class.java)
            context.startForegroundService(intent)
        }

        fun stop(context: Context) {
            val intent = Intent(context, FloatingPanelService::class.java)
            context.stopService(intent)
        }
    }
}

@Composable
private fun FloatingBubbleIcon(
    logoUrl: String?,
    onDrag: (Float, Float) -> Unit,
    onExpand: () -> Unit
) {
    val brand = LocalBrandColors.current
    Box(
        modifier = Modifier
            .fillMaxSize()
            .clip(CircleShape)
            .background(
                Brush.radialGradient(
                    listOf(Color(0xEE181432), Color(0xEE090914))
                )
            )
            .border(
                width = 2.dp,
                brush = Brush.linearGradient(listOf(brand.primary, brand.secondary)),
                shape = CircleShape
            )
            .pointerInput(Unit) {
                detectDragGestures { change, dragAmount ->
                    change.consume()
                    onDrag(dragAmount.x, dragAmount.y)
                }
            }
            .clickable(onClick = onExpand),
        contentAlignment = Alignment.Center
    ) {
        HuuNhanLogo(size = 48.dp, logoUrl = logoUrl, animatedGlow = true)
    }
}

@Composable
private fun FloatingGlassPanelContent(
    appState: PanelAppState,
    selectedTab: Int,
    onSelectTab: (Int) -> Unit,
    onDragHeader: (Float, Float) -> Unit,
    onResize: (Float, Float) -> Unit,
    onMinimize: () -> Unit,
    onClose: () -> Unit,
    onToggleFeature: (PanelFeatureDto, Boolean) -> Unit,
    currentTrackIndex: Int,
    isPlaying: Boolean,
    currentPosMs: Long,
    durationMs: Long,
    volume: Float,
    onPlayPause: () -> Unit,
    onNext: () -> Unit,
    onPrevious: () -> Unit,
    onSeek: (Long) -> Unit,
    onVolumeChange: (Float) -> Unit,
    onSelectTrack: (Int) -> Unit,
    onOpenExternalUrl: (String) -> Unit
) {
    val brand = LocalBrandColors.current
    val shape = RoundedCornerShape(24.dp)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .clip(shape)
            .background(Color(0xEB090914))
            .border(
                width = 1.5.dp,
                brush = Brush.linearGradient(
                    listOf(brand.primary.copy(alpha = 0.75f), brand.secondary.copy(alpha = 0.65f))
                ),
                shape = shape
            )
    ) {
        if (!appState.config.panelBackgroundUrl.isNullOrBlank()) {
            AsyncImage(
                model = appState.config.panelBackgroundUrl,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
                alpha = 0.22f
            )
        }

        Column(modifier = Modifier.fillMaxSize()) {
            // Draggable Header
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(
                        Brush.horizontalGradient(
                            listOf(brand.primary.copy(alpha = 0.25f), brand.secondary.copy(alpha = 0.16f))
                        )
                    )
                    .pointerInput(Unit) {
                        detectDragGestures { change, dragAmount ->
                            change.consume()
                            onDragHeader(dragAmount.x, dragAmount.y)
                        }
                    }
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                HuuNhanLogo(size = 34.dp, logoUrl = appState.config.logoUrl, animatedGlow = false)
                Spacer(modifier = Modifier.width(8.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = appState.config.appName.uppercase(),
                        color = Color.White,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = 1.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(6.dp)
                                .clip(CircleShape)
                                .background(EmeraldSuccess)
                        )
                        Spacer(modifier = Modifier.width(5.dp))
                        Text(
                            text = "ACTIVE · ${appState.license?.version?.code ?: "PANEL"}",
                            color = EmeraldSuccess,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }

                // Minimize -> Floating Icon
                IconButton(onClick = onMinimize, modifier = Modifier.size(32.dp)) {
                    Icon(
                        Icons.Rounded.Remove,
                        contentDescription = "Thu nhỏ",
                        tint = Color.White,
                        modifier = Modifier.size(18.dp)
                    )
                }
                Spacer(modifier = Modifier.width(4.dp))
                // Close -> Genuinely stops Service
                IconButton(
                    onClick = onClose,
                    modifier = Modifier
                        .size(32.dp)
                        .clip(CircleShape)
                        .background(RoseDanger.copy(alpha = 0.22f))
                ) {
                    Icon(
                        Icons.Rounded.Close,
                        contentDescription = "Đóng hẳn",
                        tint = Color(0xFFFCA5A5),
                        modifier = Modifier.size(16.dp)
                    )
                }
            }

            // 3 Tabs Bar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp, vertical = 8.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(Color.White.copy(alpha = 0.04f))
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                PanelTabButton("FUNCTIONS", Icons.Rounded.Tune, selectedTab == 0, Modifier.weight(1f)) {
                    onSelectTab(0)
                }
                PanelTabButton("MUSIC", Icons.Rounded.MusicNote, selectedTab == 1, Modifier.weight(1f)) {
                    onSelectTab(1)
                }
                PanelTabButton("ADMIN", Icons.Rounded.Person, selectedTab == 2, Modifier.weight(1f)) {
                    onSelectTab(2)
                }
            }

            // Animated Tab Body
            Box(modifier = Modifier.weight(1f)) {
                AnimatedContent(targetState = selectedTab, label = "panelTabs") { tab ->
                    when (tab) {
                        0 -> FunctionsTabBody(
                            features = appState.features,
                            states = appState.featureStates,
                            onToggle = onToggleFeature
                        )
                        1 -> MusicTabBody(
                            tracks = appState.musicTracks,
                            currentIndex = currentTrackIndex,
                            isPlaying = isPlaying,
                            currentPosMs = currentPosMs,
                            durationMs = durationMs,
                            volume = volume,
                            onPlayPause = onPlayPause,
                            onNext = onNext,
                            onPrevious = onPrevious,
                            onSeek = onSeek,
                            onVolumeChange = onVolumeChange,
                            onSelectTrack = onSelectTrack
                        )
                        else -> AdminProfileTabBody(
                            profile = appState.adminProfile,
                            onOpenUrl = onOpenExternalUrl
                        )
                    }
                }
            }

            // Resize Handle Footer
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color.White.copy(alpha = 0.03f))
                    .padding(horizontal = 12.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Kéo tiêu đề để di chuyển",
                    color = TextMuted,
                    fontSize = 9.sp
                )
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(brand.primary.copy(alpha = 0.22f))
                        .pointerInput(Unit) {
                            detectDragGestures { change, dragAmount ->
                                change.consume()
                                onResize(dragAmount.x, dragAmount.y)
                            }
                        }
                        .padding(horizontal = 8.dp, vertical = 2.dp)
                ) {
                    Icon(
                        Icons.Rounded.DragHandle,
                        contentDescription = "Thay đổi kích thước",
                        tint = Color.White,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun PanelTabButton(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    selected: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val brand = LocalBrandColors.current
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(
                if (selected) Brush.horizontalGradient(listOf(brand.primary, brand.secondary))
                else Brush.horizontalGradient(listOf(Color.Transparent, Color.Transparent))
            )
            .clickable(onClick = onClick)
            .padding(vertical = 8.dp, horizontal = 6.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(icon, contentDescription = null, tint = if (selected) Color.White else TextMuted, modifier = Modifier.size(14.dp))
        Spacer(modifier = Modifier.width(4.dp))
        Text(
            text = label,
            color = if (selected) Color.White else TextMuted,
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold,
            maxLines = 1
        )
    }
}

@Composable
private fun FunctionsTabBody(
    features: List<PanelFeatureDto>,
    states: Map<String, Boolean>,
    onToggle: (PanelFeatureDto, Boolean) -> Unit
) {
    val brand = LocalBrandColors.current
    if (features.isEmpty()) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text("Chưa có chức năng nào từ máy chủ.", color = TextSecondary, fontSize = 12.sp)
        }
        return
    }

    val grouped = features.groupBy { it.category }
    LazyColumn(
        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        grouped.forEach { (category, list) ->
            item(key = "cat_$category") {
                Text(
                    text = category.uppercase(),
                    color = brand.primary,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = 1.4.sp,
                    modifier = Modifier.padding(top = 4.dp, bottom = 2.dp)
                )
            }
            items(list, key = { it.id }) { feat ->
                val checked = states[feat.id] ?: feat.defaultState
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(
                            if (checked) brand.primary.copy(alpha = 0.14f) else Color.White.copy(alpha = 0.04f)
                        )
                        .border(
                            1.dp,
                            if (checked) brand.primary.copy(alpha = 0.45f) else Color.White.copy(alpha = 0.07f),
                            RoundedCornerShape(14.dp)
                        )
                        .padding(horizontal = 10.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(34.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(brand.secondary.copy(alpha = 0.18f)),
                        contentAlignment = Alignment.Center
                    ) {
                        if (!feat.iconUrl.isNullOrBlank()) {
                            AsyncImage(
                                model = feat.iconUrl,
                                contentDescription = null,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                        } else {
                            Icon(Icons.Rounded.Tune, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
                        }
                    }
                    Spacer(modifier = Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = feat.name,
                            color = Color.White,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = feat.description,
                            color = TextSecondary,
                            fontSize = 10.sp,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    Spacer(modifier = Modifier.width(6.dp))
                    Switch(
                        checked = checked,
                        onCheckedChange = { onToggle(feat, it) },
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = Color.White,
                            checkedTrackColor = brand.primary,
                            uncheckedThumbColor = TextMuted,
                            uncheckedTrackColor = Color(0xFF1E1E32)
                        )
                    )
                }
            }
        }
    }
}

@Composable
private fun MusicTabBody(
    tracks: List<MusicTrackDto>,
    currentIndex: Int,
    isPlaying: Boolean,
    currentPosMs: Long,
    durationMs: Long,
    volume: Float,
    onPlayPause: () -> Unit,
    onNext: () -> Unit,
    onPrevious: () -> Unit,
    onSeek: (Long) -> Unit,
    onVolumeChange: (Float) -> Unit,
    onSelectTrack: (Int) -> Unit
) {
    val brand = LocalBrandColors.current
    if (tracks.isEmpty()) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text("ADMIN chưa tải bài hát nào lên kho nhạc.", color = TextSecondary, fontSize = 12.sp)
        }
        return
    }

    val safeIndex = currentIndex.coerceIn(0, tracks.lastIndex)
    val current = tracks[safeIndex]

    fun formatMs(ms: Long): String {
        val sec = (ms / 1000L).coerceAtLeast(0L)
        return String.format("%02d:%02d", sec / 60, sec % 60)
    }

    LazyColumn(
        contentPadding = PaddingValues(12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(Color.White.copy(alpha = 0.05f))
                    .border(1.dp, brand.primary.copy(alpha = 0.35f), RoundedCornerShape(16.dp))
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(54.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(brand.primary.copy(alpha = 0.25f)),
                        contentAlignment = Alignment.Center
                    ) {
                        if (!current.coverUrl.isNullOrBlank()) {
                            AsyncImage(
                                model = current.coverUrl,
                                contentDescription = current.title,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                        } else {
                            Icon(Icons.Rounded.MusicNote, contentDescription = null, tint = Color.White)
                        }
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = current.title,
                            color = Color.White,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = current.artist,
                            color = brand.secondary,
                            fontSize = 11.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                // Seek bar
                val progress = if (durationMs > 0) (currentPosMs.toFloat() / durationMs.toFloat()).coerceIn(0f, 1f) else 0f
                Slider(
                    value = progress,
                    onValueChange = { frac -> onSeek((frac * durationMs).toLong()) },
                    colors = SliderDefaults.colors(
                        thumbColor = Color.White,
                        activeTrackColor = brand.primary,
                        inactiveTrackColor = Color.White.copy(alpha = 0.14f)
                    )
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(formatMs(currentPosMs), color = TextMuted, fontSize = 10.sp, fontFamily = FontFamily.Monospace)
                    Text(formatMs(durationMs), color = TextMuted, fontSize = 10.sp, fontFamily = FontFamily.Monospace)
                }

                // Transport Controls
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceEvenly,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(onClick = onPrevious) {
                        Icon(Icons.Rounded.SkipPrevious, contentDescription = "Bài trước", tint = Color.White)
                    }
                    Box(
                        modifier = Modifier
                            .size(46.dp)
                            .clip(CircleShape)
                            .background(Brush.horizontalGradient(listOf(brand.primary, brand.secondary)))
                            .clickable(onClick = onPlayPause),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                            contentDescription = if (isPlaying) "Tạm dừng" else "Phát",
                            tint = Color.White
                        )
                    }
                    IconButton(onClick = onNext) {
                        Icon(Icons.Rounded.SkipNext, contentDescription = "Bài tiếp theo", tint = Color.White)
                    }
                }

                // Volume Control
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Rounded.VolumeUp, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Slider(
                        value = volume,
                        onValueChange = onVolumeChange,
                        modifier = Modifier.weight(1f),
                        colors = SliderDefaults.colors(
                            thumbColor = brand.secondary,
                            activeTrackColor = brand.secondary,
                            inactiveTrackColor = Color.White.copy(alpha = 0.14f)
                        )
                    )
                }
            }
        }

        item {
            Text(
                text = "DANH SÁCH PHÁT (${tracks.size})",
                color = TextMuted,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 1.2.sp
            )
        }

        itemsIndexed(tracks, key = { _, t -> t.id }) { index, track ->
            val selected = index == safeIndex
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(if (selected) brand.primary.copy(alpha = 0.2f) else Color.White.copy(alpha = 0.03f))
                    .clickable { onSelectTrack(index) }
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "${index + 1}",
                    color = if (selected) brand.primary else TextMuted,
                    fontSize = 11.sp,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.width(22.dp)
                )
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = track.title,
                        color = Color.White,
                        fontSize = 12.sp,
                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = track.artist,
                        color = TextSecondary,
                        fontSize = 10.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

@Composable
private fun AdminProfileTabBody(
    profile: AdminProfileDto,
    onOpenUrl: (String) -> Unit
) {
    val brand = LocalBrandColors.current
    LazyColumn(
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        item {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Box(
                    modifier = Modifier
                        .size(68.dp)
                        .clip(CircleShape)
                        .border(2.dp, brand.primary, CircleShape)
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
                        Icon(Icons.Rounded.Person, contentDescription = null, tint = brand.primary, modifier = Modifier.size(34.dp))
                    }
                }
                Spacer(modifier = Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(profile.name, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.ExtraBold)
                    Spacer(modifier = Modifier.width(4.dp))
                    Icon(Icons.Rounded.VerifiedUser, contentDescription = null, tint = brand.secondary, modifier = Modifier.size(16.dp))
                }
                Text(profile.title, color = brand.primary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                Spacer(modifier = Modifier.height(6.dp))
                Text(profile.bio, color = TextSecondary, fontSize = 11.sp, lineHeight = 16.sp)
                profile.contactInfo?.takeIf { it.isNotBlank() }?.let {
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(it, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                }
            }
        }

        profile.telegramUrl?.takeIf { it.isNotBlank() }?.let { url ->
            item {
                OverlayLinkButton("Telegram Admin", Icons.Rounded.Send, Color(0xFF38BDF8)) {
                    onOpenUrl(url)
                }
            }
        }
        profile.facebookUrl?.takeIf { it.isNotBlank() }?.let { url ->
            item {
                OverlayLinkButton("Facebook Admin", Icons.Rounded.Public, Color(0xFF60A5FA)) {
                    onOpenUrl(url)
                }
            }
        }
        items(profile.customLinks) { link ->
            OverlayLinkButton(link.label, Icons.Rounded.OpenInNew, brand.primary) {
                onOpenUrl(link.url)
            }
        }
    }
}

@Composable
private fun OverlayLinkButton(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    color: Color,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(color.copy(alpha = 0.16f))
            .border(1.dp, color.copy(alpha = 0.4f), RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp, horizontal = 12.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(icon, contentDescription = null, tint = color, modifier = Modifier.size(16.dp))
        Spacer(modifier = Modifier.width(6.dp))
        Text(label, color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
    }
}
