package com.huunhan.panel

import android.app.Application
import com.huunhan.panel.data.local.SessionManager
import com.huunhan.panel.data.repository.PanelRepository

class HuuNhanApp : Application() {
    lateinit var sessionManager: SessionManager
        private set

    lateinit var repository: PanelRepository
        private set

    override fun onCreate() {
        super.onCreate()
        instance = this
        sessionManager = SessionManager(applicationContext)
        repository = PanelRepository(applicationContext, sessionManager)
    }

    companion object {
        @Volatile
        lateinit var instance: HuuNhanApp
            private set
    }
}
