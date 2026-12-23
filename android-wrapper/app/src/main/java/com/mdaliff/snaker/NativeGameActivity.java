package com.mdaliff.snaker;

import android.app.Activity;
import android.content.SharedPreferences;
import android.content.Intent;
import android.net.Uri;
import android.media.MediaPlayer;
import android.animation.ObjectAnimator;
import android.animation.ValueAnimator;
import android.os.Bundle;
import android.os.Handler;
import android.graphics.*;
import android.view.*;
import android.opengl.GLSurfaceView;
import android.opengl.GLES20;
import android.opengl.Matrix;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import android.widget.*;
import android.graphics.drawable.GradientDrawable;
import org.java_websocket.client.WebSocketClient;
import org.java_websocket.handshake.ServerHandshake;
import org.json.JSONArray;
import org.json.JSONObject;
import java.net.URI;
import java.net.URLEncoder;
import java.util.*;
import java.io.InputStream;

// Pinch zoom is handled at Activity dispatch so overlay controls do not block two-finger gestures.
public class NativeGameActivity extends Activity {
    static { System.loadLibrary("snaker_native"); }
    private GLSurfaceView surface;
    private SnakerRenderer gameRenderer;
    private WebSocketClient socket;
    private final Handler handler = new Handler();
    private volatile float angle = 0f;
    private volatile float targetAngle = 0f;
    private volatile boolean boost = false;
    private View joystickView,boostControlView;
    private NameOverlay nameOverlay;
    private volatile float currentCameraHeight=420f;
    private volatile String playerId = "";
    private TextView status, scoreView, leaderboardView;
    private MiniMap miniMap;
    private volatile float mapX=16800f,mapY=16800f;
    private FrameLayout root, gameLayer;
    private EditText nameInput;
    private Spinner skinPicker;
    private boolean running = true, online = false, playing = false;
    private final Random random = new Random(731);
    private final ArrayList<float[]> localTrail = new ArrayList<>();
    private final ArrayList<float[]> localFoods = new ArrayList<>();
    private final ArrayList<float[]> localCrates = new ArrayList<>();
    private final ArrayList<float[]> localMagnets = new ArrayList<>();
    private final ArrayList<Bot> offlineBots = new ArrayList<>();
    private boolean radarEnabled = true;
    private Button radarButton;
    private final ArrayList<float[]> mapObjects = new ArrayList<>();
    private final HashMap<String,ArrayList<float[]>> onlineTrails = new HashMap<>();
    private float localX=16800, localY=16800;
    private int localScore=0, localLength=90;
    private boolean offlineDead=false;
    private long offlineMagnetUntil=0L;
    private int offlineFrame=0;
    private String selectedSkin="#ffd45a";
    private String bodyLeftHex="#9be34d",bodyRightHex="#52d9ef";
    private CustomizerGLView customGLView;
    private int customMixMask=0;
    private SharedPreferences saveData;
    private int bestScore=0;
    private int selectedHead=0;
    private String selectedMode="CLASSIC";
    private int portalCooldown=0;
    private MediaPlayer gameMusic;
    private static final int PICK_MUSIC_REQUEST=7301;
    private static final float OFFLINE_WORLD_SIZE=24000f,OFFLINE_WORLD_CENTER=12000f,OFFLINE_WORLD_RADIUS=11980f;
    private final String[] skins={"#9be34d","#52d9ef","#a78bfa","#ff9b4a","#ff78b7","#ffd45a"};
    private final String[] skinNames={"Lime","Cyan","Violet","Orange","Pink","Gold"};

