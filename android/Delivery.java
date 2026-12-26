package app.alef.study;
import android.app.job.*;
import android.content.*;
import java.io.*;
import java.net.*;
import java.nio.file.*;
import java.security.*;
import java.util.*;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

public class Delivery extends JobService {
 static final String API="https://api.github.com/repos/Dan-net01/Hebreo-app/";
 static final String RAW="https://raw.githubusercontent.com/Dan-net01/Hebreo-app/";
 static final String REF=API+"git/ref/heads/main", LIST=API+"contents/releases?ref=";
 static final String PIN="PUBLICATION_PIN";
 static final Object LOCK=new Object();
 Thread task;
 public boolean onStartJob(JobParameters p){
  task=new Thread(()->{
   boolean retry=false;
   try{
    sync(this,true);
    android.util.Log.i("AlefTest","Verified catalog job "+p.getJobId());
    // The CDN can still serve the previous signed index immediately after a push.
    retry=getSharedPreferences("sync",0).getInt("count",0)<p.getExtras().getInt("target",0);
   }catch(Exception e){android.util.Log.e("AlefTest","Background failed",e);retry=true;}
   final boolean failed=retry;
   Thread current=Thread.currentThread();
   getMainExecutor().execute(()->{if(task==current)jobFinished(p,failed);});
  });
  task.start();return true;
 }
 public boolean onStopJob(JobParameters p){if(task!=null)task.interrupt();task=null;return true;}
 static byte[] get(String url,int limit)throws Exception{
  if(Thread.interrupted())throw new InterruptedException();
  HttpURLConnection h=(HttpURLConnection)new URL(url).openConnection();
  h.setConnectTimeout(12000);h.setReadTimeout(25000);h.setInstanceFollowRedirects(false);
  h.setRequestProperty("User-Agent","HebreoAlef-Android");h.setUseCaches(false);
  try{
   int status=h.getResponseCode();
   if(status!=200)throw new CatalogRetry.HttpError(status);
   try(InputStream in=h.getInputStream()){
    ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] buf=new byte[16384];int n;
    while((n=in.read(buf))!=-1){if(out.size()+n>limit||Thread.interrupted())throw new IOException();out.write(buf,0,n);}
    return out.toByteArray();
   }
  }finally{h.disconnect();}
 }
 static String hex(byte[] b)throws Exception{
  StringBuilder s=new StringBuilder();for(byte v:MessageDigest.getInstance("SHA-256").digest(b))s.append(String.format(Locale.ROOT,"%02x",v&255));return s.toString();
 }
 static void write(File f,byte[] b)throws Exception{
  File tmp=new File(f+".part");Files.write(tmp.toPath(),b);Files.move(tmp.toPath(),f.toPath(),StandardCopyOption.ATOMIC_MOVE);
 }
 static String read(File f)throws Exception{return new String(Files.readAllBytes(f.toPath()),UTF_8);}
 static void verify(String message,String signature)throws Exception{
  byte[] der=Base64.getDecoder().decode(PIN);
  if(der.length!=44||!Arrays.equals(Arrays.copyOf(der,12),Base64.getDecoder().decode("MCowBQYDK2VwAyEA")))throw new SecurityException();
  org.bouncycastle.crypto.signers.Ed25519Signer verifier=new org.bouncycastle.crypto.signers.Ed25519Signer();
  verifier.init(false,new org.bouncycastle.crypto.params.Ed25519PublicKeyParameters(der,12));
  byte[] data=message.getBytes(UTF_8);
  verifier.update(data,0,data.length);
  if(!verifier.verifySignature(Base64.getDecoder().decode(signature)))throw new SecurityException();
 }
 static void sync(Context c,boolean background)throws Exception{
  synchronized(LOCK){
   File dir=c.getFilesDir();
   JSONObject signed=new JSONObject(new String(CatalogRetry.read(()->get(RAW+"main/mobile-catalog.json",2000000),Thread::sleep),UTF_8));
   String payloadText=signed.getString("payload");
   verify("HebreoAlef/mobile-catalog/v1\n"+payloadText,signed.getString("signature"));
   JSONObject index=new JSONObject(payloadText);
   String sha=index.getString("commit");
   if(!sha.matches("[a-f0-9]{40}"))throw new IOException();
   JSONArray list=index.getJSONArray("entries");
   if(list.length()<c.getSharedPreferences("sync",0).getInt("count",0))throw new IOException();
   if(list.length()>=1000)throw new IOException();
   JSONObject paths=new JSONObject();JSONArray clean=new JSONArray();
   for(int i=0;i<list.length();i++){
    JSONObject entry=list.getJSONObject(i);String name=entry.getString("name");
    if(!name.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}[.]json"))continue;
    String path="releases/"+name,date=name.substring(0,10),id=entry.getString("sha");
    if(!id.matches("[a-f0-9]{40}")||!path.equals(entry.getString("path")))throw new IOException();
    File manifest=new File(dir,id);
    if(!manifest.exists())write(manifest,get(RAW+sha+"/"+path,6000000));
    JSONObject env=new JSONObject(read(manifest));String body=env.getString("payload");
    verify("HebreoAlef/sync/v1\n"+body,env.getString("signature"));
    JSONObject payload=new JSONObject(body);JSONArray assets=payload.getJSONArray("assets");
    if(payload.getInt("schema")!=1||assets.length()!=81||!date.equals(payload.getJSONArray("lessons").getJSONObject(0).getString("date")))throw new IOException();
    long total=0;
    for(int j=0;j<81;j++){
     JSONObject a=assets.getJSONObject(j);String p=a.getString("path"),hash=a.getString("sha256");int size=a.getInt("bytes");
     if(!p.matches("content/"+date+"/[a-zA-Z0-9_-]+[.](png|jpg|jpeg|webp|mp3)")||!hash.matches("[a-f0-9]{64}")||size<1||size>52428800||(total+=size)>157286400||paths.has(p))throw new IOException();
     File f=new File(dir,hash);
     if(f.length()!=size||!hex(Files.readAllBytes(f.toPath())).equals(hash)){
      byte[] b=get(RAW+sha+"/"+p,size);
      if(b.length!=size||!hex(b).equals(hash))throw new IOException();
      write(f,b);
     }
     paths.put(p,hash);
    }
    paths.put(path,id);clean.put(entry);
   }
   write(new File(dir,"catalog"),new JSONObject().put("sha",sha).put("entries",clean).put("paths",paths).toString().getBytes(UTF_8));
   c.getSharedPreferences("sync",0).edit().putLong(background?"background":"manual",System.currentTimeMillis()).putInt("count",clean.length()).commit();
  }
 }
 static InputStream cached(Context c,String url)throws Exception{
  File dir=c.getFilesDir();JSONObject catalog=new JSONObject(read(new File(dir,"catalog")));
  String sha=catalog.getString("sha"),prefix=RAW+sha+"/";
  if(url.equals(REF))return new ByteArrayInputStream(("{\"object\":{\"type\":\"commit\",\"sha\":\""+sha+"\"}}").getBytes(UTF_8));
  if(url.equals(LIST+sha))return new ByteArrayInputStream(catalog.getJSONArray("entries").toString().getBytes(UTF_8));
  if(!url.startsWith(prefix))throw new IOException();
  return new FileInputStream(new File(dir,catalog.getJSONObject("paths").getString(url.substring(prefix.length()))));
 }
}

// Only the initial catalog GET is retried. Package and signature checks stay outside.
final class CatalogRetry {
 interface Fetch { byte[] read() throws Exception; }
 interface Pause { void sleep(long millis) throws InterruptedException; }
 static final class HttpError extends java.io.IOException {
  final int status;
  HttpError(int status){super("HTTP "+status);this.status=status;}
 }
 static byte[] read(Fetch fetch,Pause pause)throws Exception{
  for(int attempt=0;;attempt++){
   try{return fetch.read();}
   catch(HttpError error){
    if(attempt>=2 || (error.status!=502 && error.status!=503 && error.status!=504))throw error;
    pause.sleep(1000L << attempt);
   }
  }
 }
}
