package io.github.hosseinzamaninasab.bookworm.beta;

import android.os.SystemClock;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class BookWormSmokeTest {
    private String evaluate(ActivityScenario<MainActivity> scenario,String script) throws Exception {
        CountDownLatch done=new CountDownLatch(1);
        AtomicReference<String> result=new AtomicReference<>();
        scenario.onActivity(a->{
            if(a.getBridge()==null || a.getBridge().getWebView()==null){done.countDown();return;}
            a.getBridge().getWebView().evaluateJavascript(script,value->{result.set(value);done.countDown();});
        });
        assertTrue("WebView result timeout",done.await(10,TimeUnit.SECONDS));
        return result.get();
    }
    private void waitTrue(ActivityScenario<MainActivity> scenario,String script) throws Exception {
        long end=SystemClock.elapsedRealtime()+180000;
        String result;
        do {
            result=evaluate(scenario,script);
            if("true".equals(result))return;
            if("window.__bwSmoke===true".equals(script) && "true".equals(evaluate(scenario,"window.__bwSmoke===false")))break;
            SystemClock.sleep(300);
        }while(SystemClock.elapsedRealtime()<end);
        fail("WebView condition did not become true: "+script+" result="+result+" diagnostic="+evaluate(scenario,"JSON.stringify({error:window.__bwSmokeError,text:window.__bwSmokeText})"));
    }
    @Test public void packagedReaderAndExportBridge() throws Exception {
        assertEquals("io.github.hosseinzamaninasab.bookworm.beta.online",
                InstrumentationRegistry.getInstrumentation().getTargetContext().getPackageName());
        try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
            waitTrue(scenario,"Boolean(location.origin==='https://localhost' && document.title==='Book Worm' && window.Capacitor?.isNativePlatform() && window.Capacitor.Plugins.BookWormNative && document.querySelector('#welcome-title') && document.querySelector('#install')?.hidden)");
            String script;
            try(java.io.InputStream in=InstrumentationRegistry.getInstrumentation().getContext().getAssets().open("ocr-smoke.js");
                java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream()){
                byte[] bytes=new byte[8192];int count;
                while((count=in.read(bytes))!=-1)out.write(bytes,0,count);
                script=out.toString("UTF-8");
            }
            evaluate(scenario,script);
            waitTrue(scenario,"window.__bwSmoke===true");
            android.util.Log.i("BookWormPerf",evaluate(scenario,"window.__bwSmokeText"));
        }
    }
}
