const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["_astro/gun-icons.CUjbTzdL.js","_astro/catalog.CL29fXZF.js"])))=>i.map(i=>d[i]);
import{_ as Re}from"./preload-helper.BlTxHScW.js";const C=document.querySelector("#profile");let $e={};const U=new URLSearchParams(location.search),v=U.get("id")??"",y=U.get("sync")??"",Te=U.get("job")??"",ge=U.get("reward")??"",c=r=>String(r??"").replace(/[&<>"']/g,l=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[l]??l);function be(r){return r==null?"—":`$${new Intl.NumberFormat("ru-RU").format(r)}`}const m=r=>r==null?"—":new Intl.NumberFormat("ru-RU").format(r);function N(r){const l=new Date(String(r??""));return Number.isNaN(l.getTime())?"":new Intl.DateTimeFormat("ru-RU",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}).format(l)}function ae(r){const l=new Date(String(r??""));return Number.isNaN(l.getTime())?"":new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"short",year:"numeric"}).format(l)}function q(r,l){if(r==null||l==null)return"";const h=Number(r)-Number(l);if(!h)return"";const i=h>0?"+":"−";return`<em class="${h>0?"up":"down"}">${i}${new Intl.NumberFormat("ru-RU").format(Math.abs(h))}</em>`}function Oe(r,l="#e4b04a"){const h=r.map(u=>u.wardog_level??0);if(h.length<2)return'<p class="note">Один снимок. Линия появится после следующего обновления.</p>';const i=Math.max(...h,1),$=Math.min(...h),g=Math.max(i-$,1),_=640,b=180,z=_/(h.length-1),ne=u=>18+(1-(u-$)/g)*(b-44),w=h.map((u,T)=>[T*z,ne(u)]);let R=`M${w[0][0]},${w[0][1]}`;for(let u=0;u<w.length-1;u++){const T=w[u-1]??w[u],A=w[u],M=w[u+1],F=w[u+2]??M,V=A[0]+(M[0]-T[0])/6,O=M[0]-(F[0]-A[0])/6,a=Math.min(Math.max(A[1]+(M[1]-T[1])/6,0),b),W=Math.min(Math.max(M[1]-(F[1]-A[1])/6,0),b);R+=` C${V.toFixed(1)},${a.toFixed(1)} ${O.toFixed(1)},${W.toFixed(1)} ${M[0].toFixed(1)},${M[1].toFixed(1)}`}const S=`${R} L${_},${b} L0,${b} Z`,Z=h.at(-1)??0,I=`lvl${Math.random().toString(36).slice(2,7)}`,H=[.25,.5,.75].map(u=>`<line class="grid-line" x1="0" x2="${_}" y1="${(b*u).toFixed(0)}" y2="${(b*u).toFixed(0)}"></line>`).join("");return`<svg class="dossier-chart" viewBox="0 0 ${_} ${b}" preserveAspectRatio="none" role="img" aria-label="Уровень по снимкам">
      <defs>
        <linearGradient id="${I}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb703" stop-opacity="0.55"/><stop offset="1" stop-color="#ffb703" stop-opacity="0"/></linearGradient>
        <filter id="${I}g" x="-5%" y="-30%" width="110%" height="160%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      ${H}
      <path d="${S}" fill="url(#${I})"></path>
      <path d="${R}" fill="none" stroke="#ffb703" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" filter="url(#${I}g)"></path>
    </svg>
    <p class="dossier-axis"><span>${c(ae(r[0]?.created_at))}</span><span>${c(ae(r.at(-1)?.created_at))} · ${m(Z)} ур.</span></p>`}async function Be(){C.innerHTML="<p>Steam забирает карьеру из игры. WARDOGS должен быть закрыт. Не закрывай вкладку.</p>";for(let r=0;r<45;r++){const l=await fetch(`/api/auth/status?job=${encodeURIComponent(Te)}`).then($=>$.json()).catch(()=>null);if(!l||l.status==="pending"){await new Promise($=>setTimeout($,2e3));continue}const h=l.next||(v?`/p/?id=${v}`:"/ratings"),i=new URL(h,location.origin);l.status==="ok"?(l.flag?i.searchParams.set("sync",l.flag):i.searchParams.delete("sync"),l.coins>0?i.searchParams.set("reward",String(l.coins)):l.already&&i.searchParams.set("reward","done"),!i.searchParams.get("id")&&l.steamId&&i.searchParams.set("id",l.steamId)):i.searchParams.set("sync",l.sync||"expired"),i.searchParams.delete("job"),location.replace(i.pathname+i.search);return}location.replace(v?`/p/?id=${v}&sync=token_timeout`:"/ratings?sync=token_timeout")}if(y==="wait")await Be();else if(/^\d{17}$/.test(v)){const[r,l,h]=await Promise.all([fetch(`/api/players/${v}`).then(async i=>i.ok?i.json():null),fetch("/api/me").then(i=>i.json()).catch(()=>({user:null})),Re(()=>import("./gun-icons.CUjbTzdL.js"),__vite__mapDeps([0,1])).then(i=>i.default)]);if($e=h,!r)C.innerHTML="<h1>Профиль ещё не создан</h1><p>Игрок не входил через Steam на этом сайте.</p>";else{const i=r.user,$=Array.isArray(r.history)?r.history:[],g=$.at(-1),_=$.length>1?$.at(-2):void 0,b=l.user?.steam_id===v,z=!$.length,w=[["role_assault","Штурм","/art/t_ui_icon_role_infantry.webp"],["role_medic","Медик","/art/t_ui_icon_role_medic.webp"],["role_recon","Разведка","/art/t_ui_icon_role_recon.webp"],["role_support","Поддержка","/art/t_ui_icon_role_support.webp"],["role_driver","Водитель","/art/t_ui_icon_role_driver.webp"],["role_pilot","Пилот","/art/t_ui_icon_role_pilot.webp"]].map(([e,t,s])=>({key:e,name:t,icon:s,level:Number(g?.[e]??0)||0})),R=Math.max(...w.map(e=>e.level),1),S=w.reduce((e,t)=>t.level>e.level?t:e,w[0]),Z=!!i.hide_leaderboard||!i.cis_opt_in,I=Number(r.ladder?.place),H=I>0?`место #${I}`:Z?"скрыт из топа":"вне топ-200",u=r.squad,A=(e=>/^\/api\/media\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(String(e??""))?String(e):"")(u?.logo),F=["orange","gold","blue","red","green"].find(e=>e===i.accent)??"",V={orange:"#ff4d1c",gold:"#e4b04a",blue:"#6ea2ff",red:"#ff5a4a",green:"#3dba7a"},O=String(i.motto??"").trim(),a=r.combat,W=e=>e==="win"?"Победа":e==="loss"?"Поражение":e==="leave"?"Досрочный выход":"—",ve=e=>e==="win"?"win":e==="loss"?"loss":"",k=(a?.history??[]).filter(e=>e.result==="win"||e.result==="loss"),E=Number(a?.historyTotal??k.length),oe=r.punishments??[],we=e=>e.untilAt?`до ${N(e.untilAt)}`:e.active?"до снятия":e.liftedAt?`снято ${N(e.liftedAt)}`:"—",B={lone:"/brand/operators/lone.webp",valk:"/brand/operators/valk.webp",mant:"/brand/operators/mant.webp"}[String(a?.side||"")]??"",ie=e=>{const t=e.toLowerCase();return t.includes("valk")?"valk":t.includes("mant")?"mant":t.includes("lone")?"lone":""},ye=e=>{const t=e.toLowerCase();return t.includes("valk")?"/brand/factions/vk.webp":t.includes("mant")?"/brand/factions/mc.webp":t.includes("lone")||t.includes("star")?"/brand/factions/ls.webp":""},ke=e=>{const t=e.trim(),s=t.toLowerCase();return!t||s==="white"||s==="unknown"?"":t},re=e=>{const t=e.toLowerCase();return t.includes("ozet")||t.includes("madrid")||t.includes("europe")?{file:"ozeti",title:"Ozeti"}:t.includes("sabat")||t.includes("moscow")||t.includes("russia")?{file:"sabatulo",title:"Sabatulo"}:t.includes("bakur")||t.includes("kavkaz")?{file:"bakurani",title:"Bakurani"}:t.includes("zesta")||t.includes("america")||t.includes("detroit")?{file:"zestafona",title:"Zestafona"}:null},J=e=>{const t=e.trim().toLowerCase();return!t||t==="default"||t==="неизвестно"?"":$e[t]||""},K=(e,t,s="")=>`<span class="piece${s?` ${s}`:""}">${e?`<img src="${e}" alt="" width="28" height="20" loading="lazy" decoding="async" />`:""}<span>${c(t)}</span></span>`,ce=e=>e?.name?`${c(e.name)} · ${m(e.count)}×`:"—",X=a?.weapons??[],_e=Math.max(...X.map(e=>Number(e.kills)||0),1),le=a?.since||a?.last?`Играет здесь с ${c(N(a?.since)||"—")} · последний раз ${c(N(a?.last)||"—")}`:"",D=(e,t=0,s="")=>{if(e==null||e===""||!Number.isFinite(Number(e)))return"<b>—</b>";const o=Number(e),d=o.toLocaleString("ru-RU",{minimumFractionDigits:t,maximumFractionDigits:t});return`<b data-count="${o}" data-dec="${t}" data-suffix="${c(s)}">${d}${c(s)}</b>`},de={crosshair:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 13v4M8 20h8"/>',ruler:'<path d="M3 15 15 3l6 6L9 21 3 15Z"/><path d="m7 11 2 2M10 8l2 2M13 5l2 2"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',swords:'<path d="m5 19 9-9M14 5h5v5M5 5l14 14"/>',shield:'<path d="M12 3 4 6v6c0 4.500 3.400 7.700 8 9 4.600-1.300 8-4.500 8-9V6l-8-3Z"/>'},P=e=>`<svg class="tile-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${de[e]??""}</svg>`,xe=[...k].sort((e,t)=>(Date.parse(String(e.endedAt))||0)-(Date.parse(String(t.endedAt))||0)),Y=e=>{const t=xe.map(p=>p[e]==null?Number.NaN:Number(p[e])).filter(p=>Number.isFinite(p)).slice(-14);if(t.length<2)return"";const s=Math.max(...t),o=Math.min(...t),d=Math.max(s-o,1e-6),n=t.map((p,f)=>`${f?"L":"M"}${(f*(100/(t.length-1))).toFixed(1)},${(34-(p-o)/d*28).toFixed(1)}`).join(" ");return`<svg class="spark" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true"><path class="spark-fill" d="${n} L100,36 L0,36 Z"/><path class="spark-line" d="${n}" vector-effect="non-scaling-stroke"/></svg>`},Q=k.map(e=>re(String(e.map||""))).find(Boolean)?.file??"ozeti",pe=Number(ge),Se=pe>0?`За обновление статистики начислено ${pe} очков. Следующие — завтра.`:ge==="done"?"Сегодняшние 10 очков за обновление статистики уже начислены.":"",Me=y==="same"?"Цифры те же, что уже были. Свежее игра отдаст, если закрыть WARDOGS и снять ещё раз.":y==="game_running"?"Игра была запущена — карьеру так не снять. Полностью закрой WARDOGS (не сверни), потом «Снять из игры» или «Обновить статистику».":y==="stale"?"Игра не отдала свежий снимок. Записали последние известные цифры. Закрой клиент и сними ещё раз.":y==="access_denied"?"Steam отменён. Нажми «Снять из игры» и подтверди вход.":y==="expired"?"Код входа истёк. Нажми «Снять из игры» ещё раз.":y==="token_timeout"||y==="token_err"||y&&y.startsWith("token_")?"Tracker не успел отдать карьеру. Закрой WARDOGS и нажми «Снять из игры» ещё раз.":y&&y!=="ok"&&y!=="wait"?"Не вышло снять карьеру. Закрой игру и нажми ещё раз.":z&&!a?"Цифр ещё нет. Сделай по шагам: 1) полностью закрой WARDOGS; 2) нажми «Обновить статистику» или «Снять из игры»; 3) подтверди Steam. Пока игра открыта — снимок не пишется.":"",ue=[Se,Me].filter(Boolean).join(" "),De=k.some(e=>N(e.endedAt)),Le=k.some(e=>String(e.server||"").trim()),me=e=>e.map(t=>{const s=re(String(t.map||"")),o=s?.title||String(t.map||""),d=o?K(s?`/brand/maps/${s.file}-960.webp`:"",`${o}${t.minutes?` · ${m(t.minutes)} мин`:""}`,"map"):"—",n=ke(String(t.faction||"")),p=n?K(ye(n),n):"—",f=String(t.weapon||"").trim(),x=f&&f.toLowerCase()!=="default"?K(J(f)?`/art/${J(f)}`:"",f,"gun"):"—";return`<tr>
          ${De?`<td>${c(N(t.endedAt)||"—")}</td>`:""}
          ${Le?`<td>${c(t.server||"—")}</td>`:""}
          <td>${d}</td>
          <td class="${ie(n)}">${p}</td>
          <td class="${ve(t.result)}">${W(t.result)}</td>
          <td>${t.place?`#${m(t.place)}${t.field?` из ${m(t.field)}`:""}`:"—"}</td>
          <td>${m(t.kills)}</td>
          <td>${m(t.deaths)}</td>
          <td>${t.kd==null?"—":Number(t.kd).toLocaleString("ru-RU",{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
          <td>${m(t.headshots)}</td>
          <td>${m(t.teamkills)}</td>
          <td>${x}</td>
        </tr>`}).join(""),ee=e=>e==="dm_closed"?"Бот не смог написать в личку. На сервере FOB: ПКМ по серверу → настройки приватности → разреши личные сообщения. Или нажми «Войти через Discord».":e==="not_in_guild"?"Этого Discord нет на сервере FOB. Зайди на discord.gg/fob, затем нажми «Привязать» ещё раз — или войди через Discord.":e==="bot_cant_see"?"Бот не видит участников сервера. Напиши в тикет или привяжи через «Войти через Discord».":e==="denied"?"В личке нажали «Это не я». Вставь свой ID ещё раз.":e==="taken"?"Этот Discord уже привязан к другому Steam.":"Не получилось. Проще: кнопка «Войти через Discord». Либо зайди на discord.gg/fob, открой ЛС от участников сервера и нажми «Привязать» ещё раз.",Ne=e=>{const t=e.discordRequest,s=!!(e.discordLinked||e.user?.discord_id),o=String(e.user?.discord_name||"привязан"),d=new URLSearchParams(location.search).get("discord");let n="Нужен для кланового VIP и очков за чат. Надёжнее — «Войти через Discord». Либо ID: настройки Discord → расширенные → режим разработчика → ПКМ по себе → «Копировать ID», потом подтверди в личке бота.";d==="taken"?n="Этот Discord уже привязан к другому Steam.":d==="ok"?n="Discord привязан.":s&&!t?n="Клановый VIP и очки за чат идут на этот аккаунт.":t?.status==="dm"?n="Бот написал в личку. Нажми там «Подтвердить».":t?.status==="pending"?n="Ищем этот Discord на сервере FOB…":t?.status==="failed"&&(n=ee(t.detail));const p=e.discordLink?`<a class="btn small" href="/auth/discord">${s?"Сменить через Discord":"Войти через Discord"}</a>`:"";return s&&!t?`<form class="dossier-tune" id="discord-form">
            <p class="eyebrow">Discord</p>
            <p>Привязан: <strong>${c(o)}</strong></p>
            ${p}
            <button class="btn ghost small" id="discord-unlink" type="button">Отвязать</button>
            <p class="note" id="discord-note">${c(n)}</p>
          </form>`:`<form class="dossier-tune" id="discord-form">
          <p class="eyebrow">Discord</p>
          ${p?`<p class="note">Сначала зайди на <a href="https://discord.gg/fob" target="_blank" rel="noopener">discord.gg/fob</a>, потом удобнее привязать кнопкой ниже.</p>${p}<p class="note">Или по ID:</p>`:""}
          <label>ID Discord
            <input id="discord-id" inputmode="numeric" maxlength="20" autocomplete="off" placeholder="17–20 цифр" value="${c(String(t?.discordId||""))}" />
          </label>
          <button class="btn small" type="submit">Привязать по ID</button>
          <p class="note" id="discord-note">${c(n)}</p>
        </form>`},Ce=()=>{const e='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 .2 20 8.4 8.4 0 0 1-1.3-5.2l-2.6 1.1a2.3 2.3 0 1 1-1.5-1.6l2.4-1a3.7 3.7 0 1 1 5.6-2.6l2.6-1.1A10 10 0 0 0 12 2Zm3.4 6.2a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4ZM7.2 16.2a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Z"/></svg>',t='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.3 5.2A16.6 16.6 0 0 0 15.1 4l-.4.8a14.6 14.6 0 0 1 3.6 1.5 12.6 12.6 0 0 0-12.6 0A13.5 13.5 0 0 1 9.3 4.8L8.9 4a16.6 16.6 0 0 0-4.2 1.2C2.2 8.2 1.5 11.2 1.7 14c1.8 1.3 3.5 2.1 5.2 2.6l.7-1.1a9 9 0 0 1-1.5-.7l.4-.3c3 1.4 6.2 1.4 9.2 0l.3.3c-.5.3-1 .5-1.5.7l.7 1.1c1.7-.5 3.4-1.3 5.2-2.6.4-3.3-.4-6.2-2.1-8.8ZM9.2 13.2c-.8 0-1.5-.8-1.5-1.7s.7-1.6 1.5-1.6 1.5.7 1.5 1.6-.7 1.7-1.5 1.7Zm5.6 0c-.8 0-1.5-.8-1.5-1.7s.7-1.6 1.5-1.6 1.5.7 1.5 1.6-.7 1.7-1.5 1.7Z"/></svg>',s='<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 9.2 17 19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',o='<svg class="tick miss" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',d=!!(i.discord_name||b&&(l.discordLinked||l.user?.discord_id)),n=i.discord_name?c(String(i.discord_name)):"Discord",p=d?`<span class="link-chip on">${t}<span>${n}</span>${s}</span>${b?'<button class="linkish" id="discord-unlink" type="button">Отвязать</button>':""}`:b?`<a class="link-chip off" href="#discord-form">${t}<span>Привязать</span>${o}</a>`:`<span class="link-chip off">${t}<span>Discord</span>${o}</span>`;return`<div class="dossier-links">
          <div class="link-row">
            <a class="link-chip on" href="https://steamcommunity.com/profiles/${c(v)}" target="_blank" rel="noopener">${e}<span>Steam</span>${s}</a>
            ${p}
          </div>
          ${b&&!d?Ne(l):""}
        </div>`};C.removeAttribute("aria-busy");const G=r.vip==="clanvip"||r.vip==="vip"?r.vip:"",Ie=G==="clanvip"?" frame-clanvip":G==="vip"?" frame-vip":"",Ae=G==="clanvip"?'<span class="dossier-vip-mark clanvip">VIP КЛАНА</span>':G==="vip"?'<span class="dossier-vip-mark vip">VIP</span>':"";let te="";try{te=`
        <article class="dossier"${F?` data-accent="${F}"`:""}>
          <header class="dossier-hero${B?" has-op":""}">
            <img class="dossier-bg dossier-map" alt="" src="/brand/maps/${Q}-960.webp" srcset="/brand/maps/${Q}-960.webp 960w, /brand/maps/${Q}-1440.webp 1440w" sizes="100vw" width="960" height="960" decoding="async" fetchpriority="high" />
            ${i.avatar?`<img class="dossier-bg dossier-tint" alt="" src="${c(i.avatar)}" />`:""}
            <div class="dossier-id">
              <div class="dossier-face">
                <img class="dossier-avatar${Ie}" alt="" src="${c(i.avatar??"")}" />
                ${Ae}
                ${A?`<img class="dossier-clan" alt="" src="${c(A)}" />`:""}
              </div>
              <div>
                <p class="eyebrow">Досье · сезон 03</p>
                <h1>${c(i.persona??i.steam_id)}</h1>
                ${O?`<p class="dossier-line">${c(O)}</p>`:""}
                <div class="dossier-tags">
                  <span class="pill">${c(H)}</span>
                  ${S.level?`<span class="pill now">${c(S.name)} ${S.level}</span>`:""}
                  ${u?`<a class="pill" href="/squad/?id=${u.id}">[${c(u.tag)}] ${c(u.name)}</a>`:'<span class="pill old">без сквада</span>'}
                  ${i.country?`<span class="pill">${c(i.country)}</span>`:""}
                </div>
                ${Ce()}
              </div>
              <div class="dossier-level">
                <img src="/art/t_ui_icon_careerlevel_600.webp" alt="" />
                <b>${g?.wardog_level??"—"}</b>
                <span>уровень ${q(g?.wardog_level,_?.wardog_level)}</span>
              </div>
            </div>
            ${B?`<div class="dossier-op-wrap"><img class="dossier-op" alt="" src="${B.replace(".webp","-480.webp")}" srcset="${B.replace(".webp","-480.webp")} 480w, ${B} 640w" sizes="340px" width="340" height="470" decoding="async" /></div>`:""}
          </header>
          ${ue?`<p class="note dossier-alert" id="sync-note">${c(ue)}</p>`:'<p class="note" id="sync-note"></p>'}
          <section class="dossier-meters">
            <div><span>Опыт ${q(g?.xp,_?.xp)}</span><b>${m(g?.xp)}</b></div>
            <div><span>Деньги ${q(g?.cash,_?.cash)}</span><b>${be(g?.cash)}</b></div>
            <div><span>Золото ${q(g?.gold,_?.gold)}</span><b><img src="/art/t_ui_goldbars_icon.webp" alt="" />${g?.gold??"—"}</b></div>
            <div><span>Открытия</span><b>${g?.unlocks??"—"}</b></div>
            <div><span>Стоимость</span><b>${be(g?.account_value)}</b></div>
            <div><span>Снимков</span><b>${$.length}</b></div>
          </section>
          ${a?`<section class="fight-card">
            <header>
              <p class="eyebrow">Статистика игрока</p>
              <p>Этот сервер, за всё время</p>
            </header>
            <div class="bento">
              <div class="tile tile-kd">
                <span>К/Д</span>
                ${D(a.kd,2)}
                <small>${m(a.kills)} убийств · ${m(a.deaths)} смертей</small>
                <em>Место #${m(a.place)} из ${m(a.of)}</em>
                ${Y("kd")}
              </div>
              <div class="tile tile-win">
                <div class="tile-ring" style="--p:${Math.max(0,Math.min(100,Number(a.winrate)||0))}" aria-hidden="true">
                  <b>${a.winrate==null?"—":`${Number(a.winrate).toFixed(0)}%`}</b>
                </div>
                <span>Винрейт · последние 10</span>
                <small>${Number(a.winGames)>0?`${m(a.winGames)} ${Number(a.winGames)===1?"матч":Number(a.winGames)<5?"матча":"матчей"} · от 80 игроков`:"Матчи от 80 игроков, 15+ мин"}</small>
                ${(a.form??[]).length?`<div class="form" role="img" aria-label="Последние игры">${(a.form??[]).slice().reverse().map(e=>`<i class="${e==="win"?"win":"loss"}" title="${e==="win"?"Победа":"Поражение"}"></i>`).join("")}</div>`:""}
              </div>
              <div class="tile">
                <span>ELO · FOB</span>
                ${D(a.elo)}
                <small>${a.eloLevel!=null?`уровень ${m(a.eloLevel)}`:"после побед на сервере"}${Number(a.eloGames)>0?` · ${m(a.eloGames)} игр`:""}</small>
              </div>
              <div class="tile"><span>Хедшоты</span>${D(a.headshotPct,1,"%")}<small>${a.headshots==null?"":`${m(a.headshots)} шт.`}</small>${Y("headshots")||P("crosshair")}</div>
              <div class="tile"><span>Лучший матч</span>${D(a.bestMatch)}<small>убийств</small>${Y("kills")||P("trophy")}</div>
              <div class="tile"><span>Самое дальнее</span>${D(a.longest,0," м")}${P("ruler")}</div>
              <div class="tile"><span>Ср. дистанция</span>${D(a.average,0," м")}${P("target")}</div>
              <div class="tile"><span>Матчи</span>${E?D(E):"<b>—</b>"}<small>${E?`по ${a.perMatch??"—"} убийств`:""}</small>${P("swords")}</div>
              <div class="tile"><span>Основная сторона</span><b class="${ie(String(a.faction||""))}">${c(String(a.faction||"").trim())||"—"}</b>${P("shield")}</div>
              <div class="tile"><span>Убийства своих</span>${D(a.teamkills)}${P("shield")}</div>
              <div class="tile tile-wide">
                <p><span>Заклятый враг</span><b>${ce(a.enemy)}</b></p>
                <p><span>Любимая цель</span><b>${ce(a.target)}</b></p>
              </div>
            </div>
            ${X.length?`<div class="fight-card-guns">
              <p class="eyebrow">Оружие</p>
              ${X.map((e,t)=>{const s=String(e.name||"неизвестно"),o=J(s),d=Number(e.kills)||0,p=d>=10&&(Number(e.headshots)||0)/d>=.2?`<svg class="gun-tag" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" role="img" aria-label="Много хедшотов"><title>Много хедшотов</title>${de.crosshair}</svg>`:"";return`<p class="gun-bar">${o?`<img src="/art/${o}" alt="" width="76" height="30" loading="lazy" decoding="async" />`:'<span class="ico-gap">—</span>'}<span class="gun-body"><b>${c(s)}${p}</b><i><u style="--w:${Math.max(3,Math.round(d/_e*100))}%;--d:${t*90}ms"></u></i></span><span class="gun-num"><strong>${m(e.kills)}</strong> · ${m(e.headshots)} HS</span></p>`}).join("")}
            </div>`:'<p class="note">Оружие, хедшоты и дистанция появятся со следующими убийствами, которые пришлёт сервер.</p>'}
            ${le?`<p class="note">${le}</p>`:""}
          </section>
          ${k.length?`<section class="match-log">
            <header>
              <p class="eyebrow">Матчи</p>
              <p>Сезон · 15+ мин · Nightwatch + наш фид</p>
            </header>
            <div class="match-scroll">
              <table>
                <thead>
                  <tr>${k.some(e=>N(e.endedAt))?"<th>Завершено</th>":""}${k.some(e=>String(e.server||"").trim())?"<th>Сервер</th>":""}<th>Карта</th><th>Сторона</th><th>Результат</th><th>Место</th><th>У</th><th>С</th><th>К/Д</th><th>ХШ</th><th>ТК</th><th>Оружие</th></tr>
                </thead>
                <tbody id="match-rows">
                  ${me(k)}
                </tbody>
              </table>
            </div>
            ${E>k.length?`<button class="btn-outline small" id="more-matches" type="button" data-offset="${k.length}">Ещё матчи</button>`:""}
          </section>`:""}`:""}
          ${oe.length?`<section class="punishments">
            <header>
              <p class="eyebrow">Наказания</p>
              <p>Этот сервер</p>
            </header>
            <table>
              <thead><tr><th>Что</th><th>За что</th><th>Когда</th><th>Срок</th></tr></thead>
              <tbody>
                ${oe.map(e=>`<tr>
                  <td>${e.kind==="ban"?"Бан":"Наказание"}</td>
                  <td>${c(e.reason||"не указана")}</td>
                  <td>${c(N(e.startedAt)||"—")}</td>
                  <td>${c(we(e))}</td>
                </tr>`).join("")}
              </tbody>
            </table>
          </section>`:""}
          <section class="dossier-split">
            <div class="panel">
              <p class="eyebrow">Классы</p>
              <h2>${S.level?c(S.name):"Классов пока нет"}</h2>
              <div class="class-lanes">
                ${w.map(e=>`
                  <div class="lane${e.name===S.name&&e.level?" lead":""}">
                    <img src="${e.icon}" alt="" width="22" height="22" loading="lazy" decoding="async" />
                    <span>${e.name}</span>
                    <i><b style="--w:${Math.round(e.level/R*100)}%"></b></i>
                    <strong>${e.level||"—"}</strong>
                  </div>`).join("")}
              </div>
            </div>
            <div class="panel">
              <p class="eyebrow">Как рос уровень</p>
              <h2>${$.length>1?q(g?.wardog_level,$[0]?.wardog_level)?`${q(g?.wardog_level,$[0]?.wardog_level)} с первого снимка`:"Уровень держится":"Ждём второй снимок"}</h2>
              ${Oe($,V[F]??"#e4b04a")}
              <p class="note">Последний снимок: ${c(ae(g?.created_at)||"ещё не было")}. <a href="https://steamcommunity.com/profiles/${v}">Steam</a> · <button class="linkish" id="copy-profile" type="button">Скопировать ссылку</button></p>
            </div>
          </section>
          ${b?`<form class="dossier-tune" id="tune">
            <label>Строка под ником
              <input id="motto" maxlength="80" value="${c(O)}" placeholder="Коротко о себе, до 80 знаков" />
            </label>
            <div class="swatches" role="radiogroup" aria-label="Цвет досье">
              ${[["","Как есть"],["orange","Огонь"],["gold","Золото"],["blue","Синий"],["red","Красный"],["green","Зелёный"]].map(([e,t])=>`
                <label class="swatch">
                  <input type="radio" name="accent" value="${e}" ${F===e?"checked":""} />
                  <i class="dot ${e||"plain"}"></i>
                  <span>${t}</span>
                </label>`).join("")}
            </div>
            <button class="btn small" type="submit">Сохранить вид</button>
            <p class="note" id="tune-note">Строку и цвет видят все, кто откроет это досье. Баннер сквада здесь не показывается.</p>
          </form>
          <div class="dossier-own">
            <a class="btn small" href="/auth/wardogs/start?next=/p&steamId=${c(v)}">Снять из игры</a>
            <button class="btn ghost small" id="resync" type="button">Из открытой базы</button>
            <label class="check"><input id="show-top" type="checkbox" ${i.cis_opt_in&&!i.hide_leaderboard?"checked":""}/> Показывать в топе</label>
            <p class="note">Закрой WARDOGS, нажми «Снять из игры», подтверди Steam — мы только запишем цифры. Вход на сайт в шапке отдельно. Клановый VIP и очки за чат идут на Discord, привязанный здесь.</p>
          </div>`:""}
        </article>
      `}catch{te='<h1>Не удалось открыть досье</h1><p class="note">Обнови страницу. Если полоски останутся — напиши в Discord.</p>'}C.innerHTML=te,document.querySelector("#more-matches")?.addEventListener("click",async e=>{const t=e.currentTarget;t.disabled=!0;const s=Number(t.dataset.offset)||k.length;try{const o=await fetch(`/api/players/${v}/matches?offset=${s}&limit=25`),d=o.ok?await o.json():null,n=(Array.isArray(d?.matches)?d.matches:[]).filter(x=>x.result==="win"||x.result==="loss"),p=document.querySelector("#match-rows");p&&n.length&&p.insertAdjacentHTML("beforeend",me(n));const f=s+(Array.isArray(d?.matches)?d.matches.length:0);d?.hasMore?(t.dataset.offset=String(f),t.disabled=!1):t.remove()}catch{t.disabled=!1}});const he=window.matchMedia("(prefers-reduced-motion: reduce)").matches,L=C.querySelector(".dossier-hero");L&&!he&&(L.addEventListener("pointermove",e=>{const t=L.getBoundingClientRect();L.style.setProperty("--px",((e.clientX-t.left)/t.width-.5).toFixed(3)),L.style.setProperty("--py",((e.clientY-t.top)/t.height-.5).toFixed(3))}),L.addEventListener("pointerleave",()=>{L.style.setProperty("--px","0"),L.style.setProperty("--py","0")}));const Fe=e=>{const t=Number(e.dataset.count),s=Number(e.dataset.dec)||0,o=e.dataset.suffix??"",d=performance.now(),n=p=>{const f=Math.min(1,(p-d)/1200),x=1-Math.pow(1-f,3);e.textContent=`${(t*x).toLocaleString("ru-RU",{minimumFractionDigits:s,maximumFractionDigits:s})}${o}`,f<1&&requestAnimationFrame(n)};requestAnimationFrame(n)},Pe=C.querySelectorAll("[data-count]");if(!he&&"IntersectionObserver"in window){const e=new IntersectionObserver(t=>{for(const s of t)s.isIntersecting&&(e.unobserve(s.target),Fe(s.target))},{threshold:.4});Pe.forEach(t=>e.observe(t))}const je=async()=>{const e=document.querySelector("#show-top").checked;await fetch("/api/me",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({showInTop:e})})};document.querySelector("#show-top")?.addEventListener("change",je);const fe=()=>document.querySelector("#discord-note"),se={pending:"Ищем этот Discord на сервере FOB…",dm:"Бот написал в личку. Нажми там «Подтвердить».",linked:"Discord привязан.",taken:"Этот Discord уже привязан к другому Steam.",dm_closed:"Бот не смог написать в личку. На сервере FOB разреши личные сообщения от участников — или «Войти через Discord».",not_in_guild:"Этого Discord нет на сервере FOB. Зайди на discord.gg/fob и нажми ещё раз — или «Войти через Discord».",bot_cant_see:"Бот не видит участников. Привяжи через «Войти через Discord» или тикет.",denied:"В личке нажали «Это не я». Вставь свой ID ещё раз.",bad_request:"Нужен числовой ID Discord, 17–20 цифр.",failed:"Не получилось. Проще кнопка «Войти через Discord»."};document.querySelector("#discord-form")?.addEventListener("submit",async e=>{e.preventDefault();const t=fe(),s=document.querySelector("#discord-id");if(!s||!t)return;const o=e.currentTarget.querySelector('button[type="submit"]');o&&(o.disabled=!0),t.textContent="Отправляю…";try{const d=await fetch("/api/me/discord",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({discordId:s.value.trim()})});if(d.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}const n=await d.json().catch(()=>({})),p=n.error||n.detail||n.status||"";if(t.textContent=se[p]||ee(n.detail||n.error),n.status==="linked")location.reload();else if(n.status==="pending"||n.status==="dm"){const f=window.setInterval(async()=>{const x=await fetch("/api/me").then(qe=>qe.json()).catch(()=>null),j=x?.discordRequest;if(x?.discordLinked){window.clearInterval(f),location.reload();return}(j?.status==="failed"||j?.status==="dm")&&(t.textContent=se[j.detail]||se[j.status]||ee(j.detail),j.status==="failed"&&window.clearInterval(f))},3e3);window.setTimeout(()=>window.clearInterval(f),18e4)}}catch{t.textContent="Сайт не ответил. Нажми ещё раз."}o&&(o.disabled=!1)}),document.querySelector("#discord-unlink")?.addEventListener("click",async()=>{const e=fe();if(!window.confirm("Отвязать Discord от этого Steam?"))return;const t=await fetch("/api/me/discord",{method:"DELETE"});if(t.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}t.ok?location.reload():e&&(e.textContent="Не отвязалось. Обнови страницу.")}),document.querySelector("#tune")?.addEventListener("submit",async e=>{e.preventDefault();const t=document.querySelector("#tune-note"),s=document.querySelector("#motto"),o=document.querySelector('input[name="accent"]:checked'),d=await fetch("/api/me",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({motto:s?.value??"",accent:o?.value??""})});if(d.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}if(!d.ok){t.textContent="Не сохранилось. Выбери цвет из списка и укороти строку.";return}location.reload()}),document.querySelector("#resync")?.addEventListener("click",async()=>{const e=document.querySelector("#sync-note"),t=document.querySelector("#resync");t.disabled=!0,e.classList.add("dossier-alert"),e.textContent="Обновляю статистику…";try{const s=await fetch(`https://wardogstracker.gg/api/v1/players/${v}`,{signal:AbortSignal.timeout(8e3)}),o=s.ok?await s.json().catch(()=>null):null,d=await fetch("/api/me/sync",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(o&&o.player?{player:o.player}:{}),signal:AbortSignal.timeout(8e3)});if(d.status===401){location.href=`/auth/steam?next=${encodeURIComponent(`/p/?id=${v}`)}`;return}const n=await d.json().catch(()=>({}));if(n.saved){const p=new URL("/p/",location.origin);p.searchParams.set("id",v),n.unchanged&&p.searchParams.set("sync","same"),n.coins?p.searchParams.set("reward",String(n.coins)):n.already&&p.searchParams.set("reward","done"),location.href=p.pathname+p.search;return}e.textContent=n.reason==="tracker_down"?"База карьеры не ответила. Нажми ещё раз.":"В открытой базе этого игрока ещё нет."}catch{e.textContent="Слишком долго. Нажми ещё раз — запрос оборвался."}t.disabled=!1}),document.querySelector("#copy-profile")?.addEventListener("click",async()=>{const e=document.querySelector("#copy-profile");if(!e)return;const t=location.href;let s=!1;try{await navigator.clipboard.writeText(t),s=!0}catch{const o=document.createElement("textarea");o.value=t,o.setAttribute("readonly",""),o.style.position="fixed",o.style.left="-9999px",document.body.append(o),o.select();try{s=document.execCommand("copy")}catch{s=!1}o.remove()}e.textContent=s?"Ссылка скопирована":"Не скопировалось"})}}else try{const l=(await fetch("/api/me").then(h=>h.json()))?.user?.steam_id;/^\d{17}$/.test(l||"")?location.replace(`/p/?id=${l}`):C.innerHTML='<h1>Такой страницы нет</h1><p><a class="btn" href="/auth/steam?next=/ratings">Войти через Steam</a></p>'}catch{C.innerHTML="<h1>Такой страницы нет</h1>"}
