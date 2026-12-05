export function startChallengeCountdown(ttl,{onTick,onExpire,now=Date.now,interval=setInterval,cancel=clearInterval}) {
  const expires=now()+Math.max(1,Number(ttl)||20)*1000;
  let active=true;
  const timer=interval(()=>{
    if(!active)return;
    const remaining=Math.max(0,Math.ceil((expires-now())/1000));
    onTick(remaining);
    if(remaining===0){active=false;cancel(timer);onExpire();}
  },1000);
  return ()=>{if(active){active=false;cancel(timer);}};
}
