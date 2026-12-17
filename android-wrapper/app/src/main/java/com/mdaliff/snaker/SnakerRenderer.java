package com.mdaliff.snaker;
import android.opengl.GLSurfaceView;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;
public class SnakerRenderer implements GLSurfaceView.Renderer {
    private int width=1,height=1;
    private native void nativeRender(int width,int height);
    public void onSurfaceCreated(GL10 gl,EGLConfig config) {}
    public void onSurfaceChanged(GL10 gl,int w,int h) { width=Math.max(1,w); height=Math.max(1,h); }
    public void onDrawFrame(GL10 gl) { nativeRender(width,height); }
}