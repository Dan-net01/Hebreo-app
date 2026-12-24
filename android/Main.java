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
 String screen="";
 final Runnable inspect=new Runnable(){public void run(){
  web.evaluateJavascript("document.querySelector('h1')?.innerText || document.body.innerText.slice(0,100)",value->{
   if(value!=null&&!value.equals("null")&&value.length()>2){screen=value;android.util.Log.i("AlefTest",value);}
   else if(!isFinishing())web.postDelayed(this,1500);
  });
 }};
 String stamp(long time){return time==0?"pendiente":java.text.DateFormat.getDateTimeInstance(3,3).format(new Date(time));}
 void update(String prefix){
  SharedPreferences p=getSharedPreferences("sync",0);
  boolean scheduled=getSystemService(JobScheduler.class).getPendingJob(42)!=null;
  status.setText(Build.MODEL+" · "+prefix+" · "+p.getInt("count",0)+" paquetes\nFondo "+(scheduled?stamp(p.getLong("background",0)):"sin programar")+" · ↻ Buscar");
 }
 void refresh(){
  if(busy)return;busy=true;update("Buscando");
  new Thread(()->{
   try{Delivery.sync(this,false);runOnUiThread(()->{busy=false;update("Conectado");web.evaluateJavascript("typeof syncUpdates==='function' && syncUpdates()",null);});}
   catch(Exception e){android.util.Log.e("AlefTest","Sync failed",e);runOnUiThread(()->{busy=false;update("Sin actualizar");});}
  }).start();
 }
 protected void onResume(){super.onResume();if(status!=null&&!busy)update("Local");}
 protected void onCreate(Bundle b){
  super.onCreate(b);
  LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);
  box.setOnApplyWindowInsetsListener((v,w)->{android.graphics.Insets i=w.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());v.setPadding(i.left,i.top,i.right,i.bottom);return w;});
  status=new Button(this);status.setTextSize(12);status.setAllCaps(false);status.setOnClickListener(v->refresh());box.addView(status);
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
  web.setWebChromeClient(new WebChromeClient(){public boolean onConsoleMessage(ConsoleMessage m){android.util.Log.i("AlefTest",m.message().substring(0,Math.min(140,m.message().length())));return true;}});web.loadUrl(HOME);web.postDelayed(inspect,5000);refresh();
 }
}
