package com.huunhan.panel.data.local

import android.annotation.SuppressLint
import android.content.Context
import android.content.SharedPreferences
import android.provider.Settings
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import java.security.MessageDigest
import java.util.UUID

class SessionManager(private val context: Context) {

    private val prefs: SharedPreferences by lazy {
        try {
            val masterKey = MasterKey.Builder(context)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                context,
                "hnp_secure_session",
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        } catch (_: Exception) {
            context.getSharedPreferences("hnp_session_fallback", Context.MODE_PRIVATE)
        }
    }

    fun getToken(): String? = prefs.getString(KEY_TOKEN, null)

    fun saveSession(token: String, versionCode: String, licenseId: String, keyCode: String) {
        prefs.edit()
            .putString(KEY_TOKEN, token)
            .putString(KEY_VERSION_CODE, versionCode)
            .putString(KEY_LICENSE_ID, licenseId)
            .putString(KEY_CODE, keyCode)
            .apply()
    }

    fun clearSession() {
        prefs.edit()
            .remove(KEY_TOKEN)
            .remove(KEY_LICENSE_ID)
            .remove(KEY_CODE)
            .apply()
    }

    fun getSelectedVersionCode(): String? = prefs.getString(KEY_VERSION_CODE, null)

    fun getLicenseId(): String? = prefs.getString(KEY_LICENSE_ID, null)

    fun getSavedKeyCode(): String? = prefs.getString(KEY_CODE, null)

    @SuppressLint("HardwareIds")
    fun getDeviceId(): String {
        val existing = prefs.getString(KEY_DEVICE_ID, null)
        if (!existing.isNullOrBlank()) return existing

        val rawId = Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID)
            ?: UUID.randomUUID().toString()
        val hashed = sha256("HNP-DEV-$rawId").take(32)
        prefs.edit().putString(KEY_DEVICE_ID, hashed).apply()
        return hashed
    }

    fun getFeatureToggle(featureId: String, defaultState: Boolean): Boolean {
        return prefs.getBoolean("feat_$featureId", defaultState)
    }

    fun setFeatureToggle(featureId: String, enabled: Boolean) {
        prefs.edit().putBoolean("feat_$featureId", enabled).apply()
    }

    private fun sha256(input: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(input.toByteArray())
        return digest.joinToString("") { "%02x".format(it) }
    }

    companion object {
        private const val KEY_TOKEN = "device_jwt_token"
        private const val KEY_VERSION_CODE = "selected_version_code"
        private const val KEY_LICENSE_ID = "active_license_id"
        private const val KEY_CODE = "active_key_code"
        private const val KEY_DEVICE_ID = "persistent_device_id"
    }
}
