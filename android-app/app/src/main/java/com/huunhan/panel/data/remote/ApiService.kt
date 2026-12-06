package com.huunhan.panel.data.remote

import com.huunhan.panel.data.model.ActivityEventRequest
import com.huunhan.panel.data.model.BootstrapResponse
import com.huunhan.panel.data.model.HealthResponse
import com.huunhan.panel.data.model.LicenseStatusResponse
import com.huunhan.panel.data.model.PanelSyncResponse
import com.huunhan.panel.data.model.VerifyLicenseRequest
import com.huunhan.panel.data.model.VerifyLicenseResponse
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST

interface ApiService {
    @GET("api/health")
    suspend fun getHealth(): Response<HealthResponse>

    @GET("api/v1/client/bootstrap")
    suspend fun getBootstrap(): Response<BootstrapResponse>

    @POST("api/v1/client/license/verify")
    suspend fun verifyLicense(@Body request: VerifyLicenseRequest): Response<VerifyLicenseResponse>

    @GET("api/v1/client/license/status")
    suspend fun getLicenseStatus(): Response<LicenseStatusResponse>

    @GET("api/v1/client/panel/sync")
    suspend fun syncPanel(): Response<PanelSyncResponse>

    @POST("api/v1/client/activity")
    suspend fun sendActivity(@Body request: ActivityEventRequest): Response<Map<String, Any>>
}
