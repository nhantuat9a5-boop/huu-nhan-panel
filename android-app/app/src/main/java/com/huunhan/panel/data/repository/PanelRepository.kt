package com.huunhan.panel.data.repository

import android.content.Context
import android.os.Build
import com.google.gson.Gson
import com.huunhan.panel.BuildConfig
import com.huunhan.panel.data.local.ServerClock
import com.huunhan.panel.data.local.SessionManager
import com.huunhan.panel.data.model.ActivityEventRequest
import com.huunhan.panel.data.model.AdminProfileDto
import com.huunhan.panel.data.model.AnnouncementDto
import com.huunhan.panel.data.model.ApiErrorBody
import com.huunhan.panel.data.model.AppVersionDto
import com.huunhan.panel.data.model.BoxGroupDto
import com.huunhan.panel.data.model.LicenseInfoDto
import com.huunhan.panel.data.model.MusicTrackDto
import com.huunhan.panel.data.model.PanelConfigDto
import com.huunhan.panel.data.model.PanelFeatureDto
import com.huunhan.panel.data.model.VerifyLicenseRequest
import com.huunhan.panel.data.remote.ApiClient
import com.huunhan.panel.data.remote.PanelWebSocketClient
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.io.IOException

enum class LicenseErrorCode {
    KEY_NOT_FOUND,
    KEY_EXPIRED,
    KEY_LOCKED,
    VERSION_MISMATCH,
    DEVICE_LIMIT_REACHED,
    USER_BANNED,
    NETWORK_ERROR,
    UNKNOWN
}

sealed class LicenseVerifyResult {
    data class Success(val license: LicenseInfoDto, val panelName: String) : LicenseVerifyResult()
    data class Error(val code: LicenseErrorCode, val message: String) : LicenseVerifyResult()
}

data class PanelAppState(
    val config: PanelConfigDto = PanelConfigDto(),
    val versions: List<AppVersionDto> = emptyList(),
    val selectedVersion: AppVersionDto? = null,
    val license: LicenseInfoDto? = null,
    val adminProfile: AdminProfileDto = AdminProfileDto(),
    val features: List<PanelFeatureDto> = emptyList(),
    val featureStates: Map<String, Boolean> = emptyMap(),
    val musicTracks: List<MusicTrackDto> = emptyList(),
    val boxGroups: List<BoxGroupDto> = emptyList(),
    val announcements: List<AnnouncementDto> = emptyList(),
    val serverOnline: Boolean = true,
    val serverLatencyMs: Long = 0L,
    val isFloatingRunning: Boolean = false
)

