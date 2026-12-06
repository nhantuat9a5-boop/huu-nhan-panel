package com.huunhan.panel.data.local

import android.os.SystemClock
import java.time.Instant
import java.util.concurrent.atomic.AtomicLong

/**
 * Authoritative server-time clock anchored to monotonic SystemClock.elapsedRealtime().
 * Ensures license countdown cannot be spoofed by changing Android system wall-clock time.
 */
object ServerClock {
    private val syncedServerEpochMs = AtomicLong(0L)
    private val syncedElapsedRealtimeMs = AtomicLong(0L)

    fun sync(serverEpochMs: Long) {
        if (serverEpochMs > 0L) {
            syncedServerEpochMs.set(serverEpochMs)
            syncedElapsedRealtimeMs.set(SystemClock.elapsedRealtime())
        }
    }

    fun nowEpochMs(): Long {
        val baseServer = syncedServerEpochMs.get()
        if (baseServer <= 0L) return System.currentTimeMillis()
        val delta = SystemClock.elapsedRealtime() - syncedElapsedRealtimeMs.get()
        return baseServer + delta.coerceAtLeast(0L)
    }

    fun remainingSecondsUntil(expiresAtIso: String?): Long? {
        if (expiresAtIso.isNullOrBlank()) return null
        return try {
            val expMs = Instant.parse(expiresAtIso).toEpochMilli()
            ((expMs - nowEpochMs()) / 1000L).coerceAtLeast(0L)
        } catch (_: Exception) {
            null
        }
    }

    fun formatCountdown(remainingSeconds: Long): String {
        val total = remainingSeconds.coerceAtLeast(0L)
        val days = total / 86400
        val hours = (total % 86400) / 3600
        val minutes = (total % 3600) / 60
        val secs = total % 60
        return if (days > 0) {
            String.format("%02d ngày %02d:%02d:%02d", days, hours, minutes, secs)
        } else {
            String.format("%02d:%02d:%02d", hours, minutes, secs)
        }
    }
}
