import java.util.ArrayList;
class CatalogRetryTest {
 public static void main(String[] args)throws Exception{
  for(int status:new int[]{502,503,504}){
   var waits=new ArrayList<Long>();
   byte[] bytes=CatalogRetry.read(()->{
    if(waits.size()<2)throw new CatalogRetry.HttpError(status);
    return new byte[]{42};
   },waits::add);
   if(bytes[0]!=42 || !waits.equals(java.util.List.of(1000L,2000L)))throw new AssertionError();
  }
  for(int status:new int[]{400,403,404,429,503}){
   int[] n={0};
   try{
    CatalogRetry.read(()->{n[0]++;throw new CatalogRetry.HttpError(status);},ms->{});
    throw new AssertionError();
   }catch(CatalogRetry.HttpError e){
    if(n[0]!=(status==503?3:1) || e.status!=status)throw new AssertionError();
   }
  }
  try{
   CatalogRetry.read(()->{throw new CatalogRetry.HttpError(503);},ms->{throw new InterruptedException();});
   throw new AssertionError();
  }catch(InterruptedException expected){}
  try{
   CatalogRetry.read(()->{throw new SecurityException();},ms->{throw new AssertionError();});
   throw new AssertionError();
  }catch(SecurityException expected){}
  System.out.println("10 catalog retry checks passed");
 }
}
