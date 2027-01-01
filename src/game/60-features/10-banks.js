/* ================= BANKS & LOANS =================
   The bank page always has a few offers; no bank contacts you. A loan is a fixed monthly payment that shows up in your
   costs, with nothing attached to it. An offer is worked out from your company as it is, never stored and never rolled:
   the amount from your revenue and what you already owe, the rate from your credit rating. */
const BANKS={
 gs:{name:'Goldman Sacks',col:'#6F8FAF',min:'AA',apr:[.07,.11],amt:[4,9],term:[24,48],blurb:tr('banks.only_lends_to_people_who_do')},
 db:{name:'Deutsche Bankrupt',col:'#0018A8',min:'A',apr:[.08,.13],amt:[3,7],term:[18,36],blurb:tr('banks.very_solid_mostly')},
 jpm:{name:'JP Morgain',col:'#5B4636',min:'A',apr:[.09,.14],amt:[3,6],term:[12,36],blurb:tr('banks.lends_you_money_and_also_a')},
 cs:{name:'Credit Sweaty',col:'#7A9CC6',min:'BBB',apr:[.11,.17],amt:[2,5],term:[12,30],blurb:tr('banks.nervous_but_enthusiastic')},
 wf:{name:'Wells Far-Gone',col:'#D71E28',min:'BB',apr:[.12,.18],amt:[2,4],term:[12,24],blurb:tr('banks.opened_three_accounts_for_you_while')},
 spk:{name:'Spätzle-Sparkasse',col:'#E30613',min:'B',apr:[.05,.08],amt:[1,3],term:[24,60],blurb:tr('banks.cheap_patient_and_very_particular')},
 rev:{name:'Revoloot',col:'#191C1F',min:'B',apr:[.13,.2],amt:[1,3],term:[6,18],blurb:tr('banks.instant_approval_instant_regret')},
 gov:{name:'Ministry of Tubes',col:'#2E7D32',min:'CCC',apr:[.01,.02],amt:[1,2],term:[36,60],state:true,blurb:tr('banks.cheap_state_money_for_connecting_the')},
 crypto:{name:'Crypto Bros Capital',col:'#F7931A',min:'CCC',apr:[.15,.25],amt:[2,6],term:[6,18],blurb:tr('banks.pays_out_in_tubecoin_value_may')},
 balloon:{name:'Ballooney Brothers',col:'#E91E63',min:'B',apr:[.1,.15],amt:[2,6],term:[12,24],blurb:tr('banks.no_payments_at_all_until_the')},
 storm:{name:'Stormy Weather Lending',col:'#546E7A',min:'BB',apr:[.12,.16],amt:[2,5],term:[12,36],blurb:tr('banks.cheap_while_the_sun_shines_every')},
 ppp:{name:'Peer Pressure Partners',col:'#00897B',min:'B',apr:[.12,.17],amt:[2,5],term:[24,36],blurb:tr('banks.you_repay_with_30_of_your')},
 astro:{name:'Horoscope Holdings',col:'#5E35B1',min:'CCC',apr:[.12,.2],amt:[1,4],term:[12,24],blurb:tr('banks.your_rate_is_set_by_the')},
 pizza:{name:'Papa Pizza Capital',col:'#FF7043',min:'BB',apr:[.1,.14],amt:[1,3],term:[12,24],blurb:tr('banks.the_cheapest_money_in_town_there')},
 shark:{name:'Loan Shark Telecom Finance',col:'#37474F',min:'C',apr:[.6,.9],amt:[1,2],term:[4,8],shark:true,blurb:tr('banks.always_open_ask_no_questions_do')},
 // Lends no more: only loans from an older save are still with it.
 vult:{name:'Venture Vultures',col:'#8E44AD',gone:true},
};
// A venture investor took a share of the revenue and no payments: its loan becomes a plain one of what it paid.
const VULT_APR=0.06,VULT_TERM=72;
const RATINGS=['C','CCC','B','BB','BBB','A','AA','AAA'];
// Good terms are for good credit: every notch below AAA adds to the rate (not at the Ministry: state money).
const RATE_PREM={AAA:0,AA:.005,A:.01,BBB:.02,BB:.04,B:.07,CCC:.12,C:.2};
function niceAmt(v){const m=Math.pow(10,Math.floor(Math.log10(Math.max(1,v)))-1);return Math.max(50000,Math.round(v/m)*m);}
function rating(){if(!S)return 'BB';const rev=R.revMo||0,pay=(R.cost&&R.cost.loans)||0;let sc=2;
  if(rev>100000)sc++;if(rev>500000)sc++;if(rev>2000000)sc++;if(R.revMo>R.costMo)sc++;else sc--;if(rev&&(R.revMo-R.costMo)/rev>=0.25)sc++;
  if(S.cash<0)sc-=2;if(rev&&pay/rev>0.3)sc--;if(rev&&pay/rev>0.6)sc--;
  return RATINGS[clamp(sc,0,RATINGS.length-1)];}
