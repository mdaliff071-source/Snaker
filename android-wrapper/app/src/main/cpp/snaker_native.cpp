#include <jni.h>
#include <GLES2/gl2.h>
#include <vector>
#include <mutex>
#include <cmath>
#include <algorithm>
#include <atomic>
#include <cstdlib>
#include <utility>

static std::mutex dataMutex;
static std::vector<float> players,trails,foods;
static float camX=16800,camY=16800,camHeight=850,renderHeight=850,worldSize=33600,renderCamX=16800,renderCamY=16800;
static bool cameraInitialized=false;
static GLuint program=0,headTex=0,bodyTex=0,bgTex=0;
static GLint colorLoc=-1,viewLoc=-1,useTexLoc=-1,timeLoc=-1;
static std::atomic<bool> boostActive(false);
static std::atomic<int> headStyle(0);
static std::atomic<float> bodyLeftR(.61f),bodyLeftG(.89f),bodyLeftB(.30f),bodyRightR(.32f),bodyRightG(.85f),bodyRightB(.94f);
struct BoostParticle { float x,y,vx,vy,life,maxLife,size; };
static std::vector<BoostParticle> boostParticles;
static std::vector<BoostParticle> eatParticles;
static float animationTime=0.0f;
static std::vector<float> radarTargets;
static float radarX=16800,radarY=16800;
static std::atomic<bool> radarEnabled(false);
static unsigned int particleSeed=0x51A7u;
static float particleRand(){particleSeed^=particleSeed<<13;particleSeed^=particleSeed>>17;particleSeed^=particleSeed<<5;return (particleSeed&0x00ffffffu)/16777215.0f;}
static const char* vs="attribute vec2 aPos; attribute vec2 aUV; uniform vec4 uView; varying vec2 vUV; void main(){vec2 p=(aPos-uView.xy)/uView.zw;gl_Position=vec4(p.x,-p.y,0.0,1.0);vUV=aUV;}";
static const char* fs="precision mediump float; uniform vec4 uColor; uniform sampler2D uTexture; uniform float uUseTex; uniform float uTime; varying vec2 vUV; void main(){vec4 c=uColor;if(uUseTex>0.5)c*=texture2D(uTexture,vUV);float sweep=0.035*sin(gl_FragCoord.x*0.012+gl_FragCoord.y*0.008+uTime*1.7);float rim=0.018*cos(gl_FragCoord.y*0.025-uTime);c.rgb*=1.0+sweep+rim;gl_FragColor=c;}";
static GLuint compile(GLenum type,const char* src){GLuint s=glCreateShader(type);glShaderSource(s,1,&src,nullptr);glCompileShader(s);return s;}
static void initGL(){if(program)return;GLuint v=compile(GL_VERTEX_SHADER,vs),f=compile(GL_FRAGMENT_SHADER,fs);program=glCreateProgram();glAttachShader(program,v);glAttachShader(program,f);glBindAttribLocation(program,0,"aPos");glBindAttribLocation(program,1,"aUV");glLinkProgram(program);glDeleteShader(v);glDeleteShader(f);colorLoc=glGetUniformLocation(program,"uColor");viewLoc=glGetUniformLocation(program,"uView");useTexLoc=glGetUniformLocation(program,"uUseTex");timeLoc=glGetUniformLocation(program,"uTime");}
static GLuint makeTexture(JNIEnv* env,jintArray pixels,jint w,jint h){
 if(!pixels||w<=0||h<=0)return 0;jsize n=env->GetArrayLength(pixels);if(n<w*h)return 0;
 std::vector<jint> argb((size_t)w*h);env->GetIntArrayRegion(pixels,0,w*h,argb.data());std::vector<unsigned char> rgba((size_t)w*h*4);
 for(int i=0;i<w*h;i++){jint c=argb[i];rgba[i*4]=(c>>16)&255;rgba[i*4+1]=(c>>8)&255;rgba[i*4+2]=c&255;rgba[i*4+3]=(c>>24)&255;}
 GLuint t;glGenTextures(1,&t);glBindTexture(GL_TEXTURE_2D,t);glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR);glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE);glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA,w,h,0,GL_RGBA,GL_UNSIGNED_BYTE,rgba.data());return t;
}
static void draw(const std::vector<float>& xy,GLenum mode,float r,float g,float b,float alpha=1.0f){
 if(xy.empty())return;glUseProgram(program);glUniform4f(colorLoc,r,g,b,std::max(0.0f,std::min(1.0f,alpha)));glUniform1f(useTexLoc,0);glUniform1f(timeLoc,animationTime);glVertexAttribPointer(0,2,GL_FLOAT,GL_FALSE,0,xy.data());glEnableVertexAttribArray(0);glDisableVertexAttribArray(1);glDrawArrays(mode,0,(GLsizei)xy.size()/2);
}
static void drawTextured(const std::vector<float>& xy,const std::vector<float>& uv,GLenum mode,GLuint tex,float r,float g,float b){
 if(xy.empty()||!tex)return;glUseProgram(program);glUniform4f(colorLoc,r,g,b,1);glUniform1f(useTexLoc,1);glUniform1f(timeLoc,animationTime);glActiveTexture(GL_TEXTURE0);glBindTexture(GL_TEXTURE_2D,tex);glUniform1i(glGetUniformLocation(program,"uTexture"),0);glVertexAttribPointer(0,2,GL_FLOAT,GL_FALSE,0,xy.data());glEnableVertexAttribArray(0);glVertexAttribPointer(1,2,GL_FLOAT,GL_FALSE,0,uv.data());glEnableVertexAttribArray(1);glDrawArrays(mode,0,(GLsizei)xy.size()/2);glDisableVertexAttribArray(1);
}
static std::vector<float> circle(float x,float y,float radius){std::vector<float> v;v.reserve(52);v.push_back(x);v.push_back(y);for(int i=0;i<=24;i++){float a=6.2831853f*i/24;v.push_back(x+cosf(a)*radius);v.push_back(y+sinf(a)*radius);}return v;}
static void drawStrawberry(float x,float y,float r,float cr,float cg,float cb,float pulse){
 std::vector<float> berry={x,y,
 x-r*.72f,y-r*.22f,x-r*.62f,y-r*.62f,x-r*.28f,y-r*.78f,
 x,y-r*.62f,x+r*.28f,y-r*.78f,x+r*.62f,y-r*.62f,
 x+r*.72f,y-r*.22f,x+r*.55f,y+r*.36f,x,y+r*.96f,
 x-r*.55f,y+r*.36f,x-r*.72f,y-r*.22f};
 for(size_t i=2;i+1<berry.size();i+=2){berry[i]=x+(berry[i]-x)*pulse;berry[i+1]=y+(berry[i+1]-y)*pulse;}
 draw(berry,GL_TRIANGLE_FAN,cr,cg,cb);
 std::vector<float> leaves={x,y-r*.55f,x-r*.18f,y-r*.92f,x-r*.48f,y-r*.80f,
 x,y-r*.55f,x-r*.05f,y-r*1.02f,x+r*.08f,y-r*.78f,
 x,y-r*.55f,x+r*.22f,y-r*.94f,x+r*.50f,y-r*.76f};
 draw(leaves,GL_TRIANGLES,.20f,.82f,.30f);
 const float seeds[7][2]={{-.36f,-.30f},{0,-.35f},{.36f,-.30f},{-.24f,.08f},{.24f,.08f},{-.12f,.48f},{.12f,.48f}};
 for(const auto &s:seeds)draw(circle(x+s[0]*r,y+s[1]*r,r*.055f),GL_TRIANGLE_FAN,1.0f,.88f,.48f);
 draw(circle(x-r*.27f,y-r*.36f,r*.10f),GL_TRIANGLE_FAN,1.0f,.72f,.66f);
}
static void drawSpaceFood(float x,float y,float r,float cr,float cg,float cb,float pulse){
 // Bright glossy orb food, matching the reference game's simple glowing pellets.
 float rr=r*.92f*pulse;
 draw(circle(x,y,rr*2.05f),GL_TRIANGLE_FAN,cr*.45f,cg*.45f,cb*.45f,.10f);
 draw(circle(x,y,rr*1.55f),GL_TRIANGLE_FAN,cr,cg,cb,.18f);
 draw(circle(x,y,rr*1.12f),GL_TRIANGLE_FAN,cr*.72f,cg*.72f,cb*.72f,.95f);
 draw(circle(x-r*.12f,y+r*.10f,rr*.78f),GL_TRIANGLE_FAN,cr,cg,cb,.98f);
 draw(circle(x-r*.28f,y-r*.30f,rr*.30f),GL_TRIANGLE_FAN,1.0f,1.0f,1.0f,.82f);
 draw(circle(x+r*.23f,y+r*.28f,rr*.12f),GL_TRIANGLE_FAN,1.0f,1.0f,1.0f,.42f);
}
static std::vector<float> ribbon(const std::vector<float>& pts,int off,int count,float radius,std::vector<float>& uv){
 std::vector<float> v;if(count<2)return v;
 const int steps=2;int samples=(count-1)*steps+1;v.reserve((size_t)samples*4);uv.reserve((size_t)samples*4);
 auto point=[&](int idx,int axis){idx=std::max(0,std::min(count-1,idx));return pts[(off+idx)*2+axis];};
 for(int k=0;k<samples;k++){
  float pos=(float)k/steps;int i=std::min(count-2,(int)pos);float t=pos-i,t2=t*t,t3=t2*t;
  float x=.5f*((2*point(i,0))+(-point(i-1,0)+point(i+1,0))*t+(2*point(i-1,0)-5*point(i,0)+4*point(i+1,0)-point(i+2,0))*t2+(-point(i-1,0)+3*point(i,0)-3*point(i+1,0)+point(i+2,0))*t3);
  float y=.5f*((2*point(i,1))+(-point(i-1,1)+point(i+1,1))*t+(2*point(i-1,1)-5*point(i,1)+4*point(i+1,1)-point(i+2,1))*t2+(-point(i-1,1)+3*point(i,1)-3*point(i+1,1)+point(i+2,1))*t3);
  float dx=point(i+1,0)-point(i,0),dy=point(i+1,1)-point(i,1),len=sqrtf(dx*dx+dy*dy);if(len<.0001f){dx=1;dy=0;len=1;}
  float nx=-dy/len,ny=dx/len,u=(float)k/(samples-1);
  float rr=radius; // Constant width: head end and tail end stay even.
  v.push_back(x+nx*rr);v.push_back(y+ny*rr);v.push_back(x-nx*rr);v.push_back(y-ny*rr);
  uv.push_back(u);uv.push_back(0);uv.push_back(u);uv.push_back(1);
 }
 return v;
}
static void drawCatPaw(float x,float y,float tx,float ty,float size,float r,float g,float b){
 float len=sqrtf(tx*tx+ty*ty);if(len<.0001f){tx=1;ty=0;len=1;}tx/=len;ty/=len;float nx=-ty,ny=tx;
 auto pt=[&](float along,float across){return std::pair<float,float>{x+tx*along+nx*across,y+ty*along+ny*across};};
 auto blob=[&](float along,float across,float rx,float ry){auto c=pt(along,across);draw(circle(c.first,c.second,(rx+ry)*.5f),GL_TRIANGLE_FAN,r,g,b);};
 // Four toe beans and one broad heel pad, aligned to the snake's travel direction.
 blob(size*.30f,-size*.48f,size*.23f,size*.23f);
 blob(size*.43f,-size*.16f,size*.24f,size*.24f);
 blob(size*.43f,size*.18f,size*.24f,size*.24f);
 blob(size*.28f,size*.49f,size*.22f,size*.22f);
 blob(-size*.22f,0,size*.37f,size*.31f);
}
extern "C" JNIEXPORT void JNICALL Java_com_mdaliff_snaker_SnakerRenderer_nativeOnContextCreated(JNIEnv*,jclass){program=0;headTex=0;bodyTex=0;bgTex=0;colorLoc=-1;viewLoc=-1;useTexLoc=-1;timeLoc=-1;boostParticles.clear();eatParticles.clear();radarTargets.clear();initGL();}
extern "C" JNIEXPORT void JNICALL Java_com_mdaliff_snaker_NativeGameActivity_nativeSetBoost(JNIEnv*,jobject,jboolean active){boostActive.store(active==JNI_TRUE);}
extern "C" JNIEXPORT void JNICALL Java_com_mdaliff_snaker_NativeGameActivity_nativeSetHeadStyle(JNIEnv*,jobject,jint style){headStyle.store(std::max(0,std::min(43,(int)style)));}
extern "C" JNIEXPORT void JNICALL Java_com_mdaliff_snaker_NativeGameActivity_nativeSetBodySideColors(JNIEnv*,jobject,jfloat lr,jfloat lg,jfloat lb,jfloat rr,jfloat rg,jfloat rb){bodyLeftR.store(std::max(0.0f,std::min(1.0f,lr)));bodyLeftG.store(std::max(0.0f,std::min(1.0f,lg)));bodyLeftB.store(std::max(0.0f,std::min(1.0f,lb)));bodyRightR.store(std::max(0.0f,std::min(1.0f,rr)));bodyRightG.store(std::max(0.0f,std::min(1.0f,rg)));bodyRightB.store(std::max(0.0f,std::min(1.0f,rb)));}
extern "C" JNIEXPORT void JNICALL Java_com_mdaliff_snaker_NativeGameActivity_nativeSetRadar(JNIEnv* env,jobject,jboolean active,jfloatArray targets,jfloat x,jfloat y){radarEnabled.store(active==JNI_TRUE);std::lock_guard<std::mutex> lock(dataMutex);radarTargets.clear();if(targets){jsize n=env->GetArrayLength(targets);radarTargets.resize(n);if(n)env->GetFloatArrayRegion(targets,0,n,radarTargets.data());}radarX=x;radarY=y;}
extern "C" JNIEXPORT void JNICALL Java_com_mdaliff_snaker_NativeGameActivity_nativeFoodEaten(JNIEnv*,jobject,jfloat x,jfloat y,jint value){for(int i=0;i<18&&eatParticles.size()<160;i++){float a=particleRand()*6.2831853f,s=1.5f+particleRand()*4.0f;BoostParticle q;q.x=x;q.y=y;q.vx=cosf(a)*s;q.vy=sinf(a)*s;q.life=q.maxLife=.25f+particleRand()*.35f;q.size=2.0f+particleRand()*4.0f;eatParticles.push_back(q);}}
extern "C" JNIEXPORT void JNICALL Java_com_mdaliff_snaker_SnakerRenderer_nativeSetBackground(JNIEnv* env,jclass,jintArray px,jint w,jint h){if(bgTex)glDeleteTextures(1,&bgTex);bgTex=makeTexture(env,px,w,h);}
extern "C" JNIEXPORT void JNICALL Java_com_mdaliff_snaker_SnakerRenderer_nativeSetTextures(JNIEnv* env,jclass,jintArray h,jint hw,jint hh,jintArray b,jint bw,jint bh){initGL();if(headTex)glDeleteTextures(1,&headTex);if(bodyTex)glDeleteTextures(1,&bodyTex);headTex=makeTexture(env,h,hw,hh);bodyTex=makeTexture(env,b,bw,bh);}
extern "C" JNIEXPORT void JNICALL Java_com_mdaliff_snaker_SnakerRenderer_nativeSetHeadTexture(JNIEnv* env,jclass,jintArray px,jint w,jint h){initGL();if(headTex)glDeleteTextures(1,&headTex);headTex=makeTexture(env,px,w,h);}
extern "C" JNIEXPORT void JNICALL Java_com_mdaliff_snaker_NativeGameActivity_nativeSetWorld(JNIEnv* env,jobject,jfloatArray p,jfloatArray t,jfloatArray f,jfloat cx,jfloat cy,jfloat cameraHeight,jfloat newWorldSize){
 std::lock_guard<std::mutex> lock(dataMutex);auto cp=[&](jfloatArray a,std::vector<float>& o){jsize n=a?env->GetArrayLength(a):0;o.resize(n);if(n)env->GetFloatArrayRegion(a,0,n,o.data());};cp(p,players);cp(t,trails);cp(f,foods);camX=cx;camY=cy;camHeight=std::max(140.0f,std::min(2400.0f,cameraHeight));worldSize=std::max(1000.0f,newWorldSize);
}
static void drawFoodDigit(float x,float y,int digit,float scale){
 static const int segs[10][7]={{1,1,1,1,1,1,0},{0,1,1,0,0,0,0},{1,1,0,1,1,0,1},{1,1,1,1,0,0,1},{0,1,1,0,0,1,1},{1,0,1,1,0,1,1},{1,0,1,1,1,1,1},{1,1,1,0,0,0,0},{1,1,1,1,1,1,1},{1,1,1,1,0,1,1}};
 if(digit<0||digit>9)return;float w=7*scale,h=10*scale;std::vector<float> v;auto line=[&](float ax,float ay,float bx,float by){v.push_back(ax);v.push_back(ay);v.push_back(bx);v.push_back(by);};
 if(segs[digit][0])line(x,y,x+w,y);if(segs[digit][1])line(x+w,y,x+w,y+h*.5f);if(segs[digit][2])line(x+w,y+h*.5f,x+w,y+h);if(segs[digit][3])line(x,y+h,x+w,y+h);if(segs[digit][4])line(x,y+h*.5f,x,y+h);if(segs[digit][5])line(x,y,x,y+h*.5f);if(segs[digit][6])line(x,y+h*.5f,x+w,y+h*.5f);draw(v,GL_LINES,1.0f,.96f,.72f);
}
extern "C" JNIEXPORT void JNICALL Java_com_mdaliff_snaker_SnakerRenderer_nativeRender(JNIEnv*,jobject,jint w,jint h){
 initGL();glViewport(0,0,w,h);glEnable(GL_BLEND);glBlendFunc(GL_SRC_ALPHA,GL_ONE_MINUS_SRC_ALPHA);glClearColor(.012f,.035f,.105f,1);glClear(GL_COLOR_BUFFER_BIT);animationTime+=1.0f/60.0f;
 float aspect=(float)w/std::max(1,h),hh=850,hw=hh*aspect,cameraX=16800,cameraY=16800,arenaSize=33600;std::vector<float> p,t,f;{std::lock_guard<std::mutex> lock(dataMutex);p=players;t=trails;f=foods;cameraX=camX;cameraY=camY;arenaSize=worldSize;renderHeight+=(camHeight-renderHeight)*0.06f;hh=renderHeight;hw=hh*aspect;}if(!cameraInitialized){renderCamX=cameraX;renderCamY=cameraY;cameraInitialized=true;}renderCamX+=(cameraX-renderCamX)*0.24f;renderCamY+=(cameraY-renderCamY)*0.24f;cameraX=renderCamX;cameraY=renderCamY;
 glUseProgram(program);glUniform4f(viewLoc,cameraX,cameraY,hw,hh);
 if(bgTex){std::vector<float> bg={cameraX-hw,cameraY-hh,cameraX+hw,cameraY-hh,cameraX-hw,cameraY+hh,cameraX+hw,cameraY+hh};std::vector<float> uv={0,0,1,0,0,1,1,1};drawTextured(bg,uv,GL_TRIANGLE_STRIP,bgTex,1,1,1);}
 // Deep-space backdrop: no grid or arena markings, just soft distant nebula haze and stars.
 float left=cameraX-hw,right=cameraX+hw,top=cameraY-hh,bottom=cameraY+hh;
 float nebulaPulse=.88f+.12f*sinf(animationTime*.32f);
 draw(circle(cameraX-hw*.52f,cameraY-hh*.38f,hh*.72f),GL_TRIANGLE_FAN,.035f,.055f,.20f,.10f*nebulaPulse);
 draw(circle(cameraX-hw*.52f,cameraY-hh*.38f,hh*.46f),GL_TRIANGLE_FAN,.055f,.045f,.23f,.08f);
 draw(circle(cameraX+hw*.55f,cameraY+hh*.42f,hh*.62f),GL_TRIANGLE_FAN,.035f,.045f,.19f,.08f);
 std::vector<float> stars,dimStars;
 for(int i=0;i<170;i++){
   float x=cameraX+fmodf((float)(i*173+37),hw*1.92f)-hw*.96f;
   float y=cameraY+fmodf((float)(i*293+91),hh*1.92f)-hh*.96f;
   if(i%4==0){dimStars.push_back(x);dimStars.push_back(y);}else{stars.push_back(x);stars.push_back(y);}
 }
 float starTwinkle=.72f+.22f*sinf(animationTime*2.2f);
 draw(dimStars,GL_POINTS,.16f,.23f,.48f,.42f);
 draw(stars,GL_POINTS,.42f*starTwinkle,.55f*starTwinkle,.92f*starTwinkle,.72f);
 // Smooth boost particles are emitted behind the local player and fade naturally.
 float localAngle=0.0f,bestDist=1.0e30f;
 for(size_t i=0;i+8<p.size();i+=9){float dx=p[i]-cameraX,dy=p[i+1]-cameraY,d=dx*dx+dy*dy;if(d<bestDist){bestDist=d;localAngle=p[i+5];}}
 const bool boosting=boostActive.load();
 for(auto it=boostParticles.begin();it!=boostParticles.end();){it->life-=1.0f/60.0f;if(it->life<=0){it=boostParticles.erase(it);continue;}it->x+=it->vx;it->y+=it->vy;it->vx*=0.985f;it->vy*=0.985f;++it;}
 if(boosting&&!p.empty()){
   float cs=cosf(localAngle),sn=sinf(localAngle);
   float headRadius=28.0f;
   for(size_t i=0;i+8<p.size();i+=9){float dx=p[i]-cameraX,dy=p[i+1]-cameraY;if(dx*dx+dy*dy<=bestDist+0.001f){float score=std::max(0.0f,p[i+8]);float growth=1.0f-expf(-score/50000.0f);headRadius=28.0f+150.0f*growth;break;}}
   for(int n=0;n<2&&boostParticles.size()<48;n++){
     float side=(n==0?-1.0f:1.0f)*(headRadius*.78f+particleRand()*2.5f);
     float rear=headRadius*.80f+particleRand()*3.0f;
     float spread=(particleRand()-.5f)*1.1f;
     BoostParticle q;
     q.x=cameraX-cs*rear-sn*side;
     q.y=cameraY-sn*rear+cs*side;
     q.vx=-cs*(2.8f+particleRand()*2.8f)-sn*(side>0?1.0f:-1.0f)*(1.0f+particleRand()*1.5f)-sn*spread;
     q.vy=-sn*(2.8f+particleRand()*2.8f)+cs*(side>0?1.0f:-1.0f)*(1.0f+particleRand()*1.5f)+cs*spread;
     q.maxLife=q.life=.34f+particleRand()*.38f;q.size=3.0f+particleRand()*4.0f;boostParticles.push_back(q);
   }
 }
 for(auto it=eatParticles.begin();it!=eatParticles.end();){it->life-=1.0f/60.0f;if(it->life<=0){it=eatParticles.erase(it);continue;}it->x+=it->vx;it->y+=it->vy;it->vx*=.94f;it->vy*=.94f;float k=it->life/it->maxLife;draw(circle(it->x,it->y,it->size*k),GL_TRIANGLE_FAN,1.0f,.65f+.25f*k,.12f);++it;}
 if(radarEnabled.load()){std::vector<float> lines;{std::lock_guard<std::mutex> lock(dataMutex);for(size_t k=0;k+1<radarTargets.size();k+=2){lines.push_back(radarX);lines.push_back(radarY);lines.push_back(radarTargets[k]);lines.push_back(radarTargets[k+1]);}}draw(lines,GL_LINES,.15f,.85f,1.0f);}
 for(size_t i=0;i+8<p.size();i+=9){float r=p[i+2],g=p[i+3],b=p[i+4],ang=p[i+5];int off=(int)p[i+6],cnt=(int)p[i+7];float score=std::max(0.0f,p[i+8]);float growth=1.0f-expf(-score/50000.0f);
  if(off>=0&&cnt>1&&((size_t)(off+cnt)*2)<=t.size()){std::vector<float> uv;float bodyRadius=14.0f+110.0f*growth;if(boosting){auto aura=ribbon(t,off,cnt,bodyRadius+13.0f,uv);draw(aura,GL_TRIANGLE_STRIP,.025f,.34f,1.0f,.16f);uv.clear();auto innerAura=ribbon(t,off,cnt,bodyRadius+7.0f,uv);draw(innerAura,GL_TRIANGLE_STRIP,.08f,.68f,1.0f,.22f);uv.clear();}auto shadow=ribbon(t,off,cnt,bodyRadius+5.0f,uv);for(size_t z=1;z<shadow.size();z+=2)shadow[z]+=bodyRadius*.24f;draw(shadow,GL_TRIANGLE_STRIP,.005f,.012f,.028f,.34f);uv.clear();auto outline=ribbon(t,off,cnt,bodyRadius+3.5f,uv);draw(outline,GL_TRIANGLE_STRIP,.018f,.055f,.12f);uv.clear();auto body=ribbon(t,off,cnt,bodyRadius,uv);
  float lr=r,lg=g,lb=b,rr=r,rg=g,rb=b;float dxLocal=p[i]-cameraX,dyLocal=p[i+1]-cameraY;
  if(fabsf(dxLocal*dxLocal+dyLocal*dyLocal-bestDist)<0.01f){lr=bodyLeftR.load();lg=bodyLeftG.load();lb=bodyLeftB.load();rr=bodyRightR.load();rg=bodyRightG.load();rb=bodyRightB.load();}
  std::vector<float> leftMesh,rightMesh;leftMesh.reserve(body.size());rightMesh.reserve(body.size());
  for(size_t z=0;z+3<body.size();z+=4){float mx=(body[z]+body[z+2])*.5f,my=(body[z+1]+body[z+3])*.5f;leftMesh.push_back(mx);leftMesh.push_back(my);leftMesh.push_back(body[z]);leftMesh.push_back(body[z+1]);rightMesh.push_back(mx);rightMesh.push_back(my);rightMesh.push_back(body[z+2]);rightMesh.push_back(body[z+3]);}
  // Permanent neon aura and deep edge, then the split-colour body core.
  uv.clear();auto bodyAura=ribbon(t,off,cnt,bodyRadius+11.0f,uv);draw(bodyAura,GL_TRIANGLE_STRIP,.10f,.42f,.95f,.10f);
  uv.clear();auto bodyRim=ribbon(t,off,cnt,bodyRadius+5.0f,uv);draw(bodyRim,GL_TRIANGLE_STRIP,.012f,.025f,.075f,.82f);
  draw(leftMesh,GL_TRIANGLE_STRIP,lr,lg,lb);draw(rightMesh,GL_TRIANGLE_STRIP,rr,rg,rb);
  // Soft segment seams add the subtle linked, rounded scale rhythm seen in polished snake games.
  std::vector<float> seams;seams.reserve((body.size()/4/6+1)*4);
  for(size_t z=0;z+3<body.size();z+=24){seams.push_back(body[z]);seams.push_back(body[z+1]);seams.push_back(body[z+2]);seams.push_back(body[z+3]);}
  glLineWidth(std::max(1.0f,bodyRadius*.055f));draw(seams,GL_LINES,.008f,.018f,.052f,.22f);glLineWidth(1.0f);
  // Inner luminous core gives each rounded segment a glossy, inflated tube appearance.
  uv.clear();auto core=ribbon(t,off,cnt,bodyRadius*.70f,uv);
  draw(core,GL_TRIANGLE_STRIP,std::min(1.0f,lr*.62f+.28f),std::min(1.0f,lg*.62f+.28f),std::min(1.0f,lb*.62f+.28f),.34f);
  std::vector<float> topShine,lowShade;topShine.reserve(body.size()/2);lowShade.reserve(body.size()/2);
  for(size_t z=0;z+3<body.size();z+=4){
    float mx=(body[z]+body[z+2])*.5f,my=(body[z+1]+body[z+3])*.5f;
    topShine.push_back(mx*.28f+body[z]*.72f);topShine.push_back(my*.28f+body[z+1]*.72f);
    lowShade.push_back(mx*.22f+body[z+2]*.78f);lowShade.push_back(my*.22f+body[z+3]*.78f);
  }
  glLineWidth(std::max(2.0f,bodyRadius*.12f));
  draw(topShine,GL_LINE_STRIP,std::min(1.0f,lr*1.12f+.25f),std::min(1.0f,lg*1.12f+.25f),std::min(1.0f,lb*1.12f+.25f),.72f);
  draw(lowShade,GL_LINE_STRIP,rr*.38f,rg*.38f,rb*.38f,.52f);
  glLineWidth(1.0f);
  for(int paw=3;paw<cnt-2;paw+=12){int at=(off+paw)*2;float dx=t[at+2]-t[at-2],dy=t[at+3]-t[at-1];drawCatPaw(t[at],t[at+1],dx,dy,bodyRadius*.88f,.10f+r*.12f,.10f+g*.12f,.13f+b*.12f);}std::vector<float> shine;shine.reserve(body.size()/2);for(size_t z=0;z+3<body.size();z+=4){shine.push_back(body[z]*.64f+body[z+2]*.36f);shine.push_back(body[z+1]*.64f+body[z+3]*.36f);}glLineWidth(3.0f);draw(shine,GL_LINE_STRIP,std::min(1.0f,r*1.35f+.20f),std::min(1.0f,g*1.35f+.20f),std::min(1.0f,b*1.35f+.20f));glLineWidth(1.0f);

  }
  float x=p[i],y=p[i+1],cs=cosf(ang),sn=sinf(ang),rad=(28.0f+150.0f*growth);if(boosting){draw(circle(x,y,rad*1.72f),GL_TRIANGLE_FAN,.025f,.32f,1.0f,.12f);draw(circle(x,y,rad*1.38f),GL_TRIANGLE_FAN,.10f,.72f,1.0f,.16f);}draw(circle(x+rad*.10f,y+rad*.22f,rad*1.30f),GL_TRIANGLE_FAN,.005f,.012f,.025f,.30f);draw(circle(x,y,rad*1.24f),GL_TRIANGLE_FAN,r*.22f,g*.22f,b*.22f);std::vector<float> q={x+cs*rad-sn*rad,y+sn*rad+cs*rad,x+cs*rad+sn*rad,y+sn*rad-cs*rad,x-cs*rad+sn*rad,y-sn*rad-cs*rad,x-cs*rad-sn*rad,y-sn*rad+cs*rad};
  // A soft coloured halo and thin rim unify the selected head art with the glossy body.
  draw(circle(x,y,rad*1.19f),GL_TRIANGLE_FAN,r*.30f,g*.30f,b*.30f,.20f);
  draw(circle(x,y,rad*1.10f),GL_LINE_LOOP,std::min(1.0f,r*.72f+.22f),std::min(1.0f,g*.72f+.22f),std::min(1.0f,b*.72f+.22f),.58f);
  if(headTex){static const float headPalette[8][3]={{1,1,1},{.55f,.88f,1},{.78f,.62f,1},{1,.66f,.42f},{1,.55f,.78f},{.95f,.92f,.58f},{.68f,1,.65f},{.95f,.72f,.95f}};int hs=headStyle.load()%8;drawTextured(q,{1,0,0,0,0,1,1,1},GL_TRIANGLE_FAN,headTex,1.0f,1.0f,1.0f);
    float hx=x-cs*rad*.34f-sn*rad*.34f,hy=y-sn*rad*.34f+cs*rad*.34f;
    draw(circle(hx,hy,rad*.105f),GL_TRIANGLE_FAN,1.0f,1.0f,1.0f,.16f);
  }else{draw(circle(x,y,rad*1.08f),GL_TRIANGLE_FAN,.04f,.36f,.92f);draw(circle(x,y,rad*.91f),GL_TRIANGLE_FAN,.10f,.72f,1.0f);draw(circle(x+cs*rad*.18f-sn*rad*.34f,y+sn*rad*.18f+cs*rad*.34f,rad*.61f),GL_TRIANGLE_FAN,r,g,b);float ex=x+cs*rad*.30f,ey=y+sn*rad*.30f;draw(circle(ex-sn*rad*.23f,ey+cs*rad*.23f,rad*.15f),GL_TRIANGLE_FAN,1,1,1);draw(circle(ex+sn*rad*.23f,ey-cs*rad*.23f,rad*.15f),GL_TRIANGLE_FAN,1,1,1);draw(circle(ex-sn*rad*.23f,ey+cs*rad*.23f,rad*.075f),GL_TRIANGLE_FAN,.03f,.08f,.16f);draw(circle(ex+sn*rad*.23f,ey-cs*rad*.23f,rad*.075f),GL_TRIANGLE_FAN,.03f,.08f,.16f);}
 }
 // Food, unopened crates and magnets share an 8-float world-object record.
 for(size_t i=0;i+7<f.size();i+=8){float x=f[i],y=f[i+1],r=std::max(4.0f,f[i+2]),cr=f[i+3],cg=f[i+4],cb=f[i+5],type=f[i+6];if(type>1.5f){draw(circle(x,y,20),GL_LINE_LOOP,.08f,.58f,.9f);draw(circle(x,y,11),GL_LINE_LOOP,.45f,.9f,1.0f);std::vector<float> prongs={x-9,y+7,x-9,y+16,x+9,y+7,x+9,y+16};draw(prongs,GL_LINES,.65f,.95f,1.0f);continue;}if(type>.5f){std::vector<float> box={x-r,y-r,x+r,y-r,x+r,y-r,x+r,y+r,x+r,y+r,x-r,y+r,x-r,y+r,x-r,y-r,x-r,y-r,x+r,y+r,x+r,y-r,x-r,y+r};draw(box,GL_LINES,.95f,.67f,.32f);continue;}float pulse=1.0f+0.08f*sinf(animationTime*5.2f+x*.013f+y*.009f);draw(circle(x+r*.10f,y+r*.24f,r*1.48f*pulse),GL_TRIANGLE_FAN,.005f,.012f,.028f,.34f);draw(circle(x,y,r*1.55f*pulse),GL_TRIANGLE_FAN,cr*.35f,cg*.35f,cb*.35f,.34f+.10f*sinf(animationTime*3.0f+x*.01f));drawSpaceFood(x,y,r*1.18f,cr,cg,cb,pulse);draw(circle(x-r*.28f,y-r*.30f,r*.12f),GL_TRIANGLE_FAN,1.0f,1.0f,1.0f,.48f);int mult=std::max(1,std::min(9,(int)f[i+7]));drawFoodDigit(x-3.5f,y-r-17.0f,mult,1.0f+mult*.08f);}
 for(const auto& q:boostParticles){float k=std::max(0.0f,q.life/q.maxLife),r=q.size*(.35f+.65f*k);std::vector<float> streak={q.x-q.vx*2.2f,q.y-q.vy*2.2f,q.x,q.y};draw(streak,GL_LINES,.18f,.72f,1.0f,.34f*k);draw(circle(q.x,q.y,r*2.2f),GL_TRIANGLE_FAN,.04f,.34f,.95f,.16f*k);draw(circle(q.x,q.y,r*1.25f),GL_TRIANGLE_FAN,.12f,.70f,1.0f,.48f*k);draw(circle(q.x,q.y,r*.48f),GL_TRIANGLE_FAN,.82f,.96f,1.0f,.90f*k);}
}
