package expo.modules.smsuserconsent

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.util.Log
import androidx.core.content.ContextCompat
import com.google.android.gms.auth.api.phone.SmsRetriever
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Status
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val TAG = "ExpoSmsUserConsent"
private const val REQUEST_CODE_SMS_CONSENT = 8479

class ExpoSmsUserConsentModule : Module() {

  private var smsReceiver: BroadcastReceiver? = null
  private var registeredContext: Context? = null

  private fun isPlayServicesAvailable(): Boolean {
    val context = appContext.reactContext ?: return false
    return GoogleApiAvailability.getInstance()
      .isGooglePlayServicesAvailable(context) == ConnectionResult.SUCCESS
  }

  private fun unregisterSmsReceiver() {
    val receiver = smsReceiver ?: return
    val context = registeredContext ?: appContext.reactContext
    smsReceiver = null
    registeredContext = null
    if (context != null) {
      try {
        context.unregisterReceiver(receiver)
      } catch (_: IllegalArgumentException) {
        // Already unregistered
      }
    }
  }

  override fun definition() = ModuleDefinition {
    Name("ExpoSmsUserConsent")

    Events("onSmsReceived", "onSmsTimeout")

    AsyncFunction("isAvailableAsync") {
      isPlayServicesAvailable()
    }

    AsyncFunction("startListeningAsync") { promise: Promise ->
      val context = appContext.reactContext
      val activity = appContext.currentActivity
      if (context == null || activity == null || activity.isFinishing || activity.isDestroyed) {
        promise.resolve(false)
        return@AsyncFunction
      }

      if (!isPlayServicesAvailable()) {
        promise.resolve(false)
        return@AsyncFunction
      }

      unregisterSmsReceiver()

      val receiver = object : BroadcastReceiver() {
        override fun onReceive(ctx: Context?, intent: Intent?) {
          if (intent?.action != SmsRetriever.SMS_RETRIEVED_ACTION) return
          val extras = intent.extras ?: return
          @Suppress("DEPRECATION")
          val status = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            extras.getParcelable(SmsRetriever.EXTRA_STATUS, Status::class.java)
          } else {
            extras.getParcelable(SmsRetriever.EXTRA_STATUS)
          } ?: return

          when (status.statusCode) {
            CommonStatusCodes.SUCCESS -> {
              @Suppress("DEPRECATION")
              val consentIntent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                extras.getParcelable(SmsRetriever.EXTRA_CONSENT_INTENT, Intent::class.java)
              } else {
                extras.getParcelable(SmsRetriever.EXTRA_CONSENT_INTENT)
              }
              unregisterSmsReceiver()
              val activeActivity = appContext.currentActivity
              if (consentIntent != null && activeActivity != null && !activeActivity.isFinishing && !activeActivity.isDestroyed) {
                try {
                  activeActivity.startActivityForResult(consentIntent, REQUEST_CODE_SMS_CONSENT)
                } catch (e: Exception) {
                  Log.w(TAG, "Failed to present SMS consent sheet", e)
                }
              }
            }
            CommonStatusCodes.TIMEOUT -> {
              unregisterSmsReceiver()
              sendEvent("onSmsTimeout", emptyMap<String, Any>())
            }
          }
        }
      }

      smsReceiver = receiver
      registeredContext = context
      ContextCompat.registerReceiver(
        context,
        receiver,
        IntentFilter(SmsRetriever.SMS_RETRIEVED_ACTION),
        SmsRetriever.SEND_PERMISSION,
        null,
        ContextCompat.RECEIVER_EXPORTED
      )

      SmsRetriever.getClient(context)
        .startSmsUserConsent(null)
        .addOnSuccessListener {
          promise.resolve(true)
        }
        .addOnFailureListener { e ->
          Log.w(TAG, "startSmsUserConsent failed", e)
          unregisterSmsReceiver()
          promise.resolve(false)
        }
    }

    Function("stopListening") {
      unregisterSmsReceiver()
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != REQUEST_CODE_SMS_CONSENT) return@OnActivityResult
      if (payload.resultCode != Activity.RESULT_OK) return@OnActivityResult
      val message = payload.data?.getStringExtra(SmsRetriever.EXTRA_SMS_MESSAGE)
      if (!message.isNullOrBlank()) {
        sendEvent("onSmsReceived", mapOf("message" to message))
      }
    }

    OnDestroy {
      unregisterSmsReceiver()
    }
  }
}
