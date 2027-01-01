package com.malatinta.juego

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.os.Bundle
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader

/** Puente de guardado: la partida vive en SharedPreferences (sobrevive a limpiar caché del WebView). */
class GameBridge(context: Context) {
    private val prefs = context.getSharedPreferences("eco_de_sal", Context.MODE_PRIVATE)

    @JavascriptInterface
    fun load(): String = prefs.getString("save", "") ?: ""

    private val app = context.applicationContext

    /** Vibración háptica: "ms" o patrón "a,b,c" (validado y acotado). */
    @JavascriptInterface
    fun vibrate(pattern: String) {
        val parts = pattern.split(',').mapNotNull { it.trim().toLongOrNull() }.map { it.coerceIn(0, 300) }.take(8)
        if (parts.isEmpty()) return
        val vib = if (android.os.Build.VERSION.SDK_INT >= 31)
            (app.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as android.os.VibratorManager).defaultVibrator
        else @Suppress("DEPRECATION") (app.getSystemService(Context.VIBRATOR_SERVICE) as android.os.Vibrator)
        if (!vib.hasVibrator()) return
        val effect = if (parts.size == 1) android.os.VibrationEffect.createOneShot(parts[0].coerceAtLeast(1), android.os.VibrationEffect.DEFAULT_AMPLITUDE)
        else android.os.VibrationEffect.createWaveform(longArrayOf(0) + parts.toLongArray(), -1)
        vib.vibrate(effect)
    }

    /** Fotomatón: guarda un JPEG (data URL) en Pictures/MalaTinta. */
    @JavascriptInterface
    fun savePhoto(dataUrl: String): Boolean {
        if (!dataUrl.startsWith("data:image/jpeg;base64,") || dataUrl.length > 15_000_000) return false
        return try {
            val bytes = android.util.Base64.decode(dataUrl.substringAfter(','), android.util.Base64.DEFAULT)
            val values = android.content.ContentValues().apply {
                put(android.provider.MediaStore.Images.Media.DISPLAY_NAME, "malatinta_${System.currentTimeMillis()}.jpg")
                put(android.provider.MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
                if (android.os.Build.VERSION.SDK_INT >= 29) put(android.provider.MediaStore.Images.Media.RELATIVE_PATH, "Pictures/MalaTinta")
            }
            val uri = app.contentResolver.insert(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values) ?: return false
            app.contentResolver.openOutputStream(uri)?.use { it.write(bytes) } ?: return false
            true
        } catch (e: Exception) { false }
    }

    @JavascriptInterface
    fun save(data: String) {
        val clean = if (data.length > 200_000) "" else data // validación de entrada
        prefs.edit().putString("save", clean).apply()
    }
}

class MainActivity : ComponentActivity() {
    private lateinit var web: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (android.os.Build.VERSION.SDK_INT >= 28) {
            window.attributes.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web = WebView(this).apply {
            setBackgroundColor(Color.BLACK)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.setSupportZoom(false)
            isHapticFeedbackEnabled = false
            overScrollMode = WebView.OVER_SCROLL_NEVER
            addJavascriptInterface(GameBridge(this@MainActivity), "AndroidBridge")
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    loader.shouldInterceptRequest(request.url)
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                    request.url.host != "appassets.androidplatform.net" // nada externo
            }
        }
        setContentView(web)
        hideSystemBars()
        web.loadUrl("https://appassets.androidplatform.net/assets/index.html")

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("(window.G && G.backPressed) ? G.backPressed() : false") { r ->
                    if (r != "true") finish()
                }
            }
        })
    }

    private fun hideSystemBars() {
        val c = WindowInsetsControllerCompat(window, window.decorView)
        c.hide(WindowInsetsCompat.Type.systemBars())
        c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemBars()
    }

    override fun onPause() {
        web.evaluateJavascript("window.G && G.onAppPause && G.onAppPause()", null)
        web.onPause(); web.pauseTimers() // ahorro de batería y temperatura
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        web.onResume(); web.resumeTimers()
        hideSystemBars()
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }
}
