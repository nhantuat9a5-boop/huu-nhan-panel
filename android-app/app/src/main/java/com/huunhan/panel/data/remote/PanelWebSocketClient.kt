package com.huunhan.panel.data.remote

import com.google.gson.Gson
import com.huunhan.panel.data.model.RealtimeWsMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener

class PanelWebSocketClient(
    private val okHttpClient: OkHttpClient,
    private val onEvent: (RealtimeWsMessage) -> Unit
) {
    private val gson = Gson()
    private val scope = CoroutineScope(Dispatchers.IO)
    private var webSocket: WebSocket? = null
    private var reconnectJob: Job? = null
    private var shouldRun = false

    fun connect() {
        if (shouldRun && webSocket != null) return
        shouldRun = true
        openSocket()
    }

    fun disconnect() {
        shouldRun = false
        reconnectJob?.cancel()
        webSocket?.close(1000, "Client closing")
        webSocket = null
    }

    private fun openSocket() {
        if (!shouldRun) return
        val req = Request.Builder().url(ApiClient.buildWebSocketUrl()).build()
        webSocket = okHttpClient.newWebSocket(req, object : WebSocketListener() {
            override fun onMessage(webSocket: WebSocket, text: String) {
                try {
                    val event = gson.fromJson(text, RealtimeWsMessage::class.java)
                    if (event != null) onEvent(event)
                } catch (_: Exception) {
                }
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                this@PanelWebSocketClient.webSocket = null
                scheduleReconnect()
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                this@PanelWebSocketClient.webSocket = null
                scheduleReconnect()
            }
        })
    }

    private fun scheduleReconnect() {
        if (!shouldRun) return
        reconnectJob?.cancel()
        reconnectJob = scope.launch {
            delay(5000L)
            if (shouldRun) openSocket()
        }
    }
}
