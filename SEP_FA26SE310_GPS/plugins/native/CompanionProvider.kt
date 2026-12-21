package vn.fbus.gps

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import expo.modules.taskmanager.TaskService
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

class CompanionProvider : ContentProvider() {
    override fun onCreate() = true
    override fun call(method: String, arg: String?, extras: Bundle?): Bundle {
        val ctx = requireNotNull(context)
        require(callingPackage == "vn.fbus.driver") { "Ứng dụng gọi không hợp lệ." }
        PeerIdentity.verify(ctx, "vn.fbus.driver", "aa7683d03689f862983042cc4082d9ebe0577d50fb602b2ac3fb897b2a774ea9")
        val prefs = ctx.getSharedPreferences("fbus_companion", Context.MODE_PRIVATE)
        when (method) {
            "connect" -> check(prefs.edit().putBoolean("paired", true).commit())
            "state" -> Unit
            "start" -> {
                check(prefs.getBoolean("paired", false)) { "Kết nối FBus GPS trước." }
                val trip = requireNotNull(extras?.getString("tripId")); val code = requireNotNull(extras?.getString("code"))
                require(trip.matches(Regex("[1-9][0-9]*")) && code.matches(Regex("[A-Za-z0-9_-]{16,100}")))
                val previous = prefs.getString("tripId", null)
                if (previous != null && previous != trip) stopNative(ctx)
                check(prefs.edit().putString("tripId", trip).putString("code", code).commit())
            }
            "stop" -> if (extras?.getString("tripId") == prefs.getString("tripId", null)) {
                check(prefs.edit().remove("tripId").remove("code").commit())
                stopNative(ctx)
            }
            else -> error("Thao tác không hợp lệ.")
        }
        return state(ctx).apply { remove("code") }
    }
    companion object {
        const val TASK = "fbus-gps-location-v1"
        fun state(context: Context): Bundle {
            val prefs = context.getSharedPreferences("fbus_companion", Context.MODE_PRIVATE)
            return Bundle().apply {
                putBoolean("paired", prefs.getBoolean("paired", false)); putString("tripId", prefs.getString("tripId", null));
                putString("code", prefs.getString("code", null)); putBoolean("running", TaskService(context).hasRegisteredTask(TASK, context.packageName))
            }
        }
        fun stopNative(context: Context) {
            val done = CountDownLatch(1)
            var failure: Exception? = null
            val stop = Runnable {
                try {
                    val tasks = TaskService(context)
                    if (tasks.hasRegisteredTask(TASK, context.packageName)) tasks.unregisterTask(TASK, context.packageName, null)
                } catch (e: Exception) { failure = e } finally { done.countDown() }
            }
            if (Looper.myLooper() == Looper.getMainLooper()) stop.run() else Handler(Looper.getMainLooper()).post(stop)
            check(done.await(5, TimeUnit.SECONDS)) { "Chưa dừng được GPS." }
            failure?.let { throw it }
        }
    }
    override fun query(uri: Uri, projection: Array<out String>?, selection: String?, selectionArgs: Array<out String>?, sortOrder: String?): Cursor? = null
    override fun getType(uri: Uri): String? = null
    override fun insert(uri: Uri, values: ContentValues?): Uri? = null
    override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?): Int = 0
    override fun update(uri: Uri, values: ContentValues?, selection: String?, selectionArgs: Array<out String>?): Int = 0
}
