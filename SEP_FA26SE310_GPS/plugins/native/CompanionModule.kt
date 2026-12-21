package vn.fbus.gps

import com.facebook.react.bridge.*
import android.content.Context

class CompanionModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "FBusCompanion"
    @ReactMethod fun state(promise: Promise) {
        try { promise.resolve(Arguments.fromBundle(CompanionProvider.state(context))) }
        catch (e: Exception) { promise.reject("GPS_COMPANION", e.message, e) }
    }
    @ReactMethod fun clearTrip(tripId: String, promise: Promise) {
        val prefs = context.getSharedPreferences("fbus_companion", Context.MODE_PRIVATE)
        if (prefs.getString("tripId", null) == tripId) prefs.edit().remove("tripId").remove("code").commit()
        promise.resolve(true)
    }
    @ReactMethod fun returnToDriver(promise: Promise) {
        try {
            PeerIdentity.verify(context, "vn.fbus.driver", "aa7683d03689f862983042cc4082d9ebe0577d50fb602b2ac3fb897b2a774ea9")
            val intent = context.packageManager.getLaunchIntentForPackage("vn.fbus.driver") ?: error("Chưa cài FBus Driver.")
            intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK); context.startActivity(intent); promise.resolve(true)
        } catch (e: Exception) { promise.reject("GPS_COMPANION", e.message, e) }
    }
}
