function newGame(name,home){
  S={v:1,name,asn:200000+Math.floor(Math.random()*15000),home,day:0,cash:START_CASH,
    ops:opsNew(),optx:optxNew(),fibTpl:null,cai:caiNew(),slAuto:slAutoNew(),achP:{},seen:NETS.map(n=>n.id),diary:[],news:[],marks:[],later:{},deskSeen:{},spares:{},pops:{[home]:{day:0,bb:null,boost:0,down:0,routers:1,gen:false}},links:[],nni:[],transit:[],ixp:{},rs:{},peers:{},pni:[],caches:[],biz:[],offers:[],myIx:{},pairMet:{},
    done:{},inc:[],fleet:{},cabsys:{},ev:{ddosMore:[]},ddosStarts:[],ddosLog:[],priceMul:1,nextFail:45,nextEvent:40,usedNames:[],stats:{survived:0,incidents:0,peak:0},vol:0,cnLic:{state:'none'},scrubs:[],scrubMode:'always',ddosAuto:{rtbh:false,scrub:true},capDeal:null,core:{lv:0,run:0},popStd:null,rlc:{t0:0,on:{},w:{}},rsp:{},rgFav:[],rkeep:false,popTiers:ptNew(),won:false,lost:false,neg:0,loans:[],ppol:'open',pdesk:null,pdeskRep:null,hw:{},rules:makeRules('oncall'),charter:'global',cm:cmNew(),chartSet:false,demo:{},seatOff:null,solWon:0,monkey:{next:null,on:0,lv:1},ql:qlNew(),qx:qxNew(),lps:[],roadm:{}};
}

