#include <jni.h>
#include <GLES2/gl2.h>
#include <vector>
#include <mutex>
#include <cmath>
#include <algorithm>

static std::mutex dataMutex;
static std::vector<float> players, trails, foods;
static float camX=16800, camY=16800, worldW=33600, worldH=33600;
static GLuint program=0;
static GLint posLoc=-1,colorLoc=-1,viewLoc=-1;
static const char* vs="attribute vec2 aPos; uniform vec4 uView; void main(){ vec2 p=(aPos-uView.xy)/uView.zw; gl_Position=vec4(p.x,-p.y,0.0,1.0); }";
static const char* fs="precision mediump float; uniform vec4 uColor; void main(){ gl_FragColor=uColor; }";
static GLuint compile(GLenum type,const char* src){GLuint s=glCreateShader(type);glShaderSource(s,1,&src,nullptr);glCompileShader(s);return s;}
static void initGL(){if(program)return;GLuint v=compile(GL_VERTEX_SHADER,vs),f=compile(GL_FRAGMENT_SHADER,fs);program=glCreateProgram();glAttachShader(program,v);glAttachShader(program,f);glBindAttribLocation(program,0,"aPos");glLinkProgram(program);glDeleteShader(v);glDeleteShader(f);posLoc=0;colorLoc=glGetUniformLocation(program,"uColor");viewLoc=glGetUniformLocation(program,"uView");}
static void draw(GLenum mode,const std::vector<float>& xy,float r,float g,float b,float a=1){
 if(xy.empty())return;glUseProgram(program);glUniform4f(colorLoc,r,g,b,a);glVertexAttribPointer(posLoc,2,GL_FLOAT,GL_FALSE,0,xy.data());glEnableVertexAttribArray(posLoc);glDrawArrays(mode,0,(GLsizei)(xy.size()/2));
}
static std::vector<float> circle(float x,float y,float radius){
 std::vector<float> v;v.reserve(66);v.push_back(x);v.push_back(y);
 for(int i=0;i<=32;i++){float a=6.2831853f*i/32;v.push_back(x+cosf(a)*radius);v.push_back(y+sinf(a)*radius);}return v;
}
static std::vector<float> ribbon(const std::vector<float>& points,int offset,int count,float radius){
 std::vector<float> v;
 if(count<2)return v;
 v.reserve((size_t)count*4);
 for(int i=0;i<count;i++){
  int before=std::max(0,i-1),after=std::min(count-1,i+1);
  float x0=points[(offset+before)*2],y0=points[(offset+before)*2+1];
  float x1=points[(offset+after)*2],y1=points[(offset+after)*2+1];
  float dx=x1-x0,dy=y1-y0,len=sqrtf(dx*dx+dy*dy);
  if(len<0.0001f){dx=1.0f;dy=0.0f;len=1.0f;}
  float nx=-dy/len,ny=dx/len;
  float x=points[(offset+i)*2],y=points[(offset+i)*2+1];
  v.push_back(x+nx*radius);v.push_back(y+ny*radius);
  v.push_back(x-nx*radius);v.push_back(y-ny*radius);
 }
 return v;
}
extern "C" JNIEXPORT void JNICALL Java_com_mdaliff_snaker_NativeGameActivity_nativeSetWorld(JNIEnv* env,jobject,jfloatArray p,jfloatArray t,jfloatArray f,jfloat cx,jfloat cy,jfloat ww,jfloat wh){
 std::lock_guard<std::mutex> lock(dataMutex);
 auto copy=[&](jfloatArray a,std::vector<float>& out){jsize n=a?env->GetArrayLength(a):0;out.resize(n);if(n)env->GetFloatArrayRegion(a,0,n,out.data());};
 copy(p,players);copy(t,trails);copy(f,foods);camX=cx;camY=cy;worldW=ww;worldH=wh;
}
extern "C" JNIEXPORT void JNICALL Java_com_mdaliff_snaker_SnakerRenderer_nativeRender(JNIEnv*,jobject,jint width,jint height){
 initGL();glViewport(0,0,width,height);glClearColor(.015f,.035f,.085f,1);glClear(GL_COLOR_BUFFER_BIT);glUseProgram(program);
 float aspect=(float)width/std::max(1,height), halfH=850.0f,halfW=halfH*aspect;
 std::vector<float> p,t,f;{std::lock_guard<std::mutex> lock(dataMutex);p=players;t=trails;f=foods;camX=camX; }
 glUniform4f(viewLoc,camX,camY,halfW,halfH);
 for(size_t i=0;i+5<f.size();i+=6){auto v=circle(f[i],f[i+1],std::max(3.0f,f[i+2]));draw(GL_TRIANGLE_FAN,v,f[i+3],f[i+4],f[i+5]);}
 for(size_t i=0;i+7<p.size();i+=8){
  float r=p[i+2],g=p[i+3],b=p[i+4];int off=(int)p[i+6],count=(int)p[i+7];
  if(off>=0&&count>1&&((size_t)(off+count)*2)<=t.size()){
   auto body=ribbon(t,off,count,14.0f);
   draw(GL_TRIANGLE_STRIP,body,r,g,b);
   int tail=(off+count-1)*2;
   auto tailCap=circle(t[tail],t[tail+1],14.0f);
   draw(GL_TRIANGLE_FAN,tailCap,r,g,b);
  }
  auto head=circle(p[i],p[i+1],20.0f);draw(GL_TRIANGLE_FAN,head,r,g,b);
 }
}
