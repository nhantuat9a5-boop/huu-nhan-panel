package com.huunhan.panel.data.model

import com.google.gson.annotations.SerializedName

data class PanelConfigDto(
    val appName: String = "HỮU NHÂN PANEL",
    val subtitle: String = "ADVANCED GAMING SYSTEM",
    val appVersionLabel: String = "v1.0.0",
    val logoUrl: String? = null,
    val bannerUrl: String? = null,
    val backgroundUrl: String? = null,
    val panelBackgroundUrl: String? = null,
    val primaryColor: String = "#8B5CF6",
    val secondaryColor: String = "#3B82F6",
    val homeTitle: String = "TRUNG TÂM ĐIỀU KHIỂN CAO CẤP",
    val homeSubtitle: String = "Đồng bộ thời gian thực cùng máy chủ HỮU NHÂN PANEL",
    val noticeText: String = "Hệ thống hoạt động ổn định.",
    val maintenanceMode: Boolean = false,
    val maintenanceMessage: String? = null,
    val updatedAt: String? = null
)

data class AppVersionDto(
    val id: String,
    val code: String,
    val name: String,
    val packageName: String,
    val description: String,
    val iconUrl: String? = null,
    val coverImageUrl: String? = null,
    val accentColor: String = "#8B5CF6",
    val sortOrder: Int = 0
)

data class CustomLinkDto(
    val label: String,
    val url: String,
    val icon: String? = null
)

data class AdminProfileDto(
    val name: String = "HỮU NHÂN",
    val title: String = "Founder & Lead Developer",
    val bio: String = "Hệ thống điều khiển HỮU NHÂN PANEL chính thức.",
    val avatarUrl: String? = null,
    val coverUrl: String? = null,
    val telegramUrl: String? = null,
    val facebookUrl: String? = null,
    val contactInfo: String? = null,
    val customLinks: List<CustomLinkDto> = emptyList()
)

data class AnnouncementDto(
    val id: String,
    val title: String,
    val content: String,
    val severity: String = "INFO",
    val isPinned: Boolean = false,
    val createdAt: String? = null
)

data class BootstrapResponse(
    val success: Boolean,
    val serverTime: String,
    val serverEpochMs: Long,
    val config: PanelConfigDto,
    val versions: List<AppVersionDto>,
    val adminProfile: AdminProfileDto,
    val announcements: List<AnnouncementDto> = emptyList()
)

data class VerifyLicenseRequest(
    val keyCode: String,
    val versionCode: String,
    val deviceId: String,
    val deviceName: String,
    val deviceModel: String,
    val androidVersion: String,
    val appVersion: String
)

data class LicenseVersionInfo(
    val id: String,
    val code: String,
    val name: String,
    val packageName: String
)

data class LicenseInfoDto(
    val id: String,
    val keyCode: String,
    val label: String? = null,
    val status: String,
    val durationType: String,
    val isPermanent: Boolean = false,
    val activatedAt: String? = null,
    val expiresAt: String? = null,
    val remainingSeconds: Long? = null,
    val version: LicenseVersionInfo
)

data class VerifyLicenseResponse(
    val success: Boolean,
    val code: String,
    val message: String,
    val token: String? = null,
    val serverTime: String? = null,
    val serverEpochMs: Long? = null,
    val license: LicenseInfoDto? = null,
    val panelName: String? = null,
    val adminProfile: AdminProfileDto? = null,
    val lockedReason: String? = null
)

data class LicenseStatusResponse(
    val success: Boolean,
    val serverTime: String,
    val serverEpochMs: Long,
    val panelName: String,
    val license: LicenseInfoDto,
    val adminProfile: AdminProfileDto
)

data class PanelFeatureDto(
    val id: String,
    val name: String,
    val description: String,
    val category: String,
    val actionType: String,
    val iconUrl: String? = null,
    val defaultState: Boolean = false,
    val sortOrder: Int = 0
)

data class MusicTrackDto(
    val id: String,
    val title: String,
    val artist: String,
    val description: String? = null,
    val audioUrl: String,
    val coverUrl: String? = null,
    val durationSeconds: Int = 0,
    val sortOrder: Int = 0
)

data class BoxGroupDto(
    val id: String,
    val name: String,
    val description: String,
    val avatarUrl: String? = null,
    val joinUrl: String,
    val versionName: String = "TẤT CẢ PHIÊN BẢN",
    val versionCode: String = "ALL",
    val memberCountLabel: String? = null,
    val sortOrder: Int = 0
)

data class PanelSyncResponse(
    val success: Boolean,
    val serverTime: String,
    val serverEpochMs: Long,
    val config: PanelConfigDto,
    val license: LicenseInfoDto,
    val features: List<PanelFeatureDto>,
    val musicTracks: List<MusicTrackDto>,
    val adminProfile: AdminProfileDto,
    val boxGroups: List<BoxGroupDto>,
    val announcements: List<AnnouncementDto>
)

data class ApiErrorBody(
    val success: Boolean = false,
    val code: String = "UNKNOWN_ERROR",
    val message: String = "Đã xảy ra lỗi không xác định.",
    val lockedReason: String? = null
)

data class ActivityEventRequest(
    val action: String,
    val metadata: Map<String, Any> = emptyMap()
)

data class RealtimeWsMessage(
    val type: String,
    val scope: String? = null,
    val licenseId: String? = null,
    val reason: String? = null,
    val timestamp: String? = null
)

data class HealthResponse(
    val success: Boolean,
    val status: String,
    val serverEpochMs: Long
)
