package io.github.hosseinzamaninasab.bookworm.beta;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(BookWormNative.class);
        registerPlugin(ComicOcrNative.class);
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (getBridge() == null || getBridge().getWebView() == null) {
                    moveTaskToBack(true);
                    return;
                }
                // Let the reader dismiss its own dialogs/panels first. A normal
                // Android Back from the reader backgrounds the task, retaining it.
                getBridge().getWebView().evaluateJavascript(
                    "(function(){if(typeof window.bookWormNativeBack==='function')return window.bookWormNativeBack();if(history.length>1){history.back();return true;}return false;})()",
                    handled -> { if (!"true".equals(handled)) moveTaskToBack(true); });
            }
        });
    }
}
