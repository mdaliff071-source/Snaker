package com.mdaliff.snaker;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.opengl.GLSurfaceView;
import android.util.Base64;
import java.io.InputStream;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

public class SnakerRenderer implements GLSurfaceView.Renderer {
    private final Context context;
    private int width=1,height=1;
    private static native void nativeSetTextures(int[] head,int hw,int hh,int[] body,int bw,int bh);
    private static native void nativeOnContextCreated();
    private static native void nativeSetBackground(int[] pixels,int width,int height);
    private native void nativeRender(int width,int height);
    public SnakerRenderer(Context c) { context=c.getApplicationContext(); }

    private int[] pixels(String name) {
        try (InputStream in=context.getAssets().open(name)) {
            Bitmap b=BitmapFactory.decodeStream(in);
            int w=b.getWidth(),h=b.getHeight();
            int[] p=new int[w*h]; b.getPixels(p,0,w,0,0,w,h); b.recycle();
            return p;
        } catch(Exception e) { return null; }
    }
    private void loadBackground() {
        try (InputStream in=context.getAssets().open("arena_bg.png.b64")) {
            java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();
            byte[] buf=new byte[4096]; int n;
            while((n=in.read(buf))>0) out.write(buf,0,n);
            byte[] png=Base64.decode(out.toByteArray(),Base64.DEFAULT);
            Bitmap bmp=BitmapFactory.decodeByteArray(png,0,png.length);
            if(bmp!=null){int w=bmp.getWidth(),h=bmp.getHeight();int[] px=new int[w*h];bmp.getPixels(px,0,w,0,0,w,h);nativeSetBackground(px,w,h);bmp.recycle();}
        } catch(Exception ignored) {}
    }
    public void onSurfaceCreated(GL10 gl,EGLConfig config) {
        nativeOnContextCreated();
        int[] h=pixels("head.png"), b=pixels("body.png");
        if(h!=null && b!=null) nativeSetTextures(h,32,32,b,256,48);
        loadBackground();
    }
    public void onSurfaceChanged(GL10 gl,int w,int h) { width=Math.max(1,w); height=Math.max(1,h); }
    public void onDrawFrame(GL10 gl) { nativeRender(width,height); }
}