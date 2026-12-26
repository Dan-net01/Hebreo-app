package app.alef.study;
import android.app.*;
import android.app.job.*;
import android.content.*;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.util.*;
public class Main extends Activity {
 WebView web;Button status;boolean busy;
 static final String HOME="https://appassets.androidplatform.net/index.html";
 int attempts;
 final Runnable inspect=new Runnable(){public void run(){
  web.evaluateJavascript("document.body.innerText.includes('Mis barajas')",value->{
   if("true".equals(value)){android.util.Log.i("AlefTest","Mis barajas");}
   else if(!isFinishing()&&++attempts<20)web.postDelayed(this,1500);
  });
 }};
 String stamp(long time){return time==0?"pendiente":java.text.DateFormat.getDateTimeInstance(3,3).format(new Date(time));}
 void update(String prefix){
  SharedPreferences p=getSharedPreferences("sync",0);
  boolean scheduled=getSystemService(JobScheduler.class).getPendingJob(42)!=null;
  String probe="";
  if("app.alef.study.pilot".equals(getPackageName())){
   String id=p.getBoolean("probeReady",false)?p.getString("probeId",""):"conectando";
   probe="\nPrueba "+id;
   if(p.contains("probeStatus"))probe+="\n"+p.getString("probeStatus","");
  }
  status.setText(p.getString("push",Build.MODEL)+" · "+prefix+" · "+p.getInt("count",0)+" paquetes\nFondo "+(scheduled?stamp(p.getLong("background",0)):"sin programar")+" · ↻ Buscar"+probe);
 }
 void refresh(){
  if(busy)return;busy=true;update("Buscando");
  new Thread(()->{
   try{Delivery.sync(this,false);runOnUiThread(()->{busy=false;if(!isDestroyed()){update("Conectado");queueImport();}});}
   catch(Exception e){android.util.Log.e("AlefTest","Sync failed",e);runOnUiThread(()->{busy=false;if(!isDestroyed()){update("Sin actualizar");applyBackground();}});}
  }).start();
 }
 boolean visible,waiting;
 final Runnable importCatalog=new Runnable(){
  public void run(){
   if(!visible||!waiting||isDestroyed())return;
   web.evaluateJavascript(
    "(()=>{if(typeof releaseCoordinator==='undefined'||!releaseCoordinator||pendingSync||studyBusy||view!=='home'||document.querySelector('dialog[open]'))return false;syncUpdates();return true})()",
    value->{if("true".equals(value))waiting=false;
            else if(visible&&waiting)web.postDelayed(this,3000);});
  }
 };
 void queueImport(){
  waiting=true;
  web.removeCallbacks(importCatalog);
  if(visible)web.post(importCatalog);
 }
 long observedBackground;
 final SharedPreferences.OnSharedPreferenceChangeListener syncListener=(prefs,key)->{
  if(("push".equals(key)||"probeReady".equals(key)||"probeStatus".equals(key))&&visible&&!busy)update("Local");
  if("background".equals(key))runOnUiThread(()->applyBackground());
 };
 void applyBackground(){
  if(status==null||busy||isFinishing())return;
  long latest=getSharedPreferences("sync",0).getLong("background",0);
  if(latest<=observedBackground)return;
  observedBackground=latest;
  update("Conectado");
  queueImport();
 }
 protected void onResume(){
  super.onResume();visible=true;
  if(waiting)queueImport();
  getSharedPreferences("sync",0).registerOnSharedPreferenceChangeListener(syncListener);
  if(status!=null&&!busy){update("Local");applyBackground();}
 }
 protected void onPause(){
  getSharedPreferences("sync",0).unregisterOnSharedPreferenceChangeListener(syncListener);
  visible=false;web.removeCallbacks(importCatalog);super.onPause();
 }
 protected void onCreate(Bundle b){
  super.onCreate(b);
  LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);
  box.setOnApplyWindowInsetsListener((v,w)->{android.graphics.Insets i=w.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());v.setPadding(i.left,i.top,i.right,i.bottom);return w;});
  status=new Button(this);status.setTextSize(12);status.setSingleLine(false);status.setMaxLines(5);status.setAllCaps(false);status.setOnClickListener(v->refresh());box.addView(status);
  web=new WebView(this);box.addView(web,new LinearLayout.LayoutParams(-1,0,1));setContentView(box);
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);
  web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
   public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
    String u=r.getUrl().toString();
    try{
     if(u.startsWith("data:")||u.startsWith("blob:"))return null;
     if(HOME.equals(u))return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html"));
     return new WebResourceResponse("application/octet-stream",null,200,"OK",Map.of("Access-Control-Allow-Origin","https://appassets.androidplatform.net","Cache-Control","no-store"),Delivery.cached(Main.this,u));
    }catch(Exception e){return new WebResourceResponse("text/plain","UTF-8",404,"Unavailable",null,new ByteArrayInputStream(new byte[0]));}
   }
  });
  JobScheduler scheduler=getSystemService(JobScheduler.class);
  if(scheduler.getPendingJob(42)==null)scheduler.schedule(new JobInfo.Builder(42,new ComponentName(this,Delivery.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(1800000).setPersisted(true).build());
  web.setWebChromeClient(new WebChromeClient());web.loadUrl(HOME);web.postDelayed(inspect,5000);refresh();
 }
}