const rIdx=r=>RATINGS.indexOf(r);
function annuity(P,apr,n){const r=apr/12;return r?P*r/(1-Math.pow(1+r,-n)):P/n;}
const loanDebt=()=>S.loans.reduce((a,l)=>a+l.bal,0);
// What you already owe makes the next loan smaller, down to a quarter.
const debtFactor=base=>clamp(1-loanDebt()/(base*20),0.25,1);
const mid=a=>(a[0]+a[1])/2;
function loanOffer(k,rt=rating()){
  const B=BANKS[k],base=Math.max(60000,R.revMo||0),amount=niceAmt(base*mid(B.amt)*debtFactor(base));
  const apr=+(mid(B.apr)+(B.state?0:RATE_PREM[rt]||0)).toFixed(3),term=Math.round(mid(B.term)/6)*6||6;
  return {bank:k,amount,apr,term,pay:Math.round(annuity(amount,apr,term))};}
/* Up to four lenders, one loan each: those your rating qualifies for, the most exclusive first. A company few lenders
   want still sees three, the shark among them. */
const LOAN_SHOWN=4,LOAN_MIN=3;
function loanOffers(){
  // Banks say yes (admin): every lender, whatever the rating and whatever you already owe it.
  const lenders=Object.keys(BANKS).filter(k=>!BANKS[k].gone);
  if(adm('banksYes'))return lenders.map(k=>loanOffer(k,rating())).sort((a,b)=>a.apr-b.apr);
  const rt=rating(),free=lenders.filter(k=>!S.loans.some(l=>l.bank===k)),ok=k=>rIdx(rt)>=rIdx(BANKS[k].min);
  const L=free.filter(k=>ok(k)&&!BANKS[k].shark).sort((a,b)=>rIdx(BANKS[b].min)-rIdx(BANKS[a].min)||mid(BANKS[a].apr)-mid(BANKS[b].apr)).slice(0,LOAN_SHOWN);
  if(L.length<LOAN_MIN){if(free.includes('shark'))L.push('shark');
    for(const k of free.filter(k=>!ok(k)).sort((a,b)=>rIdx(BANKS[a].min)-rIdx(BANKS[b].min))){if(L.length>=LOAN_MIN)break;L.push(k);}}
  return L.map(k=>loanOffer(k,rt)).sort((a,b)=>a.apr-b.apr);}
const newLoan=(o,amount=o.amount)=>({id:uid(),bank:o.bank,start:S.day,amount,got:amount,bal:amount,apr:o.apr,pay:o.pay,left:o.term,term:o.term});
// Best Effort has no game over: deep in the red, the Ministry of Tubes lends what it takes to be back in the black,
// cheap, over five years. The repayments are still yours.
const RESCUE_APR=0.02,RESCUE_TERM=60;
function rescueLoan(){const amount=niceAmt(Math.max(250000,-S.cash+Math.max(150000,(R.costMo||0)*2))),pay=Math.round(annuity(amount,RESCUE_APR,RESCUE_TERM));
  S.cash+=amount;S.stats.rescues=(S.stats.rescues||0)+1;S.neg=0;S.loans.push(newLoan({bank:'gov',apr:RESCUE_APR,pay,term:RESCUE_TERM},amount));
  diary('money',`<b>${tr('banks.bank_stepped_in',{bank:esc(BANKS.gov.name)})}</b><br>${tr('banks.a_rescue_loan_of_amount_keeps',{amount:fmt$(amount),pay:fmt$(pay)})}`);}
// The monthly statement: payments already leave your cash day by day as part of the costs.
function loanTick(d){
  for(const l of S.loans.slice()){if(!monthiversary(l.start,d))continue;
    l.bal=Math.max(0,l.bal*(1+l.apr/12)-l.pay);l.left--;
    if(l.left<=0||l.bal<1){S.loans=S.loans.filter(x=>x!==l);diary('money',tr('banks.loan_from_bank_paid_off_they',{bank:esc(BANKS[l.bank].name)}));}}}
