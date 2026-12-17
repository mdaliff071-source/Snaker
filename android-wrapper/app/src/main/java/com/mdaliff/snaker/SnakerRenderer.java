package com.mdaliff.snaker;
import android.opengl.GLSurfaceView;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;
public class SnakerRenderer implements GLSurfaceView.Renderer {
    private native void nativeRender(int width,int height);
    public void onSurfaceCreated(GL10 gl,EGLConfig config) {}
    public void onSurfaceChanged(GL10 gl,int width,int height) {}
    public void onDrawFrame(GL10 gl) { nativeRender(1,1); }
}