class PanelRepository(
    private val context: Context,
    val sessionManager: SessionManager
) {
    private val gson = Gson()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val okHttp = ApiClient.createOkHttpClient(sessionManager)
    private val api = ApiClient.createApiService(okHttp)

    private val _state = MutableStateFlow(PanelAppState())
    val state: StateFlow<PanelAppState> = _state.asStateFlow()

    private val _revokedEvents = MutableSharedFlow<String>(extraBufferCapacity = 4)
    val revokedEvents: SharedFlow<String> = _revokedEvents.asSharedFlow()

    private val wsClient = PanelWebSocketClient(okHttp) { event ->
        when (event.type) {
            "CONFIG_UPDATED", "ANNOUNCEMENT_UPDATED" -> {
                scope.launch {
                    if (sessionManager.getToken() != null) {
                        syncPanel()
                    } else {
                        bootstrap()
                    }
                }
            }
            "LICENSE_REVOKED" -> {
                val activeId = sessionManager.getLicenseId()
                if (activeId != null && event.licenseId == activeId) {
                    sessionManager.clearSession()
                    _state.update { it.copy(license = null) }
                    _revokedEvents.tryEmit(event.reason ?: "KEY đã bị ADMIN khóa hoặc thu hồi.")
                }
            }
        }
    }

    fun startRealtime() = wsClient.connect()
    fun stopRealtime() = wsClient.disconnect()

    fun setFloatingRunning(running: Boolean) {
        _state.update { it.copy(isFloatingRunning = running) }
    }

    fun selectVersion(version: AppVersionDto) {
        _state.update { it.copy(selectedVersion = version) }
    }

    suspend fun bootstrap(): Result<Unit> {
        return try {
            val started = System.currentTimeMillis()
            val res = api.getBootstrap()
            val latency = System.currentTimeMillis() - started
            val body = res.body()
            if (res.isSuccessful && body != null && body.success) {
                ServerClock.sync(body.serverEpochMs)
                val savedCode = sessionManager.getSelectedVersionCode()
                val restoredVersion = body.versions.find { it.code == savedCode }
                _state.update {
                    it.copy(
                        config = body.config,
                        versions = body.versions,
                        selectedVersion = it.selectedVersion ?: restoredVersion,
                        adminProfile = body.adminProfile,
                        announcements = body.announcements,
                        serverOnline = true,
                        serverLatencyMs = latency
                    )
                }
                Result.success(Unit)
            } else {
                _state.update { it.copy(serverOnline = false) }
                Result.failure(Exception("Không thể tải cấu hình máy chủ (HTTP ${res.code()})."))
            }
        } catch (e: IOException) {
            _state.update { it.copy(serverOnline = false) }
            Result.failure(Exception("Lỗi kết nối máy chủ. Vui lòng kiểm tra Internet."))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun verifyKey(keyCode: String, version: AppVersionDto): LicenseVerifyResult {
        return try {
            val req = VerifyLicenseRequest(
                keyCode = keyCode.trim().uppercase(),
                versionCode = version.code,
                deviceId = sessionManager.getDeviceId(),
                deviceName = "${Build.MANUFACTURER} ${Build.DEVICE}",
                deviceModel = "${Build.BRAND} ${Build.MODEL}",
                androidVersion = Build.VERSION.RELEASE ?: "Unknown",
                appVersion = BuildConfig.VERSION_NAME
            )
            val res = api.verifyLicense(req)
            if (res.isSuccessful && res.body()?.success == true) {
                val body = res.body()!!
                body.serverEpochMs?.let { ServerClock.sync(it) }
                val license = body.license!!
                val token = body.token!!
                sessionManager.saveSession(token, version.code, license.id, license.keyCode)
                _state.update {
                    it.copy(
                        selectedVersion = version,
                        license = license,
                        adminProfile = body.adminProfile ?: it.adminProfile,
                        serverOnline = true
                    )
                }
                // Pre-sync panel data immediately
                syncPanel()
                startRealtime()
                LicenseVerifyResult.Success(license, body.panelName ?: _state.value.config.appName)
            } else {
                val errBody = try {
                    gson.fromJson(res.errorBody()?.string(), ApiErrorBody::class.java)
                } catch (_: Exception) {
                    null
                }
                val code = when (errBody?.code) {
                    "KEY_NOT_FOUND" -> LicenseErrorCode.KEY_NOT_FOUND
                    "KEY_EXPIRED" -> LicenseErrorCode.KEY_EXPIRED
                    "KEY_LOCKED" -> LicenseErrorCode.KEY_LOCKED
                    "VERSION_MISMATCH" -> LicenseErrorCode.VERSION_MISMATCH
                    "DEVICE_LIMIT_REACHED" -> LicenseErrorCode.DEVICE_LIMIT_REACHED
                    "USER_BANNED" -> LicenseErrorCode.USER_BANNED
                    else -> LicenseErrorCode.UNKNOWN
                }
                LicenseVerifyResult.Error(code, errBody?.message ?: "Xác thực KEY thất bại.")
            }
        } catch (_: IOException) {
            _state.update { it.copy(serverOnline = false) }
            LicenseVerifyResult.Error(
                LicenseErrorCode.NETWORK_ERROR,
                "Lỗi kết nối máy chủ. Không thể xác thực KEY."
            )
        } catch (e: Exception) {
            LicenseVerifyResult.Error(LicenseErrorCode.UNKNOWN, e.message ?: "Lỗi không xác định.")
        }
    }

    suspend fun restoreAndValidateSession(): Boolean {
        if (sessionManager.getToken().isNullOrBlank()) return false
        return try {
            val res = api.getLicenseStatus()
            val body = res.body()
            if (res.isSuccessful && body != null && body.success) {
                ServerClock.sync(body.serverEpochMs)
                val matchedVersion = _state.value.versions.find { it.code == body.license.version.code }
                _state.update {
                    it.copy(
                        license = body.license,
                        selectedVersion = matchedVersion ?: it.selectedVersion,
                        adminProfile = body.adminProfile,
                        serverOnline = true
                    )
                }
                syncPanel()
                startRealtime()
                true
            } else {
                if (res.code() == 401 || res.code() == 403) {
                    sessionManager.clearSession()
                }
                false
            }
        } catch (_: Exception) {
            false
        }
    }

    suspend fun syncPanel(): Result<Unit> {
        return try {
            val started = System.currentTimeMillis()
            val res = api.syncPanel()
            val latency = System.currentTimeMillis() - started
            val body = res.body()
            if (res.isSuccessful && body != null && body.success) {
                ServerClock.sync(body.serverEpochMs)
                val toggleMap = body.features.associate { f ->
                    f.id to sessionManager.getFeatureToggle(f.id, f.defaultState)
                }
                _state.update {
                    it.copy(
                        config = body.config,
                        license = body.license,
                        features = body.features,
                        featureStates = toggleMap,
                        musicTracks = body.musicTracks,
                        adminProfile = body.adminProfile,
                        boxGroups = body.boxGroups,
                        announcements = body.announcements,
                        serverOnline = true,
                        serverLatencyMs = latency
                    )
                }
                Result.success(Unit)
            } else {
                if (res.code() == 401 || res.code() == 403) {
                    val err = try {
                        gson.fromJson(res.errorBody()?.string(), ApiErrorBody::class.java)
                    } catch (_: Exception) {
                        null
                    }
                    sessionManager.clearSession()
                    _state.update { it.copy(license = null) }
                    _revokedEvents.tryEmit(err?.message ?: "Phiên KEY không còn hợp lệ.")
                }
                Result.failure(Exception("Đồng bộ thất bại (HTTP ${res.code()})."))
            }
        } catch (e: IOException) {
            _state.update { it.copy(serverOnline = false) }
            Result.failure(e)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    fun toggleFeature(feature: PanelFeatureDto, enabled: Boolean) {
        sessionManager.setFeatureToggle(feature.id, enabled)
        _state.update { current ->
            val updated = current.featureStates.toMutableMap()
            updated[feature.id] = enabled
            current.copy(featureStates = updated)
        }
        scope.launch {
            try {
                api.sendActivity(
                    ActivityEventRequest(
                        action = "PANEL_FEATURE_TOGGLED",
                        metadata = mapOf(
                            "featureId" to feature.id,
                            "actionType" to feature.actionType,
                            "enabled" to enabled
                        )
                    )
                )
            } catch (_: Exception) {
            }
        }
    }

    suspend fun pingServerMs(): Long {
        return try {
            val started = System.currentTimeMillis()
            val res = api.getHealth()
            val ms = System.currentTimeMillis() - started
            res.body()?.serverEpochMs?.let { ServerClock.sync(it) }
            _state.update { it.copy(serverOnline = res.isSuccessful, serverLatencyMs = ms) }
            ms
        } catch (_: Exception) {
            _state.update { it.copy(serverOnline = false) }
            -1L
        }
    }

    fun logoutSession() {
        stopRealtime()
        sessionManager.clearSession()
        _state.update { it.copy(license = null) }
    }
}
