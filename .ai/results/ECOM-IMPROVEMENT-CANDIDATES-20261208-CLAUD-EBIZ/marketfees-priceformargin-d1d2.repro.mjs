import * as O from "./orig/shop-order-report/src/lib/marketFees.ts";
import * as N from "./new/shop-order-report/src/lib/marketFees.ts";
const mk=(feePct,ship)=>({market:"11st",sellingPrice:0,feePct,shippingMode:ship,shippingCharge:ship==="prepaid"?3000:0,courierCost:3000,unitCost:7000,packCost:500});
function actual(M,i,p){const r=M.calcMarketMargin({...i,sellingPrice:p});const base=r.saleBase,paid=r.paidTotal;return r.profit/paid}
let shortO=0,shortN=0,tot=0,diff=0,maxd=0;
for(const fee of [5,8,10,12.5,13,6.63,9,3.63])for(const t of [0,5,10,15,20,25,30,35])for(const mode of ["free","prepaid","cod"])for(const cost of [3333,7000,12345,28900]){
 const i={...mk(fee,mode),unitCost:cost};const a=O.priceForMargin(i,t),b=N.priceForMargin(i,t);if(a==null)continue;tot++;
 const m=t/100; if(actual(O,i,a)<m-1e-12)shortO++; if(actual(N,i,b)<m-1e-12)shortN++; if(a!==b){diff++;maxd=Math.max(maxd,b-a)}
 if(b<a)console.log("NEW_LOWER",fee,t,mode,cost,a,b);
 // minimality: price-1 should fail target when t>0 and new>old
}
console.log("grid",tot,"old_short",shortO,"new_short",shortN,"changed",diff,"max_raise",maxd);
for(const [f,t] of [[99,1],[70,30],[60,40],[90,10],[50,50]]){const i=mk(f,"free");console.log("D2",f,t,"old",O.priceForMargin(i,t),"new",N.priceForMargin(i,t))}
// existing test assertions
const base={market:"11st",sellingPrice:0,feePct:13,shippingMode:"prepaid",shippingCharge:3000,courierCost:3000,unitCost:7000,packCost:500};
const be=N.priceForMargin(base,0);console.log("be",O.priceForMargin(base,0),be,N.calcMarketMargin({...base,sellingPrice:be}).profit>=0,N.calcMarketMargin({...base,sellingPrice:be-2}).profit<0);
const p20=N.priceForMargin(base,20);console.log("p20",O.priceForMargin(base,20),p20,Math.abs(N.calcMarketMargin({...base,sellingPrice:p20}).marginPct-20)<=0.1,N.priceForMargin({...base,feePct:90},20));
