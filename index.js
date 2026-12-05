(function(u,s,C,i,r,I,g){"use strict";
const{View:T,ScrollView:_,TouchableOpacity:P}=s.ReactNative,{FormText:o,FormSwitchRow:m,FormSection:c}=I.Forms,n=i.storage;
const ce=s.React.createElement;
const PLATFORMS={
  Desktop:{os:"Windows",browser:"Discord Client",device:"Discord Client"},
  Web:{os:"Mac OS X",browser:"Chrome",device:""},
  PS5:{os:"PlayStation",browser:"Discord Embedded",device:"PS5"},
  Android:{os:"Android",browser:"Discord Android",device:"Discord Android"},
  iOS:{os:"iOS",browser:"Discord iOS",device:"Discord iOS"}
};
const diag={patched:"no",spoofed:0,startup:"-",lastReconnect:"-",lastError:"-"};
let unpatch=null;
let timers=[];

function buildProps(name){
  const p=PLATFORMS[name]||PLATFORMS.Desktop;
  return{$os:p.os,$browser:p.browser,$device:p.device,os:p.os,browser:p.browser,device:p.device};
}

function getSocket(){
  try{
    return C.findByStoreName("GatewayConnectionStore")?.getSocket?.();
  }catch(e){
    return null;
  }
}

function forceReidentify(){
  const sock=getSocket();
  if(!sock){
    diag.lastReconnect="socket not found";
    return false;
  }
  try{sock.sessionId=null}catch(e){}
  try{
    if(typeof sock.resetSocketOnError==="function"){
      sock.resetSocketOnError();
      diag.lastReconnect="resetSocketOnError called";
      return true;
    }
    if(typeof sock.close==="function"){
      sock.close();
      diag.lastReconnect="close called";
      return true;
    }
    if(typeof sock.webSocket?.close==="function"){
      sock.webSocket.close(4000);
      diag.lastReconnect="webSocket.close called";
      return true;
    }
    diag.lastReconnect="no reconnect method found";
  }catch(e){
    diag.lastError=String(e);
  }
  return false;
}

function clearTimers(){
  timers.forEach(function(t){clearTimeout(t)});
  timers=[];
}

function scheduleStartup(){
  clearTimers();
  if(n.enabled===false||n.autoReidentify===false){
    diag.startup="disabled";
    return;
  }
  function attempt(count){
    if(diag.spoofed>0){
      diag.startup=count===0?"identify spoofed on its own":"re-identify worked";
      return;
    }
    if(count>=2){
      diag.startup="no spoofed identify after 2 tries";
      return;
    }
    const ok=forceReidentify();
    diag.startup="try "+(count+1)+": "+(ok?"forced re-identify":"force failed");
    timers.push(setTimeout(function(){attempt(count+1)},8000));
  }
  timers.push(setTimeout(function(){attempt(0)},4000));
}

function start(){
  stop();
  try{
    const WS=globalThis.WebSocket;
    if(!WS?.prototype?.send){
      diag.lastError="WebSocket.prototype.send not found";
      r.logger.warn("[PlatformSpoof] WebSocket.prototype.send not found");
      return;
    }
    unpatch=r.patcher.before("send",WS.prototype,function(args){
      try{
        if(n.enabled===false)return;
        const data=args[0];
        if(typeof data!=="string"||data.indexOf('"properties"')===-1)return;
        const json=JSON.parse(data);
        if(json.op!==2||!json.d?.properties)return;
        json.d.properties=buildProps(n.platform||"Desktop");
        diag.spoofed++;
        r.logger.log("[PlatformSpoof] Spoofed identify as "+(n.platform||"Desktop"));
        return[JSON.stringify(json)];
      }catch(e){
        diag.lastError=String(e);
      }
    });
    diag.patched="yes";
    r.logger.log("[PlatformSpoof] Patched WebSocket.send");
    scheduleStartup();
  }catch(e){
    diag.lastError=String(e);
    r.logger.error("[PlatformSpoof] Failed to patch:",e);
  }
}

function stop(){
  clearTimers();
  if(unpatch){
    try{unpatch()}catch(e){}
    unpatch=null;
  }
}

function L(){
  g.useProxy(n);
  const state=s.React.useState(0);
  const refresh=state[1];
  const selected=n.platform||"Desktop";
  const lines=[
    ["Patched",diag.patched],
    ["Identifies spoofed",String(diag.spoofed)],
    ["Startup",diag.startup],
    ["Last reconnect",diag.lastReconnect],
    ["Last error",diag.lastError]
  ];
  return ce(_,{style:{paddingBottom:24}},
    ce(T,{style:{padding:16}},
      ce(c,{title:"General"},
        ce(m,{label:"Enable spoofing",subLabel:"Changes the platform Discord sees when the app connects",value:n.enabled!==false,onValueChange:function(a){n.enabled=a}}),
        ce(m,{label:"Auto re-identify on startup",subLabel:"Reconnects once after launch so the spoof applies right away",value:n.autoReidentify!==false,onValueChange:function(a){n.autoReidentify=a}})
      ),
      ce(c,{title:"Platform"},
        Object.keys(PLATFORMS).map(function(name){
          return ce(P,{key:name,style:{backgroundColor:name===selected?"#5865F2":"#2b2d31",padding:12,borderRadius:8,marginHorizontal:16,marginBottom:8},onPress:function(){n.platform=name}},
            ce(o,{style:{color:"white"}},name===selected?name+" (selected)":name)
          );
        })
      ),
      ce(o,{style:{marginLeft:16,marginRight:16,marginTop:8,fontSize:12,opacity:.7}},"After changing the platform, press the button below or fully close and reopen Discord."),
      ce(P,{style:{backgroundColor:"#5865F2",padding:12,borderRadius:8,alignItems:"center",marginTop:16},onPress:function(){forceReidentify();refresh(function(x){return x+1})}},
        ce(o,{style:{color:"white"}},"Reconnect now")
      ),
      ce(c,{title:"Diagnostics"},
        lines.map(function(line){
          return ce(o,{key:line[0],style:{marginLeft:16,marginRight:16,marginBottom:6}},line[0]+": "+line[1]);
        })
      ),
      ce(P,{style:{backgroundColor:"#2b2d31",padding:12,borderRadius:8,alignItems:"center",marginTop:8},onPress:function(){refresh(function(x){return x+1})}},
        ce(o,{style:{color:"white"}},"Refresh")
      )
    )
  );
}

var d={
  onLoad(){start()},
  onUnload(){stop()},
  settings:L
};

return u.default=d,Object.defineProperty(u,"__esModule",{value:!0}),u;
})({},vendetta.metro.common,vendetta.metro,vendetta.plugin,vendetta,vendetta.ui.components,vendetta.storage);
