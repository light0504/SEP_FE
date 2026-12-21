package vn.fbus.driver

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import com.facebook.react.bridge.*

class CompanionModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "FBusCompanion"
    private val peer = "vn.fbus.gps"
    private val uri = Uri.parse("content://vn.fbus.gps.companion")
    private fun call(method: String, extras: Bundle? = null): Bundle {
        PeerIdentity.verify(context, peer, "9a1a7f4155a2d96bdfd50e3789ec5776f0c807eefbc35f58273f63ac7a692605")
        return context.contentResolver.call(uri, method, null, extras) ?: error("Không tìm thấy FBus GPS.")
    }
    private fun open() {
        val intent = context.packageManager.getLaunchIntentForPackage(peer) ?: error("Chưa cài FBus GPS.")
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
    }
    @ReactMethod fun connect(openApp: Boolean, promise: Promise) = run(promise) { call("connect"); if (openApp) open(); true }
    @ReactMethod fun state(promise: Promise) = run(promise) {
        val state = call("state")
        Arguments.createMap().apply {
            putBoolean("paired", state.getBoolean("paired")); putString("tripId", state.getString("tripId")); putBoolean("running", state.getBoolean("running"))
        }
    }
    @ReactMethod fun start(tripId: String, code: String, promise: Promise) = run(promise) {
        call("start", Bundle().apply { putString("tripId", tripId); putString("code", code) }); open(); true
    }
    @ReactMethod fun stop(tripId: String, promise: Promise) = run(promise) {
        call("stop", Bundle().apply { putString("tripId", tripId) }); true
    }
    private fun run(promise: Promise, action: () -> Any) {
        try { promise.resolve(action()) } catch (e: Exception) { promise.reject("GPS_COMPANION", e.message, e) }
    }
}