    private native void nativeSetWorld(float[] players,float[] trails,float[] foods,float cameraX,float cameraY,float worldWidth,float worldHeight);
    private native void nativeSetBoost(boolean active);
    private native void nativeSetBodySideColors(float lr,float lg,float lb,float rr,float rg,float rb);
    private native void nativeSetHeadStyle(int style);
    private native void nativeSetRadar(boolean active,float[] targets,float localX,float localY);
    private native void nativeFoodEaten(float x,float y,int value);

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        saveData=getSharedPreferences("snaker_save",MODE_PRIVATE);
        bestScore=saveData.getInt("best_score",0);
        selectedSkin=saveData.getString("skin","#9be34d");
        bodyLeftHex=saveData.getString("body_left_hex","#9be34d");bodyRightHex=saveData.getString("body_right_hex","#52d9ef");
        selectedHead=saveData.getInt("selected_head",0);
        selectedMode=saveData.getString("game_mode","CLASSIC");
        getWindow().getDecorView().setSystemUiVisibility(5894|1024|512);
        getWindow().setFlags(1024,1024);
        showLoadingScreen();
    }

    // Startup preparation: verify/decode packaged game assets off the UI thread.
    private volatile boolean startupReady=false;
    private volatile String startupError="";
    private volatile String startupStage="Checking game files...";
    private volatile int startupTasksDone=0;
    private static final int STARTUP_MIN_DURATION_MS=20000;

    private void showLoadingScreen(){
        final long started=android.os.SystemClock.elapsedRealtime();
        startupReady=false;startupError="";startupTasksDone=0;startupStage="Checking game files...";
        FrameLayout splash=new FrameLayout(this);
        GradientDrawable bg=new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{0xff06101f,0xff102c4c,0xff071329});
        splash.setBackground(bg);
        LinearLayout content=new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setGravity(Gravity.CENTER);
        content.setPadding(dp(30),dp(24),dp(30),dp(24));
        TextView logo=text("SNAKER",42,Color.WHITE,true);
        logo.setGravity(Gravity.CENTER);logo.setShadowLayer(dp(18),0,dp(3),0xff24cfff);
        ObjectAnimator pulseX=ObjectAnimator.ofFloat(logo,"scaleX",.97f,1.035f,.97f);
        pulseX.setDuration(1500);pulseX.setRepeatCount(ValueAnimator.INFINITE);pulseX.start();
        ObjectAnimator pulseY=ObjectAnimator.ofFloat(logo,"scaleY",.97f,1.035f,.97f);
        pulseY.setDuration(1500);pulseY.setRepeatCount(ValueAnimator.INFINITE);pulseY.start();
        TextView sub=text("NATIVE MULTIPLAYER ARENA",11,0xff80ddff,true);sub.setGravity(Gravity.CENTER);
        TextView state=text("CHECKING GAME RESOURCES...",12,0xffd0e8ff,true);state.setGravity(Gravity.CENTER);
        ProgressBar progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);progress.setProgress(0);
        if(android.os.Build.VERSION.SDK_INT>=21){
            progress.setProgressTintList(android.content.res.ColorStateList.valueOf(0xff35d5ff));
            progress.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(0xff294866));
        }
        TextView percent=text("0%",12,0xff80ddff,true);percent.setGravity(Gravity.CENTER);
        TextView footer=text("VERIFYING 44 SNAKE HEADS • GRAPHICS • GAME DATA",10,0xff7898b8,false);footer.setGravity(Gravity.CENTER);
        Button retry=button("RETRY RESOURCE CHECK",0xffb34b45);retry.setVisibility(View.GONE);
        retry.setOnClickListener(v->showLoadingScreen());
        content.addView(logo,new LinearLayout.LayoutParams(-1,dp(58)));
        content.addView(sub,new LinearLayout.LayoutParams(-1,dp(28)));
        addGap(content,dp(34));
        content.addView(progress,new LinearLayout.LayoutParams(-1,dp(7)));
        addGap(content,dp(12));
        content.addView(state,new LinearLayout.LayoutParams(-1,dp(24)));
        content.addView(percent,new LinearLayout.LayoutParams(-1,dp(24)));
        addGap(content,dp(30));
        content.addView(footer,new LinearLayout.LayoutParams(-1,dp(22)));
        addGap(content,dp(12));content.addView(retry,new LinearLayout.LayoutParams(-1,dp(48)));
        splash.addView(content,new FrameLayout.LayoutParams(-1,-2,Gravity.CENTER));
        setContentView(splash);

        Thread preparation=new Thread(()->{
            try{
                for(int i=1;i<=44;i++){
                    String name=String.format(java.util.Locale.US,"heads/head_%02d.png",i);
                    try(InputStream in=getAssets().open(name)){
                        Bitmap bmp=BitmapFactory.decodeStream(in);
                        if(bmp==null)throw new IllegalStateException("Cannot decode "+name);
                        bmp.recycle();
                    }
                    startupTasksDone=i;
                    startupStage="Checking snake head "+i+" / 44";
                }
                startupStage="Preparing body texture...";
                decodeStartupBase64("body.png.b64");
                startupTasksDone=45;
                startupStage="Preparing arena background...";
                decodeStartupBase64("arena_bg.png.b64");
                startupTasksDone=46;
                startupStage="Checking native graphics engine...";
                // The native library is loaded by the Activity class initializer.
                startupReady=true;
                startupStage="Finishing initialization...";
            }catch(Throwable e){
                startupError=e.getMessage()==null?e.getClass().getSimpleName():e.getMessage();
                startupStage="RESOURCE CHECK FAILED: "+startupError;
            }
        },"SnakerStartupPrepare");
        preparation.setDaemon(true);preparation.start();

        final Runnable[] tick={null};
        tick[0]=()->{
            if(isFinishing()||isDestroyed())return;
            long elapsed=android.os.SystemClock.elapsedRealtime()-started;
            int timeProgress=(int)Math.min(90L,elapsed*90L/STARTUP_MIN_DURATION_MS);
            int taskProgress=startupTasksDone*10/46;
            int shown=Math.min(99,timeProgress+taskProgress);
            progress.setProgress(shown);percent.setText(shown+"%");
            state.setText(startupStage);
            if(!startupError.isEmpty()){
                progress.setProgress(100);percent.setText("ERROR");
                state.setText(startupStage);footer.setText("Some game files could not be prepared.");
                retry.setVisibility(View.VISIBLE);pulseX.cancel();pulseY.cancel();return;
            }
            if(startupReady&&elapsed>=STARTUP_MIN_DURATION_MS){
                progress.setProgress(100);percent.setText("100%");
                state.setText("GAME READY • OPENING MENU");
                pulseX.cancel();pulseY.cancel();
                splash.animate().alpha(0f).setDuration(220).withEndAction(this::showMenu).start();
            }else{
                handler.postDelayed(tick[0],100);
            }
        };
        handler.postDelayed(tick[0],100);
    }

    private void decodeStartupBase64(String assetName)throws Exception{
        try(InputStream in=getAssets().open(assetName);java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream()){
            byte[] buffer=new byte[4096];int count;
            while((count=in.read(buffer))!=-1)out.write(buffer,0,count);
            byte[] png=android.util.Base64.decode(out.toByteArray(),android.util.Base64.DEFAULT);
            Bitmap bmp=BitmapFactory.decodeByteArray(png,0,png.length);
            if(bmp==null)throw new IllegalStateException("Cannot decode "+assetName);
            bmp.recycle();
        }
    }

    private GradientDrawable panel(int color,int stroke) {
        GradientDrawable d=new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{color,0xff101b32});
        d.setCornerRadius(dp(18)); d.setStroke(dp(1),stroke); return d;
    }
    private int dp(float v){return (int)(v*getResources().getDisplayMetrics().density+.5f);}
    private TextView text(String s,int size,int color,boolean bold){
        TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(color);
        if(bold)t.setTypeface(Typeface.DEFAULT,Typeface.BOLD);return t;
    }
    private Button button(String label,int color){
        Button b=new Button(this);b.setText(label);b.setTextColor(Color.WHITE);b.setTextSize(14);
        b.setAllCaps(false);b.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        if(android.os.Build.VERSION.SDK_INT>=21)b.setElevation(dp(5));
        GradientDrawable bg=new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,new int[]{color,0xff1765a5});
        bg.setCornerRadius(dp(14));b.setBackground(bg);return b;
    }
    private void showMenu(){
        if(customGLView!=null){customGLView.onPause();customGLView=null;}
        playing=false;online=false;boost=false;nativeSetBoost(false);
        stopGameMusic();
        if(socket!=null){socket.close();socket=null;}
        FrameLayout menuRoot=new FrameLayout(this);
        menuRoot.setBackgroundColor(0xff071329);
        LinearLayout card=new LinearLayout(this);card.setOrientation(LinearLayout.VERTICAL);
        if(android.os.Build.VERSION.SDK_INT>=21)card.setElevation(dp(12));
        card.setPadding(dp(24),dp(22),dp(24),dp(22));card.setBackground(panel(0xff163452,0xff3679b6));
        TextView title=text("SNAKER",34,Color.WHITE,true);title.setGravity(Gravity.CENTER);
        TextView subtitle=text("MULTIPLAYER ARENA",11,0xff77dfff,true);subtitle.setGravity(Gravity.CENTER);
        TextView tagline=text("Eat food • Grow longer • Boost fast",14,0xffc9def4,false);tagline.setGravity(Gravity.CENTER);
        nameInput=new EditText(this);nameInput.setSingleLine(true);nameInput.setText(saveData.getString("player_name",""));nameInput.setHint("Enter player name");nameInput.addTextChangedListener(new android.text.TextWatcher(){public void beforeTextChanged(CharSequence s,int st,int count,int after){}public void onTextChanged(CharSequence s,int st,int before,int count){saveData.edit().putString("player_name",s.toString()).apply();}public void afterTextChanged(android.text.Editable e){}});nameInput.setTextColor(Color.WHITE);nameInput.setHintTextColor(0xff9ab2ca);nameInput.setTextSize(16);nameInput.setPadding(dp(12),0,dp(12),0);nameInput.setBackground(panel(0xff0b1c33,0xff42658a));
        skinPicker=new Spinner(this);ArrayList<String> menuSkinNames=new ArrayList<>(Arrays.asList(skinNames));menuSkinNames.add("Custom ("+selectedSkin+")");ArrayAdapter<String> adapter=new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,menuSkinNames);skinPicker.setAdapter(adapter);int savedSkin=skins.length;for(int i=0;i<skins.length;i++)if(skins[i].equals(selectedSkin))savedSkin=i;skinPicker.setSelection(savedSkin);
        Button offline=button("PLAY OFFLINE",0xff1489bf);
        Button onlineBtn=button("PLAY ONLINE",0xff248b43);
        Button musicBtn=button("CHOOSE YOUR MP3 MUSIC",0xff7652b8);musicBtn.setOnClickListener(v->chooseGameMusic());
        Button customBtn=button("CUSTOM COLOUR • 3D JUICE LAB",0xffc05a9d);customBtn.setOnClickListener(v->showCustomizer());
        Button headBtn=button("SELECT SNAKE HEAD  •  "+(selectedHead+1)+"/44",0xff267b9e);headBtn.setOnClickListener(v->showHeadPicker());
        Button rotateBtn=button("ROTATE MODE",0xff6d58b5);rotateBtn.setOnClickListener(v->{selectedMode="ROTATE";saveData.edit().putString("game_mode",selectedMode).apply();Toast.makeText(this,"Rotate mode selected",Toast.LENGTH_SHORT).show();});
        Button portalBtn=button("PORTAL MODE",0xffa34f9b);portalBtn.setOnClickListener(v->{selectedMode="PORTAL";saveData.edit().putString("game_mode",selectedMode).apply();Toast.makeText(this,"Portal mode selected",Toast.LENGTH_SHORT).show();});
        Button classicBtn=button("CLASSIC MODE",0xff347b67);classicBtn.setOnClickListener(v->{selectedMode="CLASSIC";saveData.edit().putString("game_mode",selectedMode).apply();Toast.makeText(this,"Classic mode selected",Toast.LENGTH_SHORT).show();});
        TextView note=text("Offline: play without internet\nOnline: join the shared Snaker server",12,0xffa9c7e5,false);note.setGravity(Gravity.CENTER);
        status=text("Ready",12,0xff8fe5ff,false);status.setGravity(Gravity.CENTER);
        card.addView(title);card.addView(subtitle);card.addView(tagline,new LinearLayout.LayoutParams(-1,dp(38)));
        addGap(card,dp(12));card.addView(nameInput,new LinearLayout.LayoutParams(-1,dp(50)));
        addGap(card,dp(10));card.addView(skinPicker,new LinearLayout.LayoutParams(-1,dp(48)));
        addGap(card,dp(16));card.addView(offline,new LinearLayout.LayoutParams(-1,dp(52)));
        addGap(card,dp(8));card.addView(onlineBtn,new LinearLayout.LayoutParams(-1,dp(52)));
        addGap(card,dp(10));card.addView(musicBtn,new LinearLayout.LayoutParams(-1,dp(46)));
        addGap(card,dp(8));card.addView(customBtn,new LinearLayout.LayoutParams(-1,dp(48)));
        addGap(card,dp(8));card.addView(headBtn,new LinearLayout.LayoutParams(-1,dp(48)));
        addGap(card,dp(6));card.addView(rotateBtn,new LinearLayout.LayoutParams(-1,dp(44)));
        addGap(card,dp(6));card.addView(portalBtn,new LinearLayout.LayoutParams(-1,dp(44)));
        addGap(card,dp(6));card.addView(classicBtn,new LinearLayout.LayoutParams(-1,dp(44)));
        addGap(card,dp(10));card.addView(note);addGap(card,dp(8));card.addView(status);
        FrameLayout.LayoutParams cp=new FrameLayout.LayoutParams(Math.min(getResources().getDisplayMetrics().widthPixels-dp(32),dp(410)),-2,Gravity.CENTER);
        ScrollView menuScroll=new ScrollView(this);menuScroll.setFillViewport(true);menuScroll.addView(card);menuRoot.addView(menuScroll,cp);setContentView(menuRoot);
        offline.setOnClickListener(v->{selectMenuSkin();startGame(false);});
        onlineBtn.setOnClickListener(v->{selectMenuSkin();startGame(true);});
    }

    private void showHeadPicker(){
        FrameLayout rootPicker=new FrameLayout(this);rootPicker.setBackgroundColor(0xff071329);
        LinearLayout outer=new LinearLayout(this);outer.setOrientation(LinearLayout.VERTICAL);outer.setPadding(dp(14),dp(14),dp(14),dp(14));
        TextView title=text("SELECT SNAKE HEAD",22,Color.WHITE,true);title.setGravity(Gravity.CENTER);
        TextView info=text("Tap any PNG character. Your choice is saved.",12,0xffa9c7e5,false);info.setGravity(Gravity.CENTER);
        Button back=button("BACK TO MENU",0xff405a79);back.setOnClickListener(v->showMenu());
        GridLayout grid=new GridLayout(this);grid.setColumnCount(4);
        for(int i=0;i<44;i++){
            final int index=i;
            LinearLayout tile=new LinearLayout(this);tile.setOrientation(LinearLayout.VERTICAL);tile.setGravity(Gravity.CENTER);
            tile.setBackground(panel(i==selectedHead?0xff245a77:0xff142d49,i==selectedHead?0xff65e5ff:0xff355b7d));
            ImageView preview=new ImageView(this);preview.setScaleType(ImageView.ScaleType.FIT_CENTER);
            try(InputStream in=getAssets().open(String.format(java.util.Locale.US,"heads/head_%02d.png",i+1))){
                Bitmap bmp=BitmapFactory.decodeStream(in);preview.setImageBitmap(bmp);
            }catch(Exception ignored){}
            tile.addView(preview,new LinearLayout.LayoutParams(dp(58),dp(58)));
            TextView number=text("HEAD "+(i+1),10,Color.WHITE,true);number.setGravity(Gravity.CENTER);tile.addView(number);
            GridLayout.LayoutParams gp=new GridLayout.LayoutParams();gp.width=0;gp.height=dp(86);gp.columnSpec=GridLayout.spec(i%4,1f);gp.setMargins(dp(3),dp(3),dp(3),dp(3));grid.addView(tile,gp);
            tile.setOnClickListener(v->{selectedHead=index;saveData.edit().putInt("selected_head",index).apply();if(gameRenderer!=null&&surface!=null)surface.queueEvent(()->gameRenderer.setSelectedHead(index));Toast.makeText(this,"PNG Head "+(index+1)+" saved",Toast.LENGTH_SHORT).show();showMenu();});
        }
        ScrollView scroll=new ScrollView(this);scroll.addView(grid);outer.addView(title);outer.addView(info);outer.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));outer.addView(back,new LinearLayout.LayoutParams(-1,dp(48)));
        rootPicker.addView(outer,new FrameLayout.LayoutParams(-1,-1));setContentView(rootPicker);
    }

    private void showCustomizer(){
        playing=false;
        FrameLayout room=new FrameLayout(this);
        room.setBackgroundColor(0xff071329);
        customGLView=new CustomizerGLView(this,Color.parseColor(selectedSkin));
        FrameLayout.LayoutParams sceneParams=new FrameLayout.LayoutParams(-1,dp(270),Gravity.TOP);
        room.addView(customGLView,sceneParams);
        LinearLayout panel=new LinearLayout(this);panel.setOrientation(LinearLayout.VERTICAL);panel.setPadding(dp(16),dp(12),dp(16),dp(18));panel.setBackground(panel(0xee102743,0xff4c86bd));
        TextView heading=text("3D JUICE LAB",22,Color.WHITE,true);heading.setGravity(Gravity.CENTER);
        TextView help=text("Choose foods, blend a colour, then apply it to your snake.",12,0xffc6e3fa,false);help.setGravity(Gravity.CENTER);
        Button back=button("BACK TO MENU",0xff405a79);back.setOnClickListener(v->{if(customGLView!=null){customGLView.onPause();customGLView=null;}showMenu();});
        TextView paletteTitle=text("BODY COLOUR",13,0xff7fe7ff,true);
        LinearLayout palette=new LinearLayout(this);palette.setGravity(Gravity.CENTER);palette.setOrientation(LinearLayout.HORIZONTAL);
        int[] paletteColors={0xff9be34d,0xff52d9ef,0xffa78bfa,0xffff9b4a,0xffff78b7,0xffffd45a,0xffffffff,0xff26324f};
        String[] paletteNames={"LIME","CYAN","VIOLET","ORANGE","PINK","GOLD","WHITE","DARK"};
        for(int i=0;i<paletteColors.length;i++){final int c=paletteColors[i];Button b=button("●",c);b.setTextColor(c);b.setTextSize(22);b.setBackground(panel(c,0xffd5eaff));LinearLayout.LayoutParams bp=new LinearLayout.LayoutParams(0,dp(42),1);bp.setMargins(dp(2),0,dp(2),0);palette.addView(b,bp);b.setOnClickListener(v->{selectedSkin=String.format(java.util.Locale.US,"#%06X",0xffffff&c);customGLView.setSnakeColor(c);});}
        TextView sideTitle=text("SPLIT BODY HEX COLOURS • LEFT / RIGHT",13,0xff7fe7ff,true);
        LinearLayout sideInputs=new LinearLayout(this);sideInputs.setOrientation(LinearLayout.HORIZONTAL);sideInputs.setGravity(Gravity.CENTER);
        EditText leftHex=new EditText(this);leftHex.setSingleLine(true);leftHex.setText(bodyLeftHex);leftHex.setHint("#RRGGBB");leftHex.setTextColor(Color.WHITE);leftHex.setHintTextColor(0xff9ab2ca);leftHex.setTextSize(14);leftHex.setInputType(android.text.InputType.TYPE_CLASS_TEXT);leftHex.setBackground(panel(0xff0b1c33,0xff42658a));leftHex.setPadding(dp(8),0,dp(8),0);
        EditText rightHex=new EditText(this);rightHex.setSingleLine(true);rightHex.setText(bodyRightHex);rightHex.setHint("#RRGGBB");rightHex.setTextColor(Color.WHITE);rightHex.setHintTextColor(0xff9ab2ca);rightHex.setTextSize(14);rightHex.setInputType(android.text.InputType.TYPE_CLASS_TEXT);rightHex.setBackground(panel(0xff0b1c33,0xff42658a));rightHex.setPadding(dp(8),0,dp(8),0);
        LinearLayout.LayoutParams hx=new LinearLayout.LayoutParams(0,dp(48),1);hx.setMargins(dp(3),0,dp(3),0);sideInputs.addView(leftHex,hx);sideInputs.addView(rightHex,hx);
        TextView foodTitle=text("JUICE INGREDIENTS  •  PICK ANY",13,0xffffd68b,true);
        LinearLayout foods=new LinearLayout(this);foods.setOrientation(LinearLayout.HORIZONTAL);foods.setGravity(Gravity.CENTER);
        String[] foodNames={"🍓 Berry","🥭 Mango","🍋 Lemon","🍇 Grape","🥝 Kiwi"};
        int[] foodColors={0xffe94369,0xffffad32,0xffffe34d,0xff8154d9,0xff76c94c};
        for(int i=0;i<foodNames.length;i++){final int index=i;Button b=button(foodNames[i],0xff294a70);b.setTextSize(10);LinearLayout.LayoutParams fp=new LinearLayout.LayoutParams(0,dp(48),1);fp.setMargins(dp(2),0,dp(2),0);foods.addView(b,fp);b.setOnClickListener(v->{customMixMask|=(1<<index);customGLView.setIngredients(customMixMask);b.setAlpha(.55f);});}
        Button blend=button("BLEND JUICE  ✦  MIX SELECTED FOODS",0xffb56b22);
        Button apply=button("APPLY BODY COLOUR",0xff218d59);
        TextView mixStatus=text("Pick ingredients and blend a new colour.",12,0xffd6e8fb,false);mixStatus.setGravity(Gravity.CENTER);
        blend.setOnClickListener(v->{if(customMixMask==0){Toast.makeText(this,"Pehle kam se kam ek food choose karo",Toast.LENGTH_SHORT).show();return;}int[] cs=foodColors;int rr=0,gg=0,bb=0,n=0;for(int i=0;i<cs.length;i++)if((customMixMask&(1<<i))!=0){rr+=Color.red(cs[i]);gg+=Color.green(cs[i]);bb+=Color.blue(cs[i]);n++;}int mixed=Color.rgb(rr/n,gg/n,bb/n);selectedSkin=String.format(java.util.Locale.US,"#%06X",0xffffff&mixed);customGLView.setSnakeColor(mixed);customGLView.setJuiceColor(mixed);mixStatus.setText("JUICE MIXED!  "+selectedSkin+"  •  Ready to apply");customMixMask=0;customGLView.setIngredients(0);});
        apply.setOnClickListener(v->{
            String lh=leftHex.getText().toString().trim(),rh=rightHex.getText().toString().trim();
            try{
                if(!lh.matches("#[0-9a-fA-F]{6}")||!rh.matches("#[0-9a-fA-F]{6}"))throw new IllegalArgumentException();
                Color.parseColor(lh);Color.parseColor(rh);bodyLeftHex=lh.toUpperCase(java.util.Locale.US);bodyRightHex=rh.toUpperCase(java.util.Locale.US);
                saveData.edit().putString("skin",selectedSkin).putString("body_left_hex",bodyLeftHex).putString("body_right_hex",bodyRightHex).apply();
                Toast.makeText(this,"Left + right body colours saved!",Toast.LENGTH_SHORT).show();
                if(customGLView!=null){customGLView.onPause();customGLView=null;}showMenu();
            }catch(Exception ex){Toast.makeText(this,"Invalid HEX! Example: #FF00AA",Toast.LENGTH_LONG).show();}
        });
        ScrollView scroll=new ScrollView(this);scroll.setFillViewport(false);scroll.setClipToPadding(false);LinearLayout.LayoutParams pp=new LinearLayout.LayoutParams(-1,-2);
        panel.addView(heading);panel.addView(help);addGap(panel,dp(8));panel.addView(paletteTitle);panel.addView(palette,new LinearLayout.LayoutParams(-1,dp(46)));addGap(panel,dp(8));panel.addView(sideTitle);panel.addView(sideInputs,new LinearLayout.LayoutParams(-1,dp(50)));addGap(panel,dp(8));panel.addView(foodTitle);panel.addView(foods,new LinearLayout.LayoutParams(-1,dp(52)));addGap(panel,dp(8));panel.addView(blend,new LinearLayout.LayoutParams(-1,dp(48)));panel.addView(mixStatus);addGap(panel,dp(6));panel.addView(apply,new LinearLayout.LayoutParams(-1,dp(48)));panel.addView(back,new LinearLayout.LayoutParams(-1,dp(44)));
        scroll.addView(panel);FrameLayout.LayoutParams sp=new FrameLayout.LayoutParams(-1,-1);sp.topMargin=dp(270);room.addView(scroll,sp);setContentView(room);
    }

    private static class CustomizerGLView extends GLSurfaceView implements GLSurfaceView.Renderer {
        private final float[] projection=new float[16],view=new float[16],vp=new float[16],model=new float[16],mvp=new float[16];
        private FloatBuffer sphere,cube,cylinder;private int program,posLoc,mvpLoc,modelLoc,colorLoc;private volatile int snakeColor;private volatile int ingredients;private volatile int juiceColor=0xff7acbde;
        CustomizerGLView(android.content.Context c,int color){super(c);snakeColor=color;setEGLContextClientVersion(2);setRenderer(this);setRenderMode(GLSurfaceView.RENDERMODE_CONTINUOUSLY);}
        void setSnakeColor(int c){snakeColor=c;}
        void setIngredients(int m){ingredients=m;}
        void setJuiceColor(int c){juiceColor=c;}
        private FloatBuffer buffer(float[] a){FloatBuffer b=ByteBuffer.allocateDirect(a.length*4).order(ByteOrder.nativeOrder()).asFloatBuffer();b.put(a).position(0);return b;}
        private float[] sphereData(){ArrayList<Float> out=new ArrayList<>();int lat=16,lon=24;for(int y=0;y<lat;y++){float a0=(float)Math.PI*y/lat,a1=(float)Math.PI*(y+1)/lat;for(int x=0;x<lon;x++){float b0=(float)(2*Math.PI*x/lon),b1=(float)(2*Math.PI*(x+1)/lon);float[][] q={{(float)Math.sin(a0)*(float)Math.cos(b0),(float)Math.cos(a0),(float)Math.sin(a0)*(float)Math.sin(b0)},{(float)Math.sin(a1)*(float)Math.cos(b0),(float)Math.cos(a1),(float)Math.sin(a1)*(float)Math.sin(b0)},{(float)Math.sin(a1)*(float)Math.cos(b1),(float)Math.cos(a1),(float)Math.sin(a1)*(float)Math.sin(b1)},{(float)Math.sin(a0)*(float)Math.cos(b1),(float)Math.cos(a0),(float)Math.sin(a0)*(float)Math.sin(b1)}};int[] ix={0,1,2,0,2,3};for(int k:ix){for(int z=0;z<3;z++)out.add(q[k][z]);for(int z=0;z<3;z++)out.add(q[k][z]);}}}float[] r=new float[out.size()];for(int i=0;i<r.length;i++)r[i]=out.get(i);return r;}
        private float[] cubeData(){ArrayList<Float> a=new ArrayList<>();float[][] faces={{0,0,1,-1,-1,1,1,-1,1,1,1,1,-1,1,1},{0,0,-1,1,-1,-1,-1,-1,-1,-1,1,-1,1,1,-1},{1,0,0,1,-1,1,1,-1,-1,1,1,-1,1,1,1},{-1,0,0,-1,-1,-1,-1,-1,1,-1,1,1,-1,1,-1},{0,1,0,-1,1,1,1,1,1,1,1,-1,-1,1,-1},{0,-1,0,-1,-1,-1,1,-1,-1,1,-1,1,-1,-1,1}};int[] ix={0,1,2,0,2,3};for(float[] f:faces){float[][] q={{f[3],f[4],f[5]},{f[6],f[7],f[8]},{f[9],f[10],f[11]},{f[12],f[13],f[14]}};for(int k:ix){for(int z=0;z<3;z++)a.add(q[k][z]);a.add(f[0]);a.add(f[1]);a.add(f[2]);}}float[] r=new float[a.size()];for(int i=0;i<r.length;i++)r[i]=a.get(i);return r;}
        @Override public void onSurfaceCreated(javax.microedition.khronos.opengles.GL10 gl,javax.microedition.khronos.egl.EGLConfig cfg){GLES20.glClearColor(.025f,.06f,.14f,1);String vs="attribute vec3 aPos;attribute vec3 aNormal;uniform mat4 uMVP;uniform mat4 uModel;varying float vLight;void main(){vec3 n=normalize(mat3(uModel)*aNormal);vLight=.35+.65*max(dot(n,normalize(vec3(-.4,.8,1.0))),0.0);gl_Position=uMVP*vec4(aPos,1.0);}";String fs="precision mediump float;uniform vec4 uColor;varying float vLight;void main(){gl_FragColor=vec4(uColor.rgb*vLight,uColor.a);}";int v=shader(GLES20.GL_VERTEX_SHADER,vs),f=shader(GLES20.GL_FRAGMENT_SHADER,fs);program=GLES20.glCreateProgram();GLES20.glAttachShader(program,v);GLES20.glAttachShader(program,f);GLES20.glBindAttribLocation(program,0,"aPos");GLES20.glBindAttribLocation(program,1,"aNormal");GLES20.glLinkProgram(program);posLoc=0;mvpLoc=GLES20.glGetUniformLocation(program,"uMVP");modelLoc=GLES20.glGetUniformLocation(program,"uModel");colorLoc=GLES20.glGetUniformLocation(program,"uColor");sphere=buffer(sphereData());cube=buffer(cubeData());cylinder=buffer(cylinderData());GLES20.glEnable(GLES20.GL_DEPTH_TEST);}
        private int shader(int type,String src){int s=GLES20.glCreateShader(type);GLES20.glShaderSource(s,src);GLES20.glCompileShader(s);return s;}
        private float[] cylinderData(){ArrayList<Float> a=new ArrayList<>();for(int i=0;i<32;i++){double p=2*Math.PI*i/32,q=2*Math.PI*(i+1)/32;float[][] v={{(float)Math.cos(p),-1,(float)Math.sin(p)},{(float)Math.cos(q),-1,(float)Math.sin(q)},{(float)Math.cos(q),1,(float)Math.sin(q)},{(float)Math.cos(p),-1,(float)Math.sin(p)},{(float)Math.cos(q),1,(float)Math.sin(q)},{(float)Math.cos(p),1,(float)Math.sin(p)}};for(float[] x:v){a.add(x[0]);a.add(x[1]);a.add(x[2]);a.add(x[0]);a.add(0f);a.add(x[2]);}}float[] r=new float[a.size()];for(int i=0;i<r.length;i++)r[i]=a.get(i);return r;}
        @Override public void onSurfaceChanged(javax.microedition.khronos.opengles.GL10 gl,int w,int h){GLES20.glViewport(0,0,w,h);Matrix.perspectiveM(projection,0,42,(float)w/Math.max(1,h),.1f,100);Matrix.setLookAtM(view,0,0,3.6f,9.5f,0,1.0f,0,0,1,0);}
        private void object(FloatBuffer mesh,int count,float x,float y,float z,float sx,float sy,float sz,int color){Matrix.setIdentityM(model,0);Matrix.translateM(model,0,x,y,z);Matrix.scaleM(model,0,sx,sy,sz);Matrix.multiplyMM(mvp,0,view,0,model,0);float[] temp=new float[16];Matrix.multiplyMM(temp,0,projection,0,mvp,0);GLES20.glUniformMatrix4fv(mvpLoc,1,false,temp,0);GLES20.glUniformMatrix4fv(modelLoc,1,false,model,0);GLES20.glUniform4f(colorLoc,Color.red(color)/255f,Color.green(color)/255f,Color.blue(color)/255f,Color.alpha(color)/255f);GLES20.glEnableVertexAttribArray(0);GLES20.glEnableVertexAttribArray(1);mesh.position(0);GLES20.glVertexAttribPointer(0,3,GLES20.GL_FLOAT,false,24,mesh);mesh.position(3);GLES20.glVertexAttribPointer(1,3,GLES20.GL_FLOAT,false,24,mesh);GLES20.glDrawArrays(GLES20.GL_TRIANGLES,0,count);}
        @Override public void onDrawFrame(javax.microedition.khronos.opengles.GL10 gl){GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT|GLES20.GL_DEPTH_BUFFER_BIT);GLES20.glUseProgram(program);int white=Color.WHITE;
            object(cube,36,0,-.12f,0,4.7f,.12f,2.1f,0xff203e5e);
            // Original 3D companion pet, built from shaded spheres.
            object(sphere,16*24*6,-2.0f,1.0f,0,.62f,.78f,.5f,0xff56c8a5);
            object(sphere,16*24*6,-2.0f,2.0f,0,.72f,.72f,.62f,0xff65e0bd);
            object(sphere,16*24*6,-2.28f,2.12f,.53f,.12f,.16f,.08f,white);object(sphere,16*24*6,-1.72f,2.12f,.53f,.12f,.16f,.08f,white);
            object(sphere,16*24*6,-2.28f,2.12f,.60f,.055f,.09f,.035f,0xff16263d);object(sphere,16*24*6,-1.72f,2.12f,.60f,.055f,.09f,.035f,0xff16263d);
            object(sphere,16*24*6,-2.0f,1.78f,.58f,.18f,.07f,.05f,0xff164b4b);
            // Custom snake preview beside the pet.
            int sc=snakeColor;for(int i=0;i<9;i++){double a=i*Math.PI/4.5;object(sphere,16*24*6,-.15f+(float)Math.cos(a)*.72f,.72f+(float)Math.sin(a)*.24f,.2f,.23f,.23f,.23f,sc);}object(sphere,16*24*6,.57f,.9f,.2f,.28f,.27f,.25f,sc);
            // 3D blender body, glass jar, lid and juice.
            object(cube,36,1.75f,.25f,0,.62f,.34f,.48f,0xff42627d);
            object(cylinder,32*6,1.75f,1.15f,0,.43f,.72f,.43f,0xff9bd5e8);
            object(cylinder,32*6,1.75f,1.12f,.02f,.34f,.54f,.34f,juiceColor);
            object(cube,36,1.75f,1.93f,0,.47f,.10f,.47f,0xff253d59);
            object(sphere,16*24*6,1.75f,2.13f,0,.12f,.14f,.12f,0xffe2f4ff);
            int[] fc={0xffe94369,0xffffad32,0xffffe34d,0xff8154d9,0xff76c94c};for(int i=0;i<5;i++)if((ingredients&(1<<i))!=0)object(sphere,16*24*6,1.15f+i*.29f,.35f,.72f,.12f,.12f,.12f,fc[i]);
        }
        private int mixColor(int mask){int[] c={0xffe94369,0xffffad32,0xffffe34d,0xff8154d9,0xff76c94c};int r=0,g=0,b=0,n=0;for(int i=0;i<5;i++)if((mask&(1<<i))!=0){r+=Color.red(c[i]);g+=Color.green(c[i]);b+=Color.blue(c[i]);n++;}return n==0?0xff7acbde:Color.rgb(r/n,g/n,b/n);}
    }

    private void selectMenuSkin(){int p=skinPicker==null?-1:skinPicker.getSelectedItemPosition();if(p>=0&&p<skins.length)selectedSkin=skins[p];}

    private void chooseGameMusic(){
        try{
            Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("audio/*");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
            startActivityForResult(intent,PICK_MUSIC_REQUEST);
        }catch(Exception e){Toast.makeText(this,"Music picker unavailable",Toast.LENGTH_SHORT).show();}
    }
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode==PICK_MUSIC_REQUEST&&resultCode==RESULT_OK&&data!=null&&data.getData()!=null){
            Uri uri=data.getData();
            try{
                getContentResolver().takePersistableUriPermission(uri,data.getFlags()&Intent.FLAG_GRANT_READ_URI_PERMISSION);
                saveData.edit().putString("game_music_uri",uri.toString()).apply();
                Toast.makeText(this,"MP3 saved! Press PLAY to start music.",Toast.LENGTH_LONG).show();
            }catch(Exception e){Toast.makeText(this,"Couldn't save music permission",Toast.LENGTH_SHORT).show();}
        }
    }
    private void startGameMusic(){
        stopGameMusic();
        String saved=saveData.getString("game_music_uri",null);
        if(saved==null||saved.length()==0)return;
        try{
            gameMusic=new MediaPlayer();
            gameMusic.setDataSource(this,Uri.parse(saved));
            gameMusic.setLooping(true);
            gameMusic.setVolume(0.72f,0.72f);
            gameMusic.setOnPreparedListener(mp->{if(playing)mp.start();});
            gameMusic.setOnErrorListener((mp,what,extra)->{stopGameMusic();return true;});
            gameMusic.prepareAsync();
        }catch(Exception e){stopGameMusic();Toast.makeText(this,"Couldn't play selected music",Toast.LENGTH_SHORT).show();}
    }
    private void stopGameMusic(){
        if(gameMusic!=null){try{if(gameMusic.isPlaying())gameMusic.stop();}catch(Exception ignored){}try{gameMusic.release();}catch(Exception ignored){}gameMusic=null;}
    }

    private void addGap(LinearLayout l,int h){View v=new View(this);l.addView(v,new LinearLayout.LayoutParams(1,h));}

    private static class Bot { float x,y,angle,speed,targetX,targetY; int score,length; final int color; final ArrayList<float[]> trail=new ArrayList<>(); Bot(float x,float y,float a,float s,int c){this.x=x;this.y=y;angle=a;speed=s;color=c;score=0;length=12;targetX=x+(float)Math.cos(a)*500f;targetY=y+(float)Math.sin(a)*500f;for(int i=0;i<length;i++)trail.add(new float[]{x-(float)Math.cos(a)*i*7.75f,y-(float)Math.sin(a)*i*7.75f});} }
    private static class ScoreEntry { final String name; final int score; ScoreEntry(String n,int s){name=n;score=s;} }
    private void showLeaderboard(ArrayList<ScoreEntry> entries,String mode){
        Collections.sort(entries,(a,b)->Integer.compare(b.score,a.score));
        StringBuilder out=new StringBuilder(mode).append(" TOP 5\n");
        for(int i=0;i<Math.min(5,entries.size());i++){ScoreEntry e=entries.get(i);out.append(i+1).append(". ").append(e.name).append("  ").append(String.format(java.util.Locale.US,"%,d",e.score)).append("\n");}
        String value=out.toString().trim();runOnUiThread(()->{if(leaderboardView!=null)leaderboardView.setText(value);});
    }

    private void startGame(boolean useOnline){
        String savedName=nameInput.getText().toString().trim();if(savedName.length()==0)savedName="Player";
        saveData.edit().putString("player_name",savedName).putString("skin",selectedSkin).apply();
        handler.removeCallbacks(sendLoop);online=useOnline;playing=true;nativeSetHeadStyle(selectedHead);
        try{int lc=Color.parseColor(bodyLeftHex),rc=Color.parseColor(bodyRightHex);nativeSetBodySideColors(Color.red(lc)/255f,Color.green(lc)/255f,Color.blue(lc)/255f,Color.red(rc)/255f,Color.green(rc)/255f,Color.blue(rc)/255f);}catch(Exception ignored){nativeSetBodySideColors(.61f,.89f,.30f,.32f,.85f,.94f);}portalCooldown=0;offlineDead=false;offlineMagnetUntil=0L;offlineFrame=0;nativeSetBoost(false);onlineTrails.clear();localScore=0;localLength=12;angle=0;targetAngle=0;boost=false;playerId="";
        float spawnAngle=random.nextFloat()*6.28318f;float[] spawnPoint=useOnline?new float[]{16800f,16800f}:randomMapPoint(OFFLINE_WORLD_RADIUS*.70f);localX=spawnPoint[0];localY=spawnPoint[1];mapX=localX;mapY=localY;angle=useOnline?0f:spawnAngle;targetAngle=angle;localTrail.clear();localFoods.clear();localCrates.clear();localMagnets.clear();offlineBots.clear();radarEnabled=true;synchronized(mapObjects){mapObjects.clear();}
        for(int i=0;i<localLength;i++)localTrail.add(new float[]{localX-(float)Math.cos(angle)*i*7.75f,localY-(float)Math.sin(angle)*i*7.75f});
        if(!useOnline){int[] botColors={Color.rgb(255,90,90),Color.rgb(90,190,255),Color.rgb(255,190,60),Color.rgb(190,110,255),Color.rgb(70,230,170)};for(int i=0;i<20;i++)offlineBots.add(createOfflineBot(botColors[i%botColors.length]));}
        for(int i=0;i<420;i++)localFoods.add(createOfflineFood());
        for(int i=0;i<24;i++)localCrates.add(randomMapPoint(OFFLINE_WORLD_RADIUS-100f));
        for(int i=0;i<12;i++)localMagnets.add(randomMapPoint(OFFLINE_WORLD_RADIUS-100f));
        surface=new GLSurfaceView(this);surface.setEGLContextClientVersion(2);surface.setPreserveEGLContextOnPause(true);gameRenderer=new SnakerRenderer(this);gameRenderer.setSelectedHead(selectedHead);surface.setRenderer(gameRenderer);surface.setRenderMode(GLSurfaceView.RENDERMODE_CONTINUOUSLY);
        gameLayer=new FrameLayout(this);gameLayer.addView(surface,new FrameLayout.LayoutParams(-1,-1));nameOverlay=new NameOverlay();gameLayer.addView(nameOverlay,new FrameLayout.LayoutParams(-1,-1));
        TextView hud=text("SCORE  0",16,Color.WHITE,true);hud.setPadding(dp(14),dp(9),dp(14),dp(9));hud.setBackground(panel(0xdd102b49,0xff328bd0));scoreView=hud;
        FrameLayout.LayoutParams hp=new FrameLayout.LayoutParams(-2,-2,Gravity.TOP|Gravity.LEFT);hp.setMargins(dp(12),dp(12),0,0);gameLayer.addView(hud,hp);
        leaderboardView=text("LEADERBOARD\nLoading…",11,0xffe8f5ff,true);leaderboardView.setPadding(dp(10),dp(8),dp(10),dp(8));leaderboardView.setBackground(panel(0xdd102b49,0xff328bd0));FrameLayout.LayoutParams lp=new FrameLayout.LayoutParams(dp(190),-2,Gravity.TOP|Gravity.LEFT);lp.setMargins(dp(12),dp(66),0,0);gameLayer.addView(leaderboardView,lp);
        status=text(useOnline?"Connecting…":"OFFLINE MODE",11,Color.WHITE,true);status.setPadding(dp(10),dp(7),dp(10),dp(7));status.setBackground(panel(0xdd102b49,0xff328bd0));
        FrameLayout.LayoutParams sp=new FrameLayout.LayoutParams(-2,-2,Gravity.TOP|Gravity.LEFT);sp.setMargins(dp(12),dp(142),0,0);gameLayer.addView(status,sp);
        Button back=button("MENU",0xff334f70);FrameLayout.LayoutParams bp=new FrameLayout.LayoutParams(dp(82),dp(46),Gravity.TOP|Gravity.RIGHT);bp.setMargins(0,dp(10),dp(10),0);gameLayer.addView(back,bp);back.setOnClickListener(v->showMenu());
        miniMap=new MiniMap();FrameLayout.LayoutParams mp=new FrameLayout.LayoutParams(dp(112),dp(112),Gravity.TOP|Gravity.RIGHT);mp.setMargins(0,dp(64),dp(12),0);gameLayer.addView(miniMap,mp);
        radarButton=button("RADAR ON",0xff176b91);radarButton.setTextSize(10);FrameLayout.LayoutParams rp=new FrameLayout.LayoutParams(dp(88),dp(38),Gravity.TOP|Gravity.RIGHT);rp.setMargins(0,dp(196),dp(18),0);gameLayer.addView(radarButton,rp);radarButton.setOnClickListener(v->{radarEnabled=!radarEnabled;radarButton.setText(radarEnabled?"RADAR ON":"RADAR OFF");nativeSetRadar(radarEnabled,new float[0],localX,localY);});
        Joystick joy=new Joystick();joystickView=joy;FrameLayout.LayoutParams jp=new FrameLayout.LayoutParams(dp(142),dp(142),Gravity.BOTTOM|Gravity.LEFT);jp.setMargins(dp(18),0,0,dp(18));gameLayer.addView(joy,jp);
        Button boostButton=button("⚡\nBOOST",0xff087fb9);boostControlView=boostButton;boostButton.setTextSize(14);FrameLayout.LayoutParams zp=new FrameLayout.LayoutParams(dp(88),dp(88),Gravity.BOTTOM|Gravity.RIGHT);zp.setMargins(0,0,dp(24),dp(26));gameLayer.addView(boostButton,zp);
        boostButton.setOnTouchListener((v,e)->{if(e.getAction()==MotionEvent.ACTION_DOWN){boost=true;nativeSetBoost(true);v.setScaleX(.94f);v.setScaleY(.94f);}if(e.getAction()==MotionEvent.ACTION_UP||e.getAction()==MotionEvent.ACTION_CANCEL){boost=false;nativeSetBoost(false);v.setScaleX(1);v.setScaleY(1);}return true;});
        miniMap.bringToFront();miniMap.setElevation(dp(24));radarButton.bringToFront();hud.bringToFront();status.bringToFront();back.bringToFront();boostButton.bringToFront();joy.bringToFront();
        setContentView(gameLayer);
        startGameMusic();
        if(useOnline)connect();else status.setText("OFFLINE • READY");
        handler.removeCallbacks(sendLoop);handler.post(sendLoop);
    }
    private class Joystick extends View {
        Paint p=new Paint(3);float cx,cy,knobX,knobY;boolean active=false;
        Joystick(){super(NativeGameActivity.this);setLayerType(View.LAYER_TYPE_SOFTWARE,null);}
        protected void onDraw(Canvas c){float r=Math.min(getWidth(),getHeight())*.46f;cx=getWidth()/2f;cy=getHeight()/2f;p.setColor(0x5536bdf4);p.setStyle(Paint.Style.FILL);c.drawCircle(cx,cy,r,p);p.setColor(0xaa83dcff);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(dp(3));c.drawCircle(cx,cy,r,p);p.setStyle(Paint.Style.FILL);p.setColor(0xffd9f4ff);float k=active?Math.min(r*.55f,(float)Math.hypot(knobX-cx,knobY-cy)):0;c.drawCircle(active?knobX:cx,active?knobY:cy,dp(25),p);p.setColor(0x8846a9dc);c.drawCircle(active?knobX:cx,active?knobY:cy,dp(17),p);}
        public boolean onTouchEvent(android.view.MotionEvent e){float x=e.getX(),y=e.getY();if(e.getAction()==MotionEvent.ACTION_DOWN||e.getAction()==MotionEvent.ACTION_MOVE){float dx=x-getWidth()/2f,dy=y-getHeight()/2f,len=(float)Math.hypot(dx,dy),max=getWidth()*.38f,k=len>max?max/len:1;knobX=getWidth()/2f+dx*k;knobY=getHeight()/2f+dy*k;targetAngle=(float)Math.atan2(dy,dx);active=true;invalidate();return true;}if(e.getAction()==MotionEvent.ACTION_UP||e.getAction()==MotionEvent.ACTION_CANCEL){active=false;invalidate();return true;}return true;}
    }

    private static class NameTag {final String name;final float x,y;NameTag(String n,float px,float py){name=n;x=px;y=py;}}
    private class NameOverlay extends View {private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);private volatile ArrayList<NameTag> tags=new ArrayList<>();NameOverlay(){super(NativeGameActivity.this);setLayerType(View.LAYER_TYPE_SOFTWARE,null);}void setTags(ArrayList<NameTag> next){tags=new ArrayList<>(next);postInvalidate();}@Override protected void onDraw(Canvas c){super.onDraw(c);float hh=Math.max(140f,currentCameraHeight),ww=hh*(float)getWidth()/Math.max(1,getHeight()),sx=getWidth()/(ww*2f),sy=getHeight()/(hh*2f);paint.setTypeface(Typeface.DEFAULT_BOLD);paint.setTextSize(dp(12));paint.setTextAlign(Paint.Align.CENTER);for(NameTag tag:tags){float x=getWidth()*.5f+(tag.x-localX)*sx,y=getHeight()*.5f+(tag.y-localY)*sy-dp(34);if(x<-dp(70)||x>getWidth()+dp(70)||y<-dp(24)||y>getHeight()+dp(20))continue;paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(dp(3));paint.setColor(0xdd061426);c.drawText(tag.name,x,y,paint);paint.setStyle(Paint.Style.FILL);paint.setColor(Color.WHITE);c.drawText(tag.name,x,y,paint);}}}
    private class MiniMap extends View {
        private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
        MiniMap(){super(NativeGameActivity.this);setLayerType(View.LAYER_TYPE_SOFTWARE,null);}
        @Override protected void onDraw(Canvas c){
            float w=getWidth(),h=getHeight(),cx=w*.5f,cy=h*.48f,pad=dp(8);
            // Player-centred radar: show only the nearby 6000 x 6000 world area.
            float range=3000f,scale=Math.min((w-pad*2)/(range*2f),(h-pad*2-dp(12))/(range*2f));
            paint.setStyle(Paint.Style.FILL);paint.setColor(0xf209172b);c.drawRoundRect(0,0,w,h,dp(12),dp(12),paint);
            paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(dp(2));paint.setColor(0xff39cfff);c.drawRoundRect(dp(2),dp(2),w-dp(2),h-dp(2),dp(10),dp(10),paint);
            paint.setStrokeWidth(dp(1));paint.setColor(0x6659c9f2);
            c.drawCircle(cx,cy,Math.min(w,h)*.20f,paint);c.drawCircle(cx,cy,Math.min(w,h)*.39f,paint);
            c.drawLine(cx,pad,cx,h-pad-dp(12),paint);c.drawLine(pad,cy,w-pad,cy,paint);
            c.save();c.clipRect(pad,pad,w-pad,h-pad-dp(12));
            synchronized(mapObjects){
                for(float[] o:mapObjects){
                    float dx=o[0]-localX,dy=o[1]-localY;
                    if(Math.abs(dx)>range||Math.abs(dy)>range)continue;
                    float ox=cx+dx*scale,oy=cy+dy*scale;
                    int type=(int)o[2];
                    paint.setStyle(Paint.Style.FILL);
                    paint.setColor(type==1?0xffffad45:type==2?0xff36efff:type==3?0xffff526b:0xffffe16a);
                    float radius=type==3?dp(3.4f):type==1?dp(2.5f):type==2?dp(3):dp(2);
                    c.drawCircle(ox,oy,radius,paint);
                }
            }
            c.restore();
            // Player stays at the centre; white core distinguishes the local snake.
            paint.setStyle(Paint.Style.FILL);paint.setColor(0xff39cfff);c.drawCircle(cx,cy,dp(5),paint);
            paint.setColor(Color.WHITE);c.drawCircle(cx,cy,dp(2),paint);
            paint.setTextSize(dp(8));paint.setTypeface(Typeface.DEFAULT_BOLD);paint.setColor(0xffd7f5ff);
            c.drawText("NEARBY RADAR  •  FOOD  BOT  BOX",dp(7),h-dp(5),paint);
        }
    }
    private void connect(){
        try{
            String raw=nameInput.getText().toString().trim();if(raw.length()==0)raw="Player";
            String name=URLEncoder.encode(raw.length()>16?raw.substring(0,16):raw,"UTF-8");
            String encodedSkin=URLEncoder.encode(selectedSkin,"UTF-8");
            socket=new WebSocketClient(new URI("wss://snaker.mdaliff071.workers.dev/ws?name="+name+"&skin="+encodedSkin)){
                public void onOpen(ServerHandshake h){runOnUiThread(()->status.setText("ONLINE • CONNECTED"));}
                public void onMessage(String m){handleMessage(m);}
                public void onClose(int c,String r,boolean remote){runOnUiThread(()->{if(playing)status.setText("DISCONNECTED");});}
                public void onError(Exception e){runOnUiThread(()->{if(playing)status.setText("CONNECTION ERROR");});}
            };socket.addHeader("X-Snaker-Client","android");socket.connect();
        }catch(Exception e){status.setText("CONNECTION FAILED");}
    }
    private void handleMessage(String raw){
        try{
            JSONObject root=new JSONObject(raw);String type=root.optString("type");
            if("welcome".equals(type)){playerId=root.optString("id");return;}
            if("gameover".equals(type)){JSONArray drops=root.optJSONArray("drops");ArrayList<Float> df=new ArrayList<>();float dx=(float)root.optDouble("x",localX),dy=(float)root.optDouble("y",localY);if(drops!=null)for(int i=0;i<drops.length();i++){JSONObject d=drops.optJSONObject(i);if(d==null)continue;float x=(float)d.optDouble("x"),y=(float)d.optDouble("y"),r=(float)d.optDouble("r",10);int rgb;try{rgb=Color.parseColor(d.optString("color","#ffb52e"));}catch(Exception ex){rgb=Color.YELLOW;}df.add(x);df.add(y);df.add(r);df.add(Color.red(rgb)/255f);df.add(Color.green(rgb)/255f);df.add(Color.blue(rgb)/255f);df.add(0f);df.add((float)Math.max(1,d.optInt("value",d.optInt("multiplier",1))));}localX=dx;localY=dy;nativeSetWorld(new float[0],new float[0],array(df),dx,dy,850,online?33600f:OFFLINE_WORLD_SIZE);runOnUiThread(()->status.setText("YOU DIED • FOOD DROPPED"));return;}
            if(!"state".equals(type))return;
            JSONArray all=root.optJSONArray("players");if(all==null)all=root.optJSONArray("visiblePlayers");if(all==null)return;ArrayList<ScoreEntry> leaderboardEntries=new ArrayList<>();
            JSONArray foodsJson=root.optJSONArray("foods"),magnetsJson=root.optJSONArray("magnetDrops"),cratesJson=root.optJSONArray("crates");ArrayList<Float> p=new ArrayList<>(),t=new ArrayList<>(),f=new ArrayList<>(),radar=new ArrayList<>();ArrayList<float[]> mini=new ArrayList<>();ArrayList<NameTag> nameTags=new ArrayList<>();float cx=16800,cy=16800,cameraHeight=850;
            for(int i=0;i<all.length();i++){JSONObject o=all.optJSONObject(i);if(o==null)continue;String oid=o.optString("id");String playerName=o.optString("name",o.optString("username","Player"));if(playerName==null||playerName.trim().isEmpty())playerName="Player";int playerScore=o.optInt("score");leaderboardEntries.add(new ScoreEntry(playerName,playerScore));float ox=(float)o.optDouble("x"),oy=(float)o.optDouble("y");nameTags.add(new NameTag(playerName,ox,oy));int wanted=Math.min(2400,Math.max(12,12+o.optInt("score")/2));ArrayList<float[]> trail=onlineTrails.get(oid);if(trail==null){trail=new ArrayList<>();onlineTrails.put(oid,trail);}advanceTrailOldestFirst(trail,ox,oy,wanted,7.75f);int off=t.size()/2,cnt=trail.size();for(float[] pt:trail){t.add(pt[0]);t.add(pt[1]);}
                int rgb;try{rgb=Color.parseColor(o.optString("skin","#ffd45a"));}catch(Exception ex){rgb=Color.GREEN;}
                p.add(ox);p.add(oy);p.add(Color.red(rgb)/255f);p.add(Color.green(rgb)/255f);p.add(Color.blue(rgb)/255f);p.add((float)o.optDouble("angle"));p.add((float)off);p.add((float)cnt);p.add((float)playerScore);
                if(oid.equals(playerId)){cx=ox;cy=oy;localX=ox;localY=oy;mapX=ox;mapY=oy;angle=(float)o.optDouble("angle",angle);localScore=o.optInt("score");cameraHeight=scoreCameraHeight(localScore);}else{radar.add(ox);radar.add(oy);mini.add(new float[]{ox,oy,3});}if(oid.equals(playerId)){runOnUiThread(()->{if(miniMap!=null)miniMap.invalidate();});final int sc=o.optInt("score");if(sc>bestScore){bestScore=sc;saveData.edit().putInt("best_score",bestScore).apply();}runOnUiThread(()->scoreView.setText("SCORE  "+sc+"  •  BEST "+bestScore));}
            }
            showLeaderboard(leaderboardEntries,"ONLINE");
            if(foodsJson!=null)for(int i=0;i<foodsJson.length();i++){JSONObject o=foodsJson.optJSONObject(i);if(o==null)continue;float fx=(float)o.optDouble("x"),fy=(float)o.optDouble("y"),fr=(float)o.optDouble("r",9);int foodValue=o.optInt("value",0),shownMultiplier=foodValue>=100?9:foodValue>=25?5:Math.max(1,o.optInt("multiplier",1));if(foodValue>0)fr=Math.max(fr,10+Math.min(24,foodValue*.08f));int rgb;try{rgb=Color.parseColor(o.optString("color","#ff9b4a"));}catch(Exception ex){rgb=Color.YELLOW;}f.add(fx);f.add(fy);f.add(fr);f.add(Color.red(rgb)/255f);f.add(Color.green(rgb)/255f);f.add(Color.blue(rgb)/255f);f.add(0f);f.add((float)shownMultiplier);mini.add(new float[]{fx,fy,0});}
            if(cratesJson!=null)for(int i=0;i<cratesJson.length();i++){JSONObject o=cratesJson.optJSONObject(i);if(o==null)continue;float x=(float)o.optDouble("x"),y=(float)o.optDouble("y");f.add(x);f.add(y);f.add(22f);f.add(.72f);f.add(.43f);f.add(.19f);f.add(1f);f.add(0f);mini.add(new float[]{x,y,1});}
            if(magnetsJson!=null)for(int i=0;i<magnetsJson.length();i++){JSONObject o=magnetsJson.optJSONObject(i);if(o==null)continue;float x=(float)o.optDouble("x"),y=(float)o.optDouble("y");f.add(x);f.add(y);f.add(18f);f.add(.22f);f.add(.82f);f.add(1f);f.add(2f);f.add(0f);mini.add(new float[]{x,y,2});}
            synchronized(mapObjects){mapObjects.clear();mapObjects.addAll(mini);}runOnUiThread(()->{if(miniMap!=null)miniMap.invalidate();});
            JSONObject world=root.optJSONObject("world");float ww=world==null?33600:(float)world.optDouble("w",33600),wh=world==null?33600:(float)world.optDouble("h",33600);
            currentCameraHeight=cameraHeight;if(nameOverlay!=null)nameOverlay.setTags(nameTags);nativeSetRadar(radarEnabled,array(radar),cx,cy);nativeSetWorld(array(p),array(t),array(f),cx,cy,cameraHeight,33600f);
        }catch(Exception ignored){}
    }
    private float[] array(ArrayList<Float> a){float[] r=new float[a.size()];for(int i=0;i<r.length;i++)r[i]=a.get(i);return r;}
    private void advanceTrailNewestFirst(ArrayList<float[]> trail,float x,float y,int maxPoints,float spacing){
        if(trail.isEmpty()){trail.add(new float[]{x,y});return;}
        float[] prev=trail.get(0);float dx=x-prev[0],dy=y-prev[1];
        int steps=Math.max(1,(int)Math.ceil(Math.hypot(dx,dy)/spacing));
        for(int k=1;k<=steps;k++){float f=(float)k/steps;trail.add(0,new float[]{prev[0]+dx*f,prev[1]+dy*f});}
        while(trail.size()>maxPoints)trail.remove(trail.size()-1);
        if(trail.size()>=2&&trail.size()<maxPoints){float[] tail=trail.get(trail.size()-1),near=trail.get(trail.size()-2);float tailDx=tail[0]-near[0],tailDy=tail[1]-near[1],len=(float)Math.hypot(tailDx,tailDy);if(len>0.001f){float ux=tailDx/len,uy=tailDy/len,tx=tail[0],ty=tail[1];while(trail.size()<maxPoints){tx+=ux*spacing;ty+=uy*spacing;trail.add(new float[]{tx,ty});}}}
    }
    private void advanceTrailOldestFirst(ArrayList<float[]> trail,float x,float y,int maxPoints,float spacing){
        if(trail.isEmpty()){trail.add(new float[]{x,y});return;}
        float[] prev=trail.get(trail.size()-1);float dx=x-prev[0],dy=y-prev[1];
        int steps=Math.max(1,(int)Math.ceil(Math.hypot(dx,dy)/spacing));
        for(int k=1;k<=steps;k++){float f=(float)k/steps;trail.add(new float[]{prev[0]+dx*f,prev[1]+dy*f});}
        while(trail.size()>maxPoints)trail.remove(0);
        if(trail.size()>=2&&trail.size()<maxPoints){float[] tail=trail.get(0),near=trail.get(1);float tailDx=tail[0]-near[0],tailDy=tail[1]-near[1],len=(float)Math.hypot(tailDx,tailDy);if(len>0.001f){float ux=tailDx/len,uy=tailDy/len,tx=tail[0],ty=tail[1];while(trail.size()<maxPoints){tx+=ux*spacing;ty+=uy*spacing;trail.add(0,new float[]{tx,ty});}}}
    }
    private float scoreGrowth(int score){return (float)(1.0-Math.exp(-Math.max(0,score)/50000.0));}
    private float scoreCameraHeight(int score){return 420.0f+1100.0f*scoreGrowth(score);}
    private void offlineTick(){
        if(offlineDead)return;
        offlineFrame++;final long now=System.currentTimeMillis();
        float turn=(float)Math.atan2(Math.sin(targetAngle-angle),Math.cos(targetAngle-angle));float bodyScale=(bodyRadiusForScore(localScore)-14f)/110f;float turnLimit=0.16f*(1.0f-0.75f*bodyScale);angle+=Math.max(-turnLimit,Math.min(turnLimit,turn));
        float speed=boost?9.1f:5.1f;localX+=Math.cos(angle)*speed;localY+=Math.sin(angle)*speed;
        if("PORTAL".equals(selectedMode)&&portalCooldown<=0){if(Math.hypot(localX-3600,localY-3600)<70){localX=20400;localY=20400;portalCooldown=30;}else if(Math.hypot(localX-20400,localY-20400)<70){localX=3600;localY=3600;portalCooldown=30;}}if(portalCooldown>0)portalCooldown--;
        float edgeDx=localX-OFFLINE_WORLD_CENTER,edgeDy=localY-OFFLINE_WORLD_CENTER,edgeDist=(float)Math.hypot(edgeDx,edgeDy);if(edgeDist>OFFLINE_WORLD_RADIUS){localX=OFFLINE_WORLD_CENTER+edgeDx/edgeDist*OFFLINE_WORLD_RADIUS;localY=OFFLINE_WORLD_CENTER+edgeDy/edgeDist*OFFLINE_WORLD_RADIUS;angle=(float)Math.atan2(-edgeDy,-edgeDx);targetAngle=angle;}mapX=localX;mapY=localY;if(miniMap!=null)miniMap.invalidate();
        localLength=Math.min(2400,Math.max(12,12+localScore/2));advanceTrailNewestFirst(localTrail,localX,localY,localLength,7.75f);
        if(playerTouchesOwnTrail()){offlineDead=true;spawnDonutDrop(localTrail,localX,localY,localScore);nativeSetBoost(false);if(status!=null)runOnUiThread(()->status.setText("YOU DIED • HIT YOUR BODY"));return;}
        for(int i=localFoods.size()-1;i>=0;i--){float[] food=localFoods.get(i);if(Math.hypot(localX-food[0],localY-food[1])<foodEatRadius(localScore,food[2])){localFoods.remove(i);int value=Math.max(1,Math.round(food[6]));localScore+=value;nativeFoodEaten(food[0],food[1],value);spawnFood();}}
        for(Bot bot:offlineBots)tickBot(bot);
        for(Bot bot:offlineBots){if(playerTouchesBotTrail(bot)){offlineDead=true;spawnDonutDrop(localTrail,localX,localY,localScore);nativeSetBoost(false);if(status!=null)runOnUiThread(()->status.setText("YOU DIED • FOOD DROPPED"));break;}}
        if(!offlineDead)for(int bi=offlineBots.size()-1;bi>=0;bi--){Bot bot=offlineBots.get(bi);if(botTouchesPlayerTrail(bot)){spawnDonutDrop(bot.trail,bot.x,bot.y,bot.score);offlineBots.remove(bi);offlineBots.add(createOfflineBot(bot.color));}}
        for(int ci=localCrates.size()-1;ci>=0;ci--){float[] box=localCrates.get(ci);if(Math.hypot(localX-box[0],localY-box[1])<92f){localCrates.remove(ci);for(int n=0;n<16&&localFoods.size()<436;n++)localFoods.add(createOfflineFood());localCrates.add(randomMapPoint(OFFLINE_WORLD_RADIUS-100f));nativeFoodEaten(box[0],box[1],16);}}
        for(int mi=localMagnets.size()-1;mi>=0;mi--){float[] magnet=localMagnets.get(mi);if(Math.hypot(localX-magnet[0],localY-magnet[1])<76f){localMagnets.remove(mi);localMagnets.add(randomMapPoint(OFFLINE_WORLD_RADIUS-100f));offlineMagnetUntil=now+8000L;nativeFoodEaten(magnet[0],magnet[1],10);}}
        if(now<offlineMagnetUntil){for(float[] food:localFoods){float dx=localX-food[0],dy=localY-food[1],d2=dx*dx+dy*dy;if(d2<900f*900f&&d2>100f){float d=(float)Math.sqrt(d2),pull=Math.min(18f,Math.max(3f,(900f-d)*0.018f));food[0]+=dx/d*pull;food[1]+=dy/d*pull;}}}
        ArrayList<Float> tr=new ArrayList<>(),pl=new ArrayList<>(),targets=new ArrayList<>();ArrayList<NameTag> nameTags=new ArrayList<>();if(!offlineDead)for(float[] pt:localTrail){tr.add(pt[0]);tr.add(pt[1]);}
        if(!offlineDead){nameTags.add(new NameTag(saveData.getString("player_name","Player"),localX,localY));int skin=Color.parseColor(selectedSkin);pl.add(localX);pl.add(localY);pl.add(Color.red(skin)/255f);pl.add(Color.green(skin)/255f);pl.add(Color.blue(skin)/255f);pl.add(angle);pl.add(0f);pl.add((float)localTrail.size());pl.add((float)localScore);}
        for(Bot bot:offlineBots){nameTags.add(new NameTag("BOT",bot.x,bot.y));int off=tr.size()/2;for(float[] pt:bot.trail){tr.add(pt[0]);tr.add(pt[1]);}pl.add(bot.x);pl.add(bot.y);pl.add(Color.red(bot.color)/255f);pl.add(Color.green(bot.color)/255f);pl.add(Color.blue(bot.color)/255f);pl.add(bot.angle);pl.add((float)off);pl.add((float)bot.trail.size());pl.add((float)bot.score);targets.add(bot.x);targets.add(bot.y);}
        float[] players=array(pl);currentCameraHeight=scoreCameraHeight(localScore);if(nameOverlay!=null)nameOverlay.setTags(nameTags);nativeSetRadar(radarEnabled,array(targets),localX,localY);
        ArrayList<Float> f=new ArrayList<>();ArrayList<float[]> mini=new ArrayList<>();for(Bot bot:offlineBots)mini.add(new float[]{bot.x,bot.y,3});for(float[] food:localFoods){f.add(food[0]);f.add(food[1]);f.add(food[2]);f.add(food[3]);f.add(food[4]);f.add(food[5]);f.add(0f);f.add(food[6]);mini.add(new float[]{food[0],food[1],0});}for(float[] box:localCrates){f.add(box[0]);f.add(box[1]);f.add(22f);f.add(.72f);f.add(.43f);f.add(.19f);f.add(1f);f.add(0f);mini.add(new float[]{box[0],box[1],1});}for(float[] magnet:localMagnets){f.add(magnet[0]);f.add(magnet[1]);f.add(18f);f.add(.22f);f.add(.82f);f.add(1f);f.add(2f);f.add(0f);mini.add(new float[]{magnet[0],magnet[1],2});}synchronized(mapObjects){mapObjects.clear();mapObjects.addAll(mini);}nativeSetWorld(players,array(tr),array(f),localX,localY,scoreCameraHeight(localScore),OFFLINE_WORLD_SIZE);
        if(localScore>bestScore){bestScore=localScore;saveData.edit().putInt("best_score",bestScore).apply();}
        scoreView.setText("SCORE  "+localScore+"  •  BEST "+bestScore);
        ArrayList<ScoreEntry> entries=new ArrayList<>();entries.add(new ScoreEntry("YOU",localScore));for(int i=0;i<offlineBots.size();i++)entries.add(new ScoreEntry(String.format(java.util.Locale.US,"BOT %02d",i+1),offlineBots.get(i).score));showLeaderboard(entries,"OFFLINE");
    }
    private int randomFoodMultiplier(){float roll=random.nextFloat();return roll<.035f?10:roll<.12f?5:roll<.30f?2:1;}
    private float[] randomMapPoint(float maxRadius){float a=random.nextFloat()*6.28318f,d=(float)Math.sqrt(random.nextFloat())*maxRadius;return new float[]{OFFLINE_WORLD_CENTER+(float)Math.cos(a)*d,OFFLINE_WORLD_CENTER+(float)Math.sin(a)*d};}
    private Bot createOfflineBot(int color){float[] p=null;int attempts=0;do{p=randomMapPoint(OFFLINE_WORLD_RADIUS*.70f);attempts++;}while(!offlineSpawnClear(p[0],p[1],null)&&attempts<2000);return new Bot(p[0],p[1],random.nextFloat()*6.28318f,5.1f,color);}
    private boolean offlineSpawnClear(float x,float y,Bot ignore){float headClear=headRadiusForScore(0)+headRadiusForScore(localScore)+120f;if(Math.hypot(x-localX,y-localY)<headClear)return false;float playerTrailClear=headRadiusForScore(0)+bodyRadiusForScore(localScore)+120f;if(!localTrail.isEmpty()&&touchesTrail(x,y,localTrail,0,playerTrailClear))return false;for(Bot other:offlineBots){if(other==ignore)continue;if(Math.hypot(x-other.x,y-other.y)<headRadiusForScore(0)+headRadiusForScore(other.score)+120f)return false;if(!other.trail.isEmpty()&&touchesTrail(x,y,other.trail,0,headRadiusForScore(0)+bodyRadiusForScore(other.score)+120f))return false;}return true;}
    private boolean offlineFoodSpawnClear(float x,float y,float radius){float playerClear=headRadiusForScore(localScore)+bodyRadiusForScore(localScore)+radius+55f;if(Math.hypot(x-localX,y-localY)<playerClear)return false;if(!localTrail.isEmpty()&&touchesTrail(x,y,localTrail,0,bodyRadiusForScore(localScore)+radius+28f))return false;for(Bot bot:offlineBots){float clear=headRadiusForScore(bot.score)+bodyRadiusForScore(bot.score)+radius+55f;if(Math.hypot(x-bot.x,y-bot.y)<clear)return false;if(!bot.trail.isEmpty()&&touchesTrail(x,y,bot.trail,0,bodyRadiusForScore(bot.score)+radius+28f))return false;}return true;}
    private float[] createOfflineFood(){int m=randomFoodMultiplier();float r=m==10?9f:m==5?8f:m==2?7f:4f+random.nextFloat()*2f;float[] q=randomMapPoint(OFFLINE_WORLD_RADIUS-30f);for(int attempt=0;attempt<28;attempt++){q=randomMapPoint(OFFLINE_WORLD_RADIUS-30f);if(Math.hypot(q[0]-OFFLINE_WORLD_CENTER,q[1]-OFFLINE_WORLD_CENTER)>760f&&offlineFoodSpawnClear(q[0],q[1],r))break;}float red=m==10?1f:m==5?1f:m==2?.33f:.45f,green=m==10?.29f:m==5?.71f:m==2?.91f:.78f,blue=m==10?.85f:m==5?.18f:m==2?1f:.55f;return new float[]{q[0],q[1],r,red,green,blue,m};}
    private void spawnFood(){if(localFoods.size()<420)localFoods.add(createOfflineFood());}
    private void spawnDonutDrop(ArrayList<float[]> body,float x,float y,int score){int count=Math.max(4,body==null?4:body.size()/12);int total=Math.max(0,score),each=total/count,extra=total%count;for(int i=0;i<count;i++){float[] point=(body!=null&&!body.isEmpty())?body.get(Math.min(body.size()-1,(int)((long)i*body.size()/count))):new float[]{x,y};float a=(float)(i*2.3999632),d=5+(i%5)*3;int points=each+(i<extra?1:0);float multiplier=Math.max(1,points/10f);float radius=10f+Math.min(20,points/10)*1.7f;localFoods.add(new float[]{Math.max(100,Math.min(33500,point[0]+(float)Math.cos(a)*d)),Math.max(100,Math.min(33500,point[1]+(float)Math.sin(a)*d)),radius,1f,.62f,.18f,multiplier});}}
    private float pointSegmentDistanceSq(float px,float py,float ax,float ay,float bx,float by){float vx=bx-ax,vy=by-ay,wx=px-ax,wy=py-ay,len=vx*vx+vy*vy,t=len==0?0:Math.max(0,Math.min(1,(wx*vx+wy*vy)/len));float dx=px-(ax+t*vx),dy=py-(ay+t*vy);return dx*dx+dy*dy;}
    private boolean touchesTrail(float x,float y,ArrayList<float[]> trail,int start,float radius){float limit=radius*radius;for(int i=Math.max(0,start);i<trail.size();i++){float[] a=trail.get(i),b=trail.get(Math.min(trail.size()-1,i+1));if(pointSegmentDistanceSq(x,y,a[0],a[1],b[0],b[1])<=limit)return true;}return false;}
    private float bodyRadiusForScore(int score){return 14f+110f*scoreGrowth(score);}
    private float foodEatRadius(int score,float foodRadius){return Math.max(headRadiusForScore(score),bodyRadiusForScore(score))*0.90f+foodRadius;}
    private float headRadiusForScore(int score){return 28f+150f*scoreGrowth(score);}
    private boolean playerTouchesOwnTrail(){float radius=(headRadiusForScore(localScore)+bodyRadiusForScore(localScore))*0.82f;int skip=(int)Math.ceil((radius*2.8f+7.75f*4.0f)/7.75f)+6;return touchesTrail(localX,localY,localTrail,skip,radius);}
    private boolean botTouchesPlayerTrail(Bot b){float headSum=headRadiusForScore(b.score)+headRadiusForScore(localScore);return Math.hypot(b.x-localX,b.y-localY)<headSum||touchesTrail(b.x,b.y,localTrail,0,headRadiusForScore(b.score)+bodyRadiusForScore(localScore));}
    private boolean playerTouchesBotTrail(Bot b){float headSum=headRadiusForScore(localScore)+headRadiusForScore(b.score);return Math.hypot(b.x-localX,b.y-localY)<headSum||touchesTrail(localX,localY,b.trail,0,headRadiusForScore(localScore)+bodyRadiusForScore(b.score));}
    private void tickBot(Bot b){
        if(offlineFrame%6==0){float best=Float.MAX_VALUE,tx=b.x+(float)Math.cos(b.angle)*500,ty=b.y+(float)Math.sin(b.angle)*500;for(int fi=0;fi<localFoods.size();fi+=2){float[] food=localFoods.get(fi);float dx=food[0]-b.x,dy=food[1]-b.y,d=dx*dx+dy*dy;if(d<best){best=d;tx=food[0];ty=food[1];}}b.targetX=tx;b.targetY=ty;}
        float desired=(float)Math.atan2(b.targetY-b.y,b.targetX-b.x),turn=(float)Math.atan2(Math.sin(desired-b.angle),Math.cos(desired-b.angle));
        if(b.x<900||b.x>23100||b.y<900||b.y>23100){float center=(float)Math.atan2(OFFLINE_WORLD_CENTER-b.y,OFFLINE_WORLD_CENTER-b.x);turn+=(float)Math.atan2(Math.sin(center-b.angle),Math.cos(center-b.angle))*1.7f;}
        float nearest=(float)Math.hypot(localX-b.x,localY-b.y);if(nearest<180){float away=(float)Math.atan2(b.y-localY,b.x-localX);turn+=(float)Math.atan2(Math.sin(away-b.angle),Math.cos(away-b.angle))*1.3f;}
        for(Bot other:offlineBots)if(other!=b){float d=(float)Math.hypot(other.x-b.x,other.y-b.y);if(d<100){float away=(float)Math.atan2(b.y-other.y,b.x-other.x);turn+=(float)Math.atan2(Math.sin(away-b.angle),Math.cos(away-b.angle))*.7f;}}
        b.angle+=Math.max(-.16f,Math.min(.16f,turn))*.37f;b.x+=Math.cos(b.angle)*b.speed;b.y+=Math.sin(b.angle)*b.speed;float bdX=b.x-OFFLINE_WORLD_CENTER,bdY=b.y-OFFLINE_WORLD_CENTER,bd=(float)Math.hypot(bdX,bdY);if(bd>OFFLINE_WORLD_RADIUS){b.x=OFFLINE_WORLD_CENTER+bdX/bd*OFFLINE_WORLD_RADIUS;b.y=OFFLINE_WORLD_CENTER+bdY/bd*OFFLINE_WORLD_RADIUS;b.angle=(float)Math.atan2(-bdY,-bdX);}
        b.length=Math.min(2400,Math.max(12,12+b.score/2));advanceTrailNewestFirst(b.trail,b.x,b.y,b.length,7.75f);
        if((offlineFrame&1)==0){for(int i=localFoods.size()-1;i>=0;i--){float[] food=localFoods.get(i);if(Math.hypot(b.x-food[0],b.y-food[1])<foodEatRadius(b.score,food[2])){localFoods.remove(i);b.score+=Math.max(1,Math.round(food[6]));spawnFood();break;}}}
    }
    private final Runnable sendLoop=new Runnable(){public void run(){if(!running||!playing)return;if("ROTATE".equals(selectedMode))targetAngle+=0.037f;if(online){try{if(socket!=null&&socket.isOpen())socket.send("{\"angle\":"+targetAngle+",\"boost\":"+boost+",\"skin\":\""+selectedSkin+"\"}");}catch(Exception ignored){}}else offlineTick();handler.postDelayed(this,33);}};
    @Override protected void onDestroy(){running=false;playing=false;handler.removeCallbacks(sendLoop);stopGameMusic();if(socket!=null)socket.close();super.onDestroy();}
    
    @Override public void onBackPressed(){if(customGLView!=null){customGLView.onPause();customGLView=null;showMenu();}else if(playing)showMenu();else super.onBackPressed();}
}
