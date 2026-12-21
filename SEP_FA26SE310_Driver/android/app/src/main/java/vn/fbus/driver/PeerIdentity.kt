package vn.fbus.driver

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import java.security.MessageDigest

internal object PeerIdentity {
    fun verify(context: Context, name: String, digest: String) {
        val manager = context.packageManager
        @Suppress("DEPRECATION")
        val signatures = if (Build.VERSION.SDK_INT >= 28) {
            manager.getPackageInfo(name, PackageManager.GET_SIGNING_CERTIFICATES).signingInfo?.apkContentsSigners
        } else manager.getPackageInfo(name, PackageManager.GET_SIGNATURES).signatures
        require(signatures?.any { signature ->
            MessageDigest.getInstance("SHA-256").digest(signature.toByteArray()).joinToString("") { "%02x".format(it.toInt() and 255) } == digest
        } == true) { "Chữ ký ứng dụng FBus không hợp lệ." }
    }
}
