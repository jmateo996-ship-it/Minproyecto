package com.ecodesal.juego

import android.app.Activity
import android.content.Context
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClient.BillingResponseCode
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import org.json.JSONObject

/**
 * Compra única «juego_completo» con Google Play. Guarda en local si está comprado para poder jugar sin conexión;
 * Google Play manda: si la compra se reembolsa, se vuelve a la parte gratuita.
 */
class Store(private val activity: Activity, private val notify: (String) -> Unit) {
    private val prefs = activity.getSharedPreferences("store", Context.MODE_PRIVATE)
    @Volatile private var owned = prefs.getBoolean("owned", false)
    @Volatile private var pending = false
    @Volatile private var ready = false
    @Volatile private var price = prefs.getString("price", "") ?: ""

    private val client = BillingClient.newBuilder(activity)
        .setListener { result, purchases ->
            when (result.responseCode) {
                BillingResponseCode.OK -> handle(purchases.orEmpty(), "bought", fullList = false)
                BillingResponseCode.USER_CANCELED -> emit("cancel")
                BillingResponseCode.ITEM_ALREADY_OWNED -> refresh(userAsked = true)
                else -> emit("error")
            }
        }
        .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
        .enableAutoServiceReconnection()
        .build()

    init {
        client.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                ready = result.responseCode == BillingResponseCode.OK
                if (ready) { refresh(); loadProduct { } } else emit(null)
            }
            override fun onBillingServiceDisconnected() { /* reconexión automática */ }
        })
    }

    fun stateJson(event: String?): String = JSONObject()
        .put("owned", owned).put("pending", pending).put("ready", ready).put("price", price)
        .apply { if (event != null) put("event", event) }.toString()

    private fun emit(event: String?) = activity.runOnUiThread { if (!activity.isDestroyed) notify(stateJson(event)) }

    private fun loadProduct(done: (ProductDetails?) -> Unit) {
        val product = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(PRODUCT).setProductType(BillingClient.ProductType.INAPP).build()
        client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(listOf(product)).build()) { result, found ->
            val details = if (result.responseCode == BillingResponseCode.OK) found.productDetailsList.firstOrNull() else null
            details?.oneTimePurchaseOfferDetailsList?.firstOrNull()?.formattedPrice?.let {
                price = it; prefs.edit().putString("price", it).apply(); emit(null)
            }
            done(details)
        }
    }

    fun buy() {
        if (owned) { emit("restored"); return }
        loadProduct { details ->
            val offer = details?.oneTimePurchaseOfferDetailsList?.firstOrNull()
            if (details == null || offer == null) { emit("error"); return@loadProduct }
            val item = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details)
            offer.offerToken?.let { item.setOfferToken(it) }
            val params = BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(item.build())).build()
            activity.runOnUiThread {
                if (activity.isFinishing) return@runOnUiThread
                val code = client.launchBillingFlow(activity, params).responseCode
                if (code == BillingResponseCode.ITEM_ALREADY_OWNED) refresh(userAsked = true)
                else if (code != BillingResponseCode.OK) emit("error")
            }
        }
    }

    /** Pregunta a Google Play qué hay comprado en esta cuenta. */
    fun refresh(userAsked: Boolean = false) {
        val params = QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build()
        client.queryPurchasesAsync(params) { result, purchases ->
            if (result.responseCode == BillingResponseCode.OK) handle(purchases, if (userAsked) "restored" else null, fullList = true)
            else if (userAsked) emit("error")
        }
    }

    private fun handle(purchases: List<Purchase>, event: String?, fullList: Boolean) {
        val mine = purchases.filter { PRODUCT in it.products }
        val bought = mine.firstOrNull { it.purchaseState == Purchase.PurchaseState.PURCHASED }
        val before = owned
        pending = bought == null && mine.any { it.purchaseState == Purchase.PurchaseState.PENDING }
        if (bought != null) owned = true else if (fullList) owned = false
        prefs.edit().putBoolean("owned", owned).apply()
        // sin confirmar en 3 días, Google devuelve el dinero; si falla, se reintenta en el próximo arranque
        if (bought != null && !bought.isAcknowledged) {
            client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(bought.purchaseToken).build()) { }
        }
        emit(when {
            owned && !before -> event ?: "bought"
            pending && event != null -> "pending"
            !owned && event != null -> "none"
            else -> event
        })
    }

    fun close() = client.endConnection()

    private companion object { const val PRODUCT = "juego_completo" }
}
