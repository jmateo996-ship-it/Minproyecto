package com.ecodesal.juego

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

/** Puente del juego: guardado en SharedPreferences (sobrevive a limpiar caché del WebView) y compra del juego completo. */
class GameBridge(context: Context, private val store: Store) {
    private val prefs = context.getSharedPreferences("eco_de_sal", Context.MODE_PRIVATE)

    @JavascriptInterface
    fun load(): String = prefs.getString("save", "") ?: ""

    @JavascriptInterface
    fun save(data: String) {
        val clean = if (data.length > 200_000) "" else data // validación de entrada
        prefs.edit().putString("save", clean).apply()
    }

    @JavascriptInterface
    fun storeState(): String = store.stateJson(null)

    @JavascriptInterface
    fun storeBuy() = store.buy()

    @JavascriptInterface
    fun storeRestore() = store.refresh(userAsked = true)
}

class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private lateinit var store: Store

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

        store = Store(this) { json -> if (::web.isInitialized) web.evaluateJavascript("window.G && G.Store && G.Store.onState($json)", null) }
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
            addJavascriptInterface(GameBridge(this@MainActivity, store), "AndroidBridge")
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
        store.refresh() // compras hechas o confirmadas con la app en segundo plano
        hideSystemBars()
    }

    override fun onDestroy() {
        store.close()
        web.destroy()
        super.onDestroy()
    }
}
