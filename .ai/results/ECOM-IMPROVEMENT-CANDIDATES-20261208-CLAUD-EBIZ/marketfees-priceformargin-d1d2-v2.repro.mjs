import * as O from "./orig/shop-order-report/src/lib/marketFees.ts";
import * as N from "./new2/shop-order-report/src/lib/marketFees.ts";
const base=(f,mode,cost,pk)=>({market:"11st",sellingPrice:0,feePct:f,shippingMode:mode,shippingCharge:mode==="prepaid"?3000:0,courierCost:3000,unitCost:cost,packCost:pk});
const act=(M,i,p)=>{const r=M.calcMarketMargin({...i,sellingPrice:p});return r.profit/r.paidTotal};
let seed=777;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/2**32;
const dist={};let tot=0,sn=0,lower=0,maxP=0,unsafe=0,tmax=0;
const t0=Date.now();
for(let k=0;k<300000;k++){const f=Math.round(rnd()*9990)/100,t=Math.round(rnd()*5000)/100,mode=["free","prepaid","cod"][Math.floor(rnd()*3)];
 // 분모 작은 입력을 많이 섞기
 const f2=k%3===0?Math.round((100-t-rnd()*6)*100)/100:f; if(f2<0||f2>=100)continue;
 const i=base(f2,mode,1+Math.floor(rnd()*30000),Math.floor(rnd()*1000));const a=O.priceForMargin(i,t);const s=Date.now();const b=N.priceForMargin(i,t);tmax=Math.max(tmax,Date.now()-s);
 if(a==null||b==null)continue;tot++;if(act(N,i,b)<t/100-1e-12)sn++;if(b<a)lower++;if(!Number.isSafeInteger(b))unsafe++;maxP=Math.max(maxP,b);
 const d=b-a;const key=d===0?"0":d===1?"1":d<=10?"2-10":d<=100?"11-100":d<=500?"101-500":"501+";dist[key]=(dist[key]||0)+1}
console.log("tot",tot,"new_short",sn,"lower",lower,"unsafe",unsafe,"maxPrice",maxP,"dist",JSON.stringify(dist),"ms_total",Date.now()-t0,"call_ms_max",tmax);
// 루프 상한 도달 검사: denom 1e-9 근처
const i=base(99.0,"free",7000,0);for(const t of [0.9999999,0.999999,0.99999]){const r=N.priceForMargin(i,t);console.log("near-null t",t,r)}
