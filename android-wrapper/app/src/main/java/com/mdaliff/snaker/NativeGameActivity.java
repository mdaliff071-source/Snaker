package com.mdaliff.snaker;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.view.MotionEvent;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.graphics.Color;
import android.view.Gravity;
import android.widget.FrameLayout.LayoutParams;
import android.widget.Toast;
import android.opengl.GLSurfaceView;
import org.java_websocket.client.WebSocketClient;
import org.java_websocket.handshake.ServerHandshake;
import org.json.JSONArray;
import org.json.JSONObject;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

public class NativeGameActivity extends Activity {
    static { System.loadLibrary("snaker_native"); }
    private GLSurfaceView surface;
    private WebSocketClient socket;
    private final Handler handler = new Handler();
    private volatile float angle = 0f;
    private volatile boolean boost = false;
    private volatile String playerId = "";
    private TextView status;
    private boolean running = true;

    private native void nativeSetWorld(float[] players, float[] trails, float[] foods,
        float cameraX, float cameraY, float worldWidth, float worldHeight);

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().getDecorView().setSystemUiVisibility(5894 | 1024 | 512);
        surface = new GLSurfaceView(this);
        surface.setEGLContextClientVersion(2);
        surface.setRenderer(new SnakerRenderer(this));
        surface.setRenderMode(GLSurfaceView.RENDERMODE_CONTINUOUSLY);
        FrameLayout root = new FrameLayout(this);
        root.addView(surface, new LayoutParams(-1, -1));
        status = new TextView(this);
        status.setText("Connecting to Snaker...");
        status.setTextColor(Color.WHITE);
        status.setTextSize(14);
        status.setPadding(18, 12, 18, 12);
        status.setBackgroundColor(0x99051020);
        LayoutParams label = new LayoutParams(-2, -2, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        root.addView(status, label);
        setContentView(root);
        surface.setOnTouchListener((v, e) -> {
            float x=e.getX(), y=e.getY(), w=v.getWidth(), h=v.getHeight();
            if (e.getAction()==MotionEvent.ACTION_DOWN || e.getAction()==MotionEvent.ACTION_MOVE) {
                if (x < w*0.48f && y > h*0.48f) {
                    angle=(float)Math.atan2(y-h*0.76f,x-w*0.20f);
                    boost=false;
                } else if (x > w*0.62f && y > h*0.55f) boost=true;
                return true;
            }
            if (e.getAction()==MotionEvent.ACTION_UP || e.getAction()==MotionEvent.ACTION_CANCEL) {
                boost=false;
                return true;
            }
            return true;
        });
        connect();
        handler.post(sendLoop);
    }

    private void connect() {
        try {
            String name=URLEncoder.encode(getIntent().getStringExtra("name")==null?"Player":getIntent().getStringExtra("name"), "UTF-8");
            String skin=getIntent().getStringExtra("skin");
            if (skin==null || !skin.matches("#[0-9a-fA-F]{6}")) skin="#9be34d";
            socket=new WebSocketClient(new URI("wss://snaker.mdaliff071.workers.dev/ws?name="+name+"&skin="+skin)) {
                @Override public void onOpen(ServerHandshake h) { runOnUiThread(()->status.setText("ONLINE • left: steer • right: boost")); }
                @Override public void onMessage(String message) { handleMessage(message); }
                @Override public void onClose(int code,String reason,boolean remote) { runOnUiThread(()->status.setText("Disconnected")); }
                @Override public void onError(Exception ex) { runOnUiThread(()->status.setText("Connection error")); }
            };
            socket.connect();
        } catch(Exception e) { status.setText("Cannot connect"); }
    }

    private void handleMessage(String raw) {
        try {
            JSONObject root=new JSONObject(raw);
            String type=root.optString("type");
            if ("welcome".equals(type)) { playerId=root.optString("id"); return; }
            if ("gameover".equals(type)) { runOnUiThread(()->Toast.makeText(this,"Game over: collision",Toast.LENGTH_SHORT).show()); return; }
            if (!"state".equals(type)) return;
            JSONArray all=root.optJSONArray("visiblePlayers");
            if (all==null) all=root.optJSONArray("players");
            JSONArray foodsJson=root.optJSONArray("foods");
            java.util.ArrayList<Float> p=new java.util.ArrayList<>(), t=new java.util.ArrayList<>(), f=new java.util.ArrayList<>();
            float cx=16800,cy=16800;
            for(int i=0;i<all.length();i++) {
                JSONObject o=all.optJSONObject(i); if(o==null) continue;
                JSONArray trail=o.optJSONArray("trail");
                int offset=t.size()/2, count=trail==null?0:trail.length();
                if(trail!=null) for(int j=0;j<count;j++){JSONArray pt=trail.optJSONArray(j);if(pt!=null&&pt.length()>=2){t.add((float)pt.optDouble(0));t.add((float)pt.optDouble(1));}}
                String c=o.optString("skin","#9be34d");
                int rgb; try{rgb=Color.parseColor(c);}catch(Exception ex){rgb=Color.GREEN;}
                p.add((float)o.optDouble("x"));p.add((float)o.optDouble("y"));
                p.add(Color.red(rgb)/255f);p.add(Color.green(rgb)/255f);p.add(Color.blue(rgb)/255f);
                p.add((float)o.optDouble("angle"));p.add((float)offset);p.add((float)count);
                if(o.optString("id").equals(playerId)){cx=(float)o.optDouble("x");cy=(float)o.optDouble("y");}
            }
            if(foodsJson!=null) for(int i=0;i<foodsJson.length();i++){
                JSONObject o=foodsJson.optJSONObject(i);if(o==null)continue;
                int rgb;try{rgb=Color.parseColor(o.optString("color","#55e7ff"));}catch(Exception ex){rgb=Color.CYAN;}
                f.add((float)o.optDouble("x"));f.add((float)o.optDouble("y"));f.add((float)o.optDouble("r",5));
                f.add(Color.red(rgb)/255f);f.add(Color.green(rgb)/255f);f.add(Color.blue(rgb)/255f);
            }
            nativeSetWorld(toArray(p),toArray(t),toArray(f),cx,cy,
                (float)root.optJSONObject("world").optDouble("w",33600),
                (float)root.optJSONObject("world").optDouble("h",33600));
        } catch(Exception ignored) {}
    }

    private float[] toArray(java.util.ArrayList<Float> a){float[] r=new float[a.size()];for(int i=0;i<r.length;i++)r[i]=a.get(i);return r;}
    private final Runnable sendLoop=new Runnable(){public void run(){
        if(!running)return;
        try{if(socket!=null&&socket.isOpen())socket.send("{\"angle\":"+angle+",\"boost\":"+boost+"}");}catch(Exception ignored){}
        handler.postDelayed(this,50);
    }};
    @Override protected void onDestroy(){running=false;handler.removeCallbacks(sendLoop);if(socket!=null)socket.close();super.onDestroy();}
}
