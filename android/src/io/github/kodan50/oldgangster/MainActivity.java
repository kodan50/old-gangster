package io.github.kodan50.oldgangster;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.WebView;
import android.widget.FrameLayout;

/* The whole app: the web game, shipped inside the APK, in a full-screen WebView. */
public class MainActivity extends Activity {
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        WebView web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.setBackgroundColor(Color.rgb(13, 34, 42));

        FrameLayout root = new FrameLayout(this);
        root.addView(web);
        /* Keep the table clear of the status bar, navigation bar and any camera cutout. */
        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        } else {
            root.setFitsSystemWindows(true);
        }
        setContentView(root);
        web.loadUrl("file:///android_asset/index.html");
    }

    /* Back leaves the app without throwing away the game in progress. */
    @Override
    public void onBackPressed() {
        moveTaskToBack(true);
    }
}
