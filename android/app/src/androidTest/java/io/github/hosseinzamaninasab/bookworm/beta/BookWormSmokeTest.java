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
        assertEquals("io.github.hosseinzamaninasab.bookworm.beta",
                InstrumentationRegistry.getInstrumentation().getTargetContext().getPackageName());
        try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
            waitTrue(scenario,"Boolean(location.origin==='https://localhost' && document.title==='Book Worm' && window.Capacitor?.isNativePlatform() && window.Capacitor.Plugins.BookWormNative && document.querySelector('#welcome-title') && document.querySelector('#install')?.hidden)");
            evaluate(scenario,"window.__bwSmoke=null; (async()=>{try{const p=Capacitor.Plugins.BookWormNative;const info=await p.info();const file=await p.beginExport({filename:'smoke.txt',mimeType:'text/plain',size:3}); const staged=await p.appendExport({token:file.token,offset:0,base64:'YWJj'});await p.cancelExport({token:file.token});const model=await fetch(new URL('./vendor/eng.traineddata',location.href).href);const storage=await import(new URL('./storage.mjs',location.href).href);await storage.put('prefs',{key:'android-smoke',value:'ok'});const stored=await storage.get('prefs','android-smoke');await storage.remove('prefs','android-smoke');const {ocrJob}=await import(new URL('./pdf.mjs',location.href).href);await document.fonts.load('50px Vazirmatn');function pageFor(isFa){return {pageNumber:1,getViewport:({scale})=>({width:980*scale,height:520*scale}),render:({canvasContext:c,viewport:v})=>{const scale=v.width/980;c.fillStyle='#fff';c.fillRect(0,0,v.width,v.height);c.fillStyle='#000';c.font=(50*scale)+'px '+(isFa?'Vazirmatn':'sans-serif');c.textAlign=isFa?'right':'left';c.direction=isFa?'rtl':'ltr';(isFa?['سلام دنیا','این یک کتاب است','مطالعه کتاب']:['HELLO READER','THIS IS A BOOK','READ AND STUDY']).forEach((line,i)=>c.fillText(line,(isFa?900:80)*scale,(140+i*130)*scale));return {promise:Promise.resolve(),cancel(){}};}};}const en=await ocrJob(pageFor(false),()=>{},'en').promise;const fa=await ocrJob(pageFor(true),()=>{},'fa').promise;const words=d=>d.groups.flatMap(g=>g.words.map(w=>w[0])).join(' ');window.__bwSmoke=(info.version==='2.3.0-beta.1' && staged.written===3 && model.ok && isSecureContext && stored.value==='ok' && !navigator.serviceWorker?.controller && /HELLO/i.test(words(en)) && words(fa).includes('سلام'));window.__bwSmokeText=words(en)+' | '+words(fa);}catch(e){window.__bwSmoke=false;window.__bwSmokeError=String(e);}})(); true;");
            waitTrue(scenario,"window.__bwSmoke===true");
        }
    }
}
