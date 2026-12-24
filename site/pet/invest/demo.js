// Демо-режим: вместо сервера выдуманный портфель. Настоящих данных и токенов здесь нет.
const M=['2026-01','2026-02','2026-03','2026-04','2026-05','2026-06','2026-07','2026-08','2026-09','2026-10','2026-11','2026-12'];
const series=M.map((m,i)=>({date:m+'-20',totalValue:[612,648,655,701,744,738,802,861,880,934,972,1043][i]*1000}));
const P=(ticker,type,q,avg,cur,day)=>({ticker,figi:'F'+ticker,instrumentType:type,quantity:q,avgPrice:avg,currentPrice:cur,currentValue:q*cur,currency:'rub',expectedYield:(cur-avg)*q,dailyYield:day});
const positions=[P('SBER','share',900,262,314.5,3420),P('LKOH','share',26,6450,7120,-910),P('YDEX','share',34,3900,4415,2040),P('SU26243','bond',240,742,781,310),P('SU26238','bond',180,560,603,180),P('TMOS','etf',9000,6.1,7.2,450),P('GAZP','share',400,171,138,-1260)];
const logo={SBER:'sber3',LKOH:'RU0009024277',YDEX:'yandexnew',SU26243:'minfin',SU26238:'minfin',GAZP:'RU0007661625'};
const logoUrl=t=>logo[t]?`https://invest-brands.cdn-tinkoff.ru/${logo[t]}x160.png`:null;
const names={SBER:'Сбербанк',LKOH:'Лукойл',YDEX:'Яндекс',SU26243:'ОФЗ 26243',SU26238:'ОФЗ 26238',TMOS:'Индекс МосБиржи',GAZP:'Газпром'};
const total=positions.reduce((s,p)=>s+p.currentValue,0);
const pay=(d,t,a,type)=>({figi:'F'+t,ticker:t,name:names[t],date:d,amount:a,currency:'rub',operationType:type});
const ev=(date,type,t,per,n)=>({date,type,figi:'F'+t,ticker:t,amountPerUnit:per,totalAmount:per*n,currency:'rub',isForecast:type==='dividend',isEstimatedAmount:false});
function api(path,url){
 if(path==='/auth/me')return {email:'demo@example.test'};
 if(path==='/settings/tinvest-token')return {connected:true,maskedToken:'t.de••••••mo00'};
 if(path==='/tinvest/accounts')return [{id:'a1',name:'Брокерский счёт',type:'ACCOUNT_TYPE_TINKOFF',openedDate:'2022-03-10',isIis:false}];
 if(path.startsWith('/tinvest/portfolio/'))return {totalValue:total,currency:'rub',expectedYieldPercent:11.8,positions};
 if(path==='/tinvest/snowball')return {history:series.map((p,i)=>({month:p.date.slice(0,7),total:[0,0,4200,0,6100,0,27300,0,11760,13260,6370,0][i]})),projection:[1,2,3,4,5,6].map(i=>({month:'2027-0'+i,total:[10322,0,11729,0,0,6372][i-1]})),costBasis:905000,yieldOnCost:0.094,currency:'rub',excludedAccounts:[]};
 if(path==='/tinvest/returns')return {currency:'rub',xirr:0.172,realizedPnl:38400,unrealizedPnl:96200,excludedAccounts:[],valueSeries:series,externalFlows:[{date:'2026-01-05',amount:600000},{date:'2026-03-05',amount:120000},{date:'2026-07-05',amount:185000}]};
 if(path==='/tinvest/received-payments')return {excludedAccounts:[],payments:[pay('2026-07-18','SBER',31400,'Выплата дивидендов'),pay('2026-07-18','SBER',-4082,'Удержание налога по дивидендам'),pay('2026-09-03','SU26243',11760,'Выплата купонов'),pay('2026-10-12','LKOH',13260,'Выплата дивидендов'),pay('2026-11-04','SU26238',6370,'Выплата купонов')]};
 if(path==='/tinvest/calendar')return {failedInstrumentCount:0,fetchedAt:'2026-12-23T10:00:00Z',events:[ev('2027-01-13','dividend','LKOH',397,26),ev('2027-03-03','coupon','SU26243',48.87,240),ev('2027-06-02','coupon','SU26238',35.4,180),ev('2027-07-19','dividend','SBER',37.6,900)]};
 if(path==='/tinvest/fx-rates')return {usdRub:92.4,eurRub:101.1};
 if(path==='/tinvest/logos')return Object.fromEntries(positions.map(p=>[p.figi,{logoUrl:logoUrl(p.ticker),name:names[p.ticker]}]));
 if(path==='/tinvest/bond-analytics')return {portfolioYtm:0.152,portfolioDuration:5.8,sensitivityRub:-16400,ladder:[{year:2038,marketValue:187440},{year:2041,marketValue:108540}],excludedFigis:[],positions:positions.filter(p=>p.instrumentType==='bond').map(p=>({figi:p.figi,ticker:p.ticker,ytm:0.151,duration:5.8,maturityDate:'2038-05-19',isFloater:false,isLinker:false,isPerpetual:false,isAmortizing:false,marketValue:p.currentValue}))};
 if(path==='/tinvest/ldv-status')return {excludedAccounts:[],accounts:[{accountId:'a1',positions:positions.map((p,i)=>({figi:p.figi,eligibility:'likely',nextLdvDate:'2027-0'+(i%8+1)+'-15',lots:[{quantity:p.quantity,buyDate:'2024-02-15',ldvFromDate:'2027-02-15',daysToLdv:54}]}))}]};
 if(path==='/tinvest/tax-forecast')return {taxYear:2026,excludedAccounts:[],accounts:[{accountId:'a1',preTaxReturn:134600,forecastNdfl:17498,postTaxReturn:117102,skippedForMissingFx:0}]};
 if(path==='/tinvest/iis-status')return {year:2026,accounts:[]};
 const one=()=>positions.find(p=>p.figi===url.searchParams.get('figi'))||positions[0];
 if(path==='/tinvest/instrument-prices'){const p=one();return {figi:p.figi,prices:series.map((s,i)=>({date:s.date,close:+(p.avgPrice+(p.currentPrice*0.99-p.avgPrice)*i/11+(i%3-1)*p.currentPrice*0.008).toFixed(2)}))}}
 if(path==='/tinvest/instrument'){const p=one(),pnl=Math.round(p.expectedYield),div=p.ticker==='SBER'?31400:0,cost=Math.round(p.avgPrice*p.quantity);return {figi:p.figi,ticker:p.ticker,name:names[p.ticker],instrumentType:p.instrumentType,logoUrl:logoUrl(p.ticker),currency:'rub',position:{quantity:p.quantity,averagePrice:p.avgPrice,currentPrice:p.currentPrice,currentValue:p.currentValue,unrealizedPnl:pnl},realizedPnl:0,trades:[{date:'2024-02-15',side:'buy',quantity:p.quantity,price:p.avgPrice,payment:-cost,accountId:'a1'}],dividends:div?[{date:'2026-07-18',amount:div,type:'Выплата дивидендов'}]:[],dividendsTotal:div,totalInvested:cost,totalReturn:pnl+div,accountIds:['a1'],excludedAccounts:[]}}
 return {};
}

window.__ss={getValueWithKeyAsync:async k=>localStorage.getItem('pet-invest:'+k),setValueWithKeyAsync:async(v,k)=>localStorage.setItem('pet-invest:'+k,v),deleteValueWithKeyAsync:async k=>localStorage.removeItem('pet-invest:'+k)};
localStorage.setItem('pet-invest:auth_token','demo');
const real=window.fetch.bind(window);
window.fetch=async(input,init)=>{const url=new URL(input.url||input,location.href);
  if(url.port!=='3001')return real(input,init);
  const body=url.pathname.startsWith('/auth/log')||url.pathname==='/auth/register'?{token:'demo'}:api(url.pathname,url);
  return new Response(JSON.stringify(body),{status:200,headers:{'Content-Type':'application/json'}})};
history.replaceState(null,'','/');   // роутер приложения ждёт корень сайта
