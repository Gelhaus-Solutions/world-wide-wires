/* The bank page: what you can borrow, what you owe, and paying it back. */
function bankHtml(){
  const net=R.revMo-R.costMo,O=loanOffers(),fig=(l,v,c='')=>`<div><span>${l}</span><b class="${c}">${v}</b></div>`;
  const offer=o=>{const B=BANKS[o.bank];return `<div class="loan"><span class="logo" style="--c:${B.col}">${initials(B)}</span><div class="grow"><b>${esc(B.name)} ${fmt$(o.amount)}</b>
    <span>${tr('bank.a_month_apr_months',{pay:fmt$(o.pay),apr:(o.apr*100).toFixed(1),n:o.term})}</span><span class="blurb">${esc(B.blurb)}</span></div>${btn(tr('bank.take_it'),'takeLoan',{bank:o.bank,amount:o.amount})}</div>`;};
  const loan=l=>{const B=BANKS[l.bank],cost=repayCost(l),ask=UI.confirm===l.id;return `<div class="loan"><span class="logo" style="--c:${B.col}">${initials(B)}</span><div class="grow"><b>${esc(B.name)}</b>
    <span>${tr('bank.left_of',{left:fmt$(l.bal),all:fmt$(l.amount)})}</span><span>${trn('bank.a_month_apr_months_left',l.left,{pay:fmt$(l.pay),apr:(l.apr*100).toFixed(1)})}</span></div>${btn(ask?tr('bank.really_pay_price',{price:fmt$(cost)}):tr('bank.pay_back_now_price',{price:fmt$(cost)}),'repayLoan',{id:l.id},ask?'red':'ghost',S.cash<cost)}</div>`;};
  return pageHead(tr('common.bank'))+`<div class="figs">${fig(tr('common.cash'),fmt$(S.cash),S.cash<0?'down':'')}${fig(tr('dashboard.monthly_p_l'),(net>=0?'+':'')+fmt$(net),net<0?'down':'up')}${fig(tr('common.debt'),fmt$(loanDebt()))}${fig(tr('common.credit_rating'),rating())}</div>
    <div class="bankcols"><section class="box scrolls"><h3>${tr('bank.borrow')}</h3>${O.map(offer).join('')}</section>${S.loans.length?`<section class="box scrolls"><h3>${tr('common.your_loans')}</h3>${S.loans.map(loan).join('')}</section>`:''}</div>`;}
