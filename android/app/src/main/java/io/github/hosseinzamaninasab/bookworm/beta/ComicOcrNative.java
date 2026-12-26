package io.github.hosseinzamaninasab.bookworm.beta;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.SystemClock;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.googlecode.tesseract.android.TessBaseAPI;
import com.googlecode.tesseract.android.ResultIterator;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.atomic.AtomicInteger;

/** Native, on-device OCR. Only a bounded crop crosses the application bridge. */
@CapacitorPlugin(name="ComicOcrNative")
public final class ComicOcrNative extends Plugin {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicInteger generation = new AtomicInteger();
    private TessBaseAPI tess;
    private static final int WORD = TessBaseAPI.PageIteratorLevel.RIL_WORD;
    private static final int MAX_SIDE = 1600;
    private static final int MAX_ENCODED = 8 * 1024 * 1024;
    private void prepare() throws Exception {
        if (tess != null) return;
        File root = new File(getContext().getFilesDir(), "comic-ocr-49");
        File dir = new File(root, "tessdata");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IllegalStateException("Model directory unavailable");
        File model = new File(dir,"eng.traineddata");
        if (!model.isFile()) {
            File tmp = new File(dir,"eng.traineddata.part");
            try(InputStream in = getContext().getAssets().open("public/vendor/eng.traineddata");
                FileOutputStream out = new FileOutputStream(tmp)) {
                byte[] b=new byte[65536]; int n;
                while((n=in.read(b))!=-1) out.write(b,0,n);
            }
            if(!tmp.renameTo(model)) throw new IllegalStateException("Model copy failed");
        }
        TessBaseAPI candidate = new TessBaseAPI();
        if (!candidate.init(root.getAbsolutePath(),"eng",TessBaseAPI.OEM_LSTM_ONLY)) {
            candidate.recycle(); throw new IllegalStateException("Native OCR initialization failed");
        }
        tess = candidate;
    }

    @PluginMethod public void recognize(PluginCall call) {
        String encoded=call.getString("base64");
        Integer psm=call.getInt("psm",6);
        if(encoded==null || encoded.length()>MAX_ENCODED || psm==null || (psm!=6 && psm!=7 && psm!=11)){
            call.reject("Invalid OCR crop");return;
        }
        final int ticket=generation.incrementAndGet();
        worker.execute(()->{
            Bitmap bitmap=null;
            ResultIterator iterator=null;
            try {
                if(ticket!=generation.get()){call.reject("OCR superseded");return;}
                long began=SystemClock.elapsedRealtime();
                byte[] bytes=Base64.decode(encoded,Base64.DEFAULT);
                BitmapFactory.Options options=new BitmapFactory.Options();
                options.inJustDecodeBounds=true;
                BitmapFactory.decodeByteArray(bytes,0,bytes.length,options);
                if(options.outWidth<=0||options.outHeight<=0||options.outWidth>MAX_SIDE||options.outHeight>MAX_SIDE)
                    throw new IllegalArgumentException("Invalid OCR dimensions");
                options.inJustDecodeBounds=false;
                options.inPreferredConfig=Bitmap.Config.ARGB_8888;
                bitmap=BitmapFactory.decodeByteArray(bytes,0,bytes.length,options);
                if(bitmap==null)throw new IllegalArgumentException("Invalid OCR bitmap");
                prepare();
                long ready=SystemClock.elapsedRealtime();
                tess.setPageSegMode(psm);
                tess.setImage(bitmap);
                tess.getUTF8Text(); // Generate the iterator with real OCR words and boxes.
                iterator=tess.getResultIterator();
                JSArray words=new JSArray();
                if(iterator!=null){
                    iterator.begin();
                    do {
                        String value=iterator.getUTF8Text(WORD);
                        int[] box=iterator.getBoundingBox(WORD);
                        float confidence=iterator.confidence(WORD);
                        if(value==null||value.trim().isEmpty()||box==null||box.length!=4)continue;
                        JSObject word=new JSObject();
                        word.put("text",value.trim());word.put("confidence",Math.max(0,Math.min(100,confidence)));
                        word.put("x0",box[0]);word.put("y0",box[1]);word.put("x1",box[2]);word.put("y1",box[3]);
                        words.put(word);
                    }while(iterator.next(WORD));
                }
                if(ticket!=generation.get()){call.reject("OCR superseded");return;}
                JSObject result=new JSObject();
                result.put("words",words);
                result.put("setupMs",ready-began);
                result.put("recognizeMs",SystemClock.elapsedRealtime()-ready);
                call.resolve(result);
            }catch(Exception|LinkageError e){call.reject("Native OCR failed");}
            finally {
                if(iterator!=null)iterator.delete();
                if(tess!=null)tess.clear();
                if(bitmap!=null)bitmap.recycle();
            }
        });
    }
    @PluginMethod public void cancel(PluginCall call){generation.incrementAndGet();call.resolve();}
    @Override protected void handleOnDestroy(){
        generation.incrementAndGet();
        worker.execute(()->{if(tess!=null){tess.recycle();tess=null;}});
        worker.shutdown();
        super.handleOnDestroy();
    }
}
