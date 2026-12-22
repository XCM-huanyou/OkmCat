package com.okmcat.pet

import android.content.Context
import org.json.JSONObject

data class OkmSkinOption(
    val id: String,
    val emoji: String,
    val name: String,
    val accentHex: Int
)

object OkmPrefs {
    private const val PREF_NAME = "okmcat_prefs"

    // 与桌面端/网页端 BUILTIN_WEB_CATS 完全一致的 8 款内置猫咪(顺序、名称、emoji、主题色)
    val SKINS = listOf(
        OkmSkinOption("ok-hesui", "🧧", "OK贺年", 0xFFE8B64C.toInt()),
        OkmSkinOption("okcat", "💙", "OK蓝猫", 0xFF42A4F4.toInt()),
        OkmSkinOption("okwhite", "🤍", "OK白猫", 0xFF7CC9E8.toInt()),
        OkmSkinOption("okpanda", "🐼", "OK大熊猫", 0xFFA8B0B8.toInt()),
        OkmSkinOption("orange-tabby", "🍊", "OK大橘", 0xFFFFAE42.toInt()),
        OkmSkinOption("calico", "🌸", "OK三花", 0xFFFF88B5.toInt()),
        OkmSkinOption("tuxedo", "🐄", "OK奶牛", 0xFFD8E2F0.toInt()),
        OkmSkinOption("siamese", "🤎", "OK暹罗", 0xFFD4A373.toInt()),
    )

    private fun sp(ctx: Context) = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)

    fun getBreed(ctx: Context): String = sp(ctx).getString("breed", "okcat") ?: "okcat"
    fun setBreed(ctx: Context, v: String) = sp(ctx).edit().putString("breed", v).apply()

    fun getLayout(ctx: Context): String = sp(ctx).getString("layout", "65") ?: "65"
    fun setLayout(ctx: Context, v: String) = sp(ctx).edit().putString("layout", v).apply()

    fun getOrientation(ctx: Context): String = sp(ctx).getString("orientation", "cat") ?: "cat"
    fun setOrientation(ctx: Context, v: String) = sp(ctx).edit().putString("orientation", v).apply()

    fun getScale(ctx: Context): Float = sp(ctx).getFloat("scale", 0.78f).coerceIn(0.35f, 1.40f)
    fun setScale(ctx: Context, v: Float) =
        sp(ctx).edit().putFloat("scale", v.coerceIn(0.35f, 1.40f)).apply()

    fun isShowKeyBubbles(ctx: Context): Boolean = sp(ctx).getBoolean("show_bubbles", true)
    fun setShowKeyBubbles(ctx: Context, v: Boolean) =
        sp(ctx).edit().putBoolean("show_bubbles", v).apply()

    fun isSoundEnabled(ctx: Context): Boolean = sp(ctx).getBoolean("sound_enabled", true)
    fun setSoundEnabled(ctx: Context, v: Boolean) =
        sp(ctx).edit().putBoolean("sound_enabled", v).apply()

    fun isPrivacyGuardEnabled(ctx: Context): Boolean = sp(ctx).getBoolean("privacy_guard", true)
    fun setPrivacyGuardEnabled(ctx: Context, v: Boolean) =
        sp(ctx).edit().putBoolean("privacy_guard", v).apply()

    fun isTouchThroughLocked(ctx: Context): Boolean = sp(ctx).getBoolean("touch_through", false)
    fun setTouchThroughLocked(ctx: Context, v: Boolean) =
        sp(ctx).edit().putBoolean("touch_through", v).apply()

    fun getOverlayX(ctx: Context, defaultX: Int): Int = sp(ctx).getInt("overlay_x", defaultX)
    fun getOverlayY(ctx: Context, defaultY: Int): Int = sp(ctx).getInt("overlay_y", defaultY)
    fun setOverlayPos(ctx: Context, x: Int, y: Int) =
        sp(ctx).edit().putInt("overlay_x", x).putInt("overlay_y", y).apply()

    fun nextBreed(ctx: Context): String {
        val cur = getBreed(ctx)
        val idx = SKINS.indexOfFirst { it.id == cur }
        val next = SKINS[(idx + 1) % SKINS.size].id
        setBreed(ctx, next)
        return next
    }

    fun toJsJson(ctx: Context, privacyActive: Boolean = false): String {
        return JSONObject().apply {
            put("catBreed", getBreed(ctx))
            put("keyboardLayout", getLayout(ctx))
            put("keyboardOrientation", getOrientation(ctx))
            put("showKeyBubbles", isShowKeyBubbles(ctx))
            put("soundEnabled", isSoundEnabled(ctx))
            put("privacyMode", privacyActive && isPrivacyGuardEnabled(ctx))
        }.toString()
    }
}
