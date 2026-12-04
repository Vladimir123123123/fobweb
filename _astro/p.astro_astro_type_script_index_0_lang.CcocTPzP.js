const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["_astro/gun-icons.CUjbTzdL.js","_astro/catalog.CL29fXZF.js"])))=>i.map(i=>d[i]);
import{_ as je}from"./preload-helper.BlTxHScW.js";const k=document.querySelector("#profile");let $e={};const U=new URLSearchParams(location.search),v=U.get("id")??"",w=U.get("sync")??"",Re=U.get("job")??"",be=U.get("reward")??"",c=r=>String(r??"").replace(/[&<>"']/g,l=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[l]??l);function ge(r){return r==null?"—":`$${new Intl.NumberFormat("ru-RU").format(r)}`}const u=r=>r==null?"—":new Intl.NumberFormat("ru-RU").format(r);function A(r){const l=new Date(String(r??""));return Number.isNaN(l.getTime())?"":new Intl.DateTimeFormat("ru-RU",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}).format(l)}function se(r){const l=new Date(String(r??""));return Number.isNaN(l.getTime())?"":new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"short",year:"numeric"}).format(l)}function j(r,l){if(r==null||l==null)return"";const h=Number(r)-Number(l);if(!h)return"";const i=h>0?"+":"−";return`<em class="${h>0?"up":"down"}">${i}${new Intl.NumberFormat("ru-RU").format(Math.abs(h))}</em>`}function Te(r,l="#e4b04a"){const h=r.map(m=>m.wardog_level??0);if(h.length<2)return'<p class="note">Один снимок. Линия появится после следующего обновления.</p>';const i=Math.max(...h,1),$=Math.min(...h),b=Math.max(i-$,1),S=640,g=180,z=S/(h.length-1),ae=m=>18+(1-(m-$)/b)*(g-44),y=h.map((m,T)=>[T*z,ae(m)]);let R=`M${y[0][0]},${y[0][1]}`;for(let m=0;m<y.length-1;m++){const T=y[m-1]??y[m],F=y[m],M=y[m+1],I=y[m+2]??M,H=F[0]+(M[0]-T[0])/6,O=M[0]-(I[0]-F[0])/6,s=Math.min(Math.max(F[1]+(M[1]-T[1])/6,0),g),V=Math.min(Math.max(M[1]-(I[1]-F[1])/6,0),g);R+=` C${H.toFixed(1)},${s.toFixed(1)} ${O.toFixed(1)},${V.toFixed(1)} ${M[0].toFixed(1)},${M[1].toFixed(1)}`}const D=`${R} L${S},${g} L0,${g} Z`,Z=h.at(-1)??0,C=`lvl${Math.random().toString(36).slice(2,7)}`,W=[.25,.5,.75].map(m=>`<line class="grid-line" x1="0" x2="${S}" y1="${(g*m).toFixed(0)}" y2="${(g*m).toFixed(0)}"></line>`).join("");return`<svg class="dossier-chart" viewBox="0 0 ${S} ${g}" preserveAspectRatio="none" role="img" aria-label="Уровень по снимкам">
      <defs>
        <linearGradient id="${C}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb703" stop-opacity="0.55"/><stop offset="1" stop-color="#ffb703" stop-opacity="0"/></linearGradient>
        <filter id="${C}g" x="-5%" y="-30%" width="110%" height="160%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      ${W}
      <path d="${D}" fill="url(#${C})"></path>
      <path d="${R}" fill="none" stroke="#ffb703" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" filter="url(#${C}g)"></path>
    </svg>
    <p class="dossier-axis"><span>${c(se(r[0]?.created_at))}</span><span>${c(se(r.at(-1)?.created_at))} · ${u(Z)} ур.</span></p>`}async function Oe(){k.innerHTML="<p>Steam забирает карьеру из игры. WARDOGS должен быть закрыт. Не закрывай вкладку.</p>";for(let r=0;r<45;r++){const l=await fetch(`/api/auth/status?job=${encodeURIComponent(Re)}`).then($=>$.json()).catch(()=>null);if(!l||l.status==="pending"){await new Promise($=>setTimeout($,2e3));continue}const h=l.next||(v?`/p/?id=${v}`:"/ratings"),i=new URL(h,location.origin);l.status==="ok"?(l.flag?i.searchParams.set("sync",l.flag):i.searchParams.delete("sync"),l.coins>0?i.searchParams.set("reward",String(l.coins)):l.already&&i.searchParams.set("reward","done"),!i.searchParams.get("id")&&l.steamId&&i.searchParams.set("id",l.steamId)):i.searchParams.set("sync",l.sync||"expired"),i.searchParams.delete("job"),location.replace(i.pathname+i.search);return}location.replace(v?`/p/?id=${v}&sync=token_timeout`:"/ratings?sync=token_timeout")}if(w==="wait")await Oe();else if(/^\d{17}$/.test(v)){const[r,l,h]=await Promise.all([fetch(`/api/players/${v}`).then(async i=>i.ok?i.json():null),fetch("/api/me").then(i=>i.json()).catch(()=>({user:null})),je(()=>import("./gun-icons.CUjbTzdL.js"),__vite__mapDeps([0,1])).then(i=>i.default)]);if($e=h,!r)k.innerHTML="<h1>Профиль ещё не создан</h1><p>Игрок не входил через Steam на этом сайте.</p>";else{const i=r.user,$=Array.isArray(r.history)?r.history:[],b=$.at(-1),S=$.length>1?$.at(-2):void 0,g=l.user?.steam_id===v,z=!$.length,y=[["role_assault","Штурм","/art/t_ui_icon_role_infantry.webp"],["role_medic","Медик","/art/t_ui_icon_role_medic.webp"],["role_recon","Разведка","/art/t_ui_icon_role_recon.webp"],["role_support","Поддержка","/art/t_ui_icon_role_support.webp"],["role_driver","Водитель","/art/t_ui_icon_role_driver.webp"],["role_pilot","Пилот","/art/t_ui_icon_role_pilot.webp"]].map(([e,t,a])=>({key:e,name:t,icon:a,level:Number(b?.[e]??0)||0})),R=Math.max(...y.map(e=>e.level),1),D=y.reduce((e,t)=>t.level>e.level?t:e,y[0]),Z=!!i.hide_leaderboard||!i.cis_opt_in,C=Number(r.ladder?.place),W=C>0?`место #${C}`:Z?"скрыт из топа":"вне топ-200",m=r.squad,F=(e=>/^\/api\/media\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(String(e??""))?String(e):"")(m?.logo),I=["orange","gold","blue","red","green"].find(e=>e===i.accent)??"",H={orange:"#ff4d1c",gold:"#e4b04a",blue:"#6ea2ff",red:"#ff5a4a",green:"#3dba7a"},O=String(i.motto??"").trim(),s=r.combat,V=e=>e==="win"?"Победа":e==="loss"?"Поражение":e==="leave"?"Досрочный выход":"—",ve=e=>e==="win"?"win":e==="loss"?"loss":"",_=(s?.history??[]).filter(e=>e.result==="win"||e.result==="loss"||e.result==="leave"),E=Number(s?.historyTotal??_.length),ne=r.punishments??[],ye=e=>e.untilAt?`до ${A(e.untilAt)}`:e.active?"до снятия":e.liftedAt?`снято ${A(e.liftedAt)}`:"—",B={lone:"/brand/operators/lone.webp",valk:"/brand/operators/valk.webp",mant:"/brand/operators/mant.webp"}[String(s?.side||"")]??"",oe=e=>{const t=e.toLowerCase();return t.includes("valk")?"valk":t.includes("mant")?"mant":t.includes("lone")?"lone":""},we=e=>{const t=e.toLowerCase();return t.includes("valk")?"/brand/factions/vk.webp":t.includes("mant")?"/brand/factions/mc.webp":t.includes("lone")||t.includes("star")?"/brand/factions/ls.webp":""},ke=e=>{const t=e.trim(),a=t.toLowerCase();return!t||a==="white"||a==="unknown"?"":t},ie=e=>{const t=e.toLowerCase();return t.includes("ozet")||t.includes("madrid")||t.includes("europe")?{file:"ozeti",title:"Ozeti"}:t.includes("sabat")||t.includes("moscow")||t.includes("russia")?{file:"sabatulo",title:"Sabatulo"}:t.includes("bakur")||t.includes("kavkaz")?{file:"bakurani",title:"Bakurani"}:t.includes("zesta")||t.includes("america")||t.includes("detroit")?{file:"zestafona",title:"Zestafona"}:null},J=e=>{const t=e.trim().toLowerCase();return!t||t==="default"||t==="неизвестно"?"":$e[t]||""},re=(e,t,a="")=>`<span class="piece${a?` ${a}`:""}">${e?`<img src="${e}" alt="" width="28" height="20" loading="lazy" decoding="async" />`:""}<span>${c(t)}</span></span>`,ce=e=>e?.name?`${c(e.name)} · ${u(e.count)}×`:"—",K=s?.weapons??[],_e=Math.max(...K.map(e=>Number(e.kills)||0),1),le=s?.since||s?.last?`Играет здесь с ${c(A(s?.since)||"—")} · последний раз ${c(A(s?.last)||"—")}`:"",L=(e,t=0,a="")=>{if(e==null||e===""||!Number.isFinite(Number(e)))return"<b>—</b>";const o=Number(e),d=o.toLocaleString("ru-RU",{minimumFractionDigits:t,maximumFractionDigits:t});return`<b data-count="${o}" data-dec="${t}" data-suffix="${c(a)}">${d}${c(a)}</b>`},de={crosshair:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 13v4M8 20h8"/>',ruler:'<path d="M3 15 15 3l6 6L9 21 3 15Z"/><path d="m7 11 2 2M10 8l2 2M13 5l2 2"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',swords:'<path d="m5 19 9-9M14 5h5v5M5 5l14 14"/>',shield:'<path d="M12 3 4 6v6c0 4.500 3.400 7.700 8 9 4.600-1.300 8-4.500 8-9V6l-8-3Z"/>'},q=e=>`<svg class="tile-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${de[e]??""}</svg>`,xe=[..._].sort((e,t)=>(Date.parse(String(e.endedAt))||0)-(Date.parse(String(t.endedAt))||0)),X=e=>{const t=xe.map(p=>p[e]==null?Number.NaN:Number(p[e])).filter(p=>Number.isFinite(p)).slice(-14);if(t.length<2)return"";const a=Math.max(...t),o=Math.min(...t),d=Math.max(a-o,1e-6),n=t.map((p,f)=>`${f?"L":"M"}${(f*(100/(t.length-1))).toFixed(1)},${(34-(p-o)/d*28).toFixed(1)}`).join(" ");return`<svg class="spark" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true"><path class="spark-fill" d="${n} L100,36 L0,36 Z"/><path class="spark-line" d="${n}" vector-effect="non-scaling-stroke"/></svg>`},Y=_.map(e=>ie(String(e.map||""))).find(Boolean)?.file??"ozeti",pe=Number(be),Se=pe>0?`За обновление статистики начислено ${pe} очков. Следующие — завтра.`:be==="done"?"Сегодняшние 10 очков за обновление статистики уже начислены.":"",De=w==="same"?"Цифры те же, что уже были. Свежее игра отдаст, если закрыть WARDOGS и снять ещё раз.":w==="game_running"?"Игра была запущена — карьеру так не снять. Полностью закрой WARDOGS (не сверни), потом «Снять из игры» или «Обновить статистику».":w==="stale"?"Игра не отдала свежий снимок. Записали последние известные цифры. Закрой клиент и сними ещё раз.":w==="access_denied"?"Steam отменён. Нажми «Снять из игры» и подтверди вход.":w==="expired"?"Код входа истёк. Нажми «Снять из игры» ещё раз.":w==="token_timeout"||w==="token_err"||w&&w.startsWith("token_")?"Tracker не успел отдать карьеру. Закрой WARDOGS и нажми «Снять из игры» ещё раз.":w&&w!=="ok"&&w!=="wait"?"Не вышло снять карьеру. Закрой игру и нажми ещё раз.":z&&!s?"Цифр ещё нет. Сделай по шагам: 1) полностью закрой WARDOGS; 2) нажми «Обновить статистику» или «Снять из игры»; 3) подтверди Steam. Пока игра открыта — снимок не пишется.":"",ue=[Se,De].filter(Boolean).join(" "),Me=_.some(e=>A(e.endedAt)),me=e=>e.map(t=>{const o=ie(String(t.map||""))?.title||String(t.map||""),d=o?c(o):"—",n=ke(String(t.faction||"")),p=n?re(we(n),n):"—",f=String(t.weapon||"").trim(),x=f&&f.toLowerCase()!=="default"?re(J(f)?`/art/${J(f)}`:"",f,"gun"):"—";return`<tr>
          ${Me?`<td>${c(A(t.endedAt)||"—")}</td>`:""}
          <td>${d}</td>
          <td class="${oe(n)}">${p}</td>
          <td class="${ve(t.result)}">${V(t.result)}</td>
          <td>${t.place?`#${u(t.place)}${t.field?` из ${u(t.field)}`:""}`:"—"}</td>
          <td>${u(t.kills)}</td>
          <td>${t.assists==null?"—":u(t.assists)}</td>
          <td>${u(t.deaths)}</td>
          <td>${t.kda==null?"—":Number(t.kda).toLocaleString("ru-RU",{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
          <td>${u(t.headshots)}</td>
          <td>${u(t.teamkills)}</td>
          <td>${x}</td>
        </tr>`}).join(""),Q=e=>e==="dm_closed"?"Бот не смог написать в личку. На сервере FOB: ПКМ по серверу → настройки приватности → разреши личные сообщения. Или нажми «Войти через Discord».":e==="not_in_guild"?"Этого Discord нет на сервере FOB. Зайди на discord.gg/fob, затем нажми «Привязать» ещё раз — или войди через Discord.":e==="bot_cant_see"?"Бот не видит участников сервера. Напиши в тикет или привяжи через «Войти через Discord».":e==="denied"?"В личке нажали «Это не я». Вставь свой ID ещё раз.":e==="taken"?"Этот Discord уже привязан к другому Steam.":"Не получилось. Проще: кнопка «Войти через Discord». Либо зайди на discord.gg/fob, открой ЛС от участников сервера и нажми «Привязать» ещё раз.",Le=e=>{const t=e.discordRequest,a=!!(e.discordLinked||e.user?.discord_id),o=String(e.user?.discord_name||"привязан"),d=new URLSearchParams(location.search).get("discord");let n="Нужен для кланового VIP и очков за чат. Надёжнее — «Войти через Discord». Либо ID: настройки Discord → расширенные → режим разработчика → ПКМ по себе → «Копировать ID», потом подтверди в личке бота.";d==="taken"?n="Этот Discord уже привязан к другому Steam.":d==="ok"?n="Discord привязан.":a&&!t?n="Клановый VIP и очки за чат идут на этот аккаунт.":t?.status==="dm"?n="Бот написал в личку. Нажми там «Подтвердить».":t?.status==="pending"?n="Ищем этот Discord на сервере FOB…":t?.status==="failed"&&(n=Q(t.detail));const p=e.discordLink?`<a class="btn small" href="/auth/discord">${a?"Сменить через Discord":"Войти через Discord"}</a>`:"";return a&&!t?`<form class="dossier-tune" id="discord-form">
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
        </form>`},Ne=()=>{const e='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 .2 20 8.4 8.4 0 0 1-1.3-5.2l-2.6 1.1a2.3 2.3 0 1 1-1.5-1.6l2.4-1a3.7 3.7 0 1 1 5.6-2.6l2.6-1.1A10 10 0 0 0 12 2Zm3.4 6.2a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4ZM7.2 16.2a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Z"/></svg>',t='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.3 5.2A16.6 16.6 0 0 0 15.1 4l-.4.8a14.6 14.6 0 0 1 3.6 1.5 12.6 12.6 0 0 0-12.6 0A13.5 13.5 0 0 1 9.3 4.8L8.9 4a16.6 16.6 0 0 0-4.2 1.2C2.2 8.2 1.5 11.2 1.7 14c1.8 1.3 3.5 2.1 5.2 2.6l.7-1.1a9 9 0 0 1-1.5-.7l.4-.3c3 1.4 6.2 1.4 9.2 0l.3.3c-.5.3-1 .5-1.5.7l.7 1.1c1.7-.5 3.4-1.3 5.2-2.6.4-3.3-.4-6.2-2.1-8.8ZM9.2 13.2c-.8 0-1.5-.8-1.5-1.7s.7-1.6 1.5-1.6 1.5.7 1.5 1.6-.7 1.7-1.5 1.7Zm5.6 0c-.8 0-1.5-.8-1.5-1.7s.7-1.6 1.5-1.6 1.5.7 1.5 1.6-.7 1.7-1.5 1.7Z"/></svg>',a='<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 9.2 17 19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',o='<svg class="tick miss" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',d=!!(i.discord_name||g&&(l.discordLinked||l.user?.discord_id)),n=i.discord_name?c(String(i.discord_name)):"Discord",p=d?`<span class="link-chip on">${t}<span>${n}</span>${a}</span>${g?'<button class="linkish" id="discord-unlink" type="button">Отвязать</button>':""}`:g?`<a class="link-chip off" href="#discord-form">${t}<span>Привязать</span>${o}</a>`:`<span class="link-chip off">${t}<span>Discord</span>${o}</span>`;return`<div class="dossier-links">
          <div class="link-row">
            <a class="link-chip on" href="https://steamcommunity.com/profiles/${c(v)}" target="_blank" rel="noopener">${e}<span>Steam</span>${a}</a>
            ${p}
          </div>
          ${g&&!d?Le(l):""}
        </div>`};k.removeAttribute("aria-busy");const G=r.vip==="clanvip"||r.vip==="vip"?r.vip:"",Ae=G==="clanvip"?" frame-clanvip":G==="vip"?" frame-vip":"",Ce=G==="clanvip"?'<span class="dossier-vip-mark clanvip">VIP КЛАНА</span>':G==="vip"?'<span class="dossier-vip-mark vip">VIP</span>':"";let ee="";try{ee=`
        <article class="dossier"${I?` data-accent="${I}"`:""}>
          <header class="dossier-hero${B?" has-op":""}">
            <img class="dossier-bg dossier-map" alt="" src="/brand/maps/${Y}-960.webp" srcset="/brand/maps/${Y}-960.webp 960w, /brand/maps/${Y}-1440.webp 1440w" sizes="100vw" width="960" height="960" decoding="async" fetchpriority="high" />
            ${i.avatar?`<img class="dossier-bg dossier-tint" alt="" src="${c(i.avatar)}" />`:""}
            <div class="dossier-id">
              <div class="dossier-face">
                <img class="dossier-avatar${Ae}" alt="" src="${c(i.avatar??"")}" />
                ${Ce}
                ${F?`<img class="dossier-clan" alt="" src="${c(F)}" />`:""}
              </div>
              <div>
                <p class="eyebrow">Досье · сезон 03</p>
                <h1>${c(i.persona??i.steam_id)}</h1>
                ${O?`<p class="dossier-line">${c(O)}</p>`:""}
                <div class="dossier-tags">
                  <span class="pill">${c(W)}</span>
                  ${D.level?`<span class="pill now">${c(D.name)} ${D.level}</span>`:""}
                  ${m?`<a class="pill" href="/squad/?id=${m.id}">[${c(m.tag)}] ${c(m.name)}</a>`:'<span class="pill old">без сквада</span>'}
                  ${i.country?`<span class="pill">${c(i.country)}</span>`:""}
                </div>
                ${Ne()}
              </div>
              <div class="dossier-level">
                <img src="/art/t_ui_icon_careerlevel_600.webp" alt="" />
                <b>${b?.wardog_level??"—"}</b>
                <span>уровень ${j(b?.wardog_level,S?.wardog_level)}</span>
              </div>
            </div>
            ${B?`<div class="dossier-op-wrap"><img class="dossier-op" alt="" src="${B.replace(".webp","-480.webp")}" srcset="${B.replace(".webp","-480.webp")} 480w, ${B} 640w" sizes="340px" width="340" height="470" decoding="async" /></div>`:""}
          </header>
          <dl class="dossier-fold">
            <div><dt>ELO</dt><dd>${s?.elo!=null?u(s.elo):"—"}</dd></div>
            <div><dt>Уровень</dt><dd>${s?.eloLevel!=null?u(s.eloLevel):"—"}</dd></div>
            <div><dt>Игры</dt><dd>${s?.eloGames!=null?u(s.eloGames):"—"}</dd></div>
            <div><dt>K/D</dt><dd>${s?.kd!=null&&s.kd!==""&&Number.isFinite(Number(s.kd))?Number(s.kd).toLocaleString("ru-RU",{maximumFractionDigits:2}):"—"}</dd></div>
          </dl>
          ${ue?`<p class="note dossier-alert" id="sync-note">${c(ue)}</p>`:'<p class="note" id="sync-note"></p>'}
          <div class="dossier-tabs" role="tablist" aria-label="Разделы досье">
            <button type="button" data-dossier="overview" aria-selected="true">Обзор</button>
            <button type="button" data-dossier="matches" aria-selected="false">Матчи</button>
            <button type="button" data-dossier="classes" aria-selected="false">Классы</button>
            ${g?'<button type="button" data-dossier="settings" aria-selected="false">Настройки</button>':""}
          </div>
          <div data-dossier-pane="overview">
          <section class="dossier-meters">
            <div><span>Опыт ${j(b?.xp,S?.xp)}</span><b>${u(b?.xp)}</b></div>
            <div><span>Деньги ${j(b?.cash,S?.cash)}</span><b>${ge(b?.cash)}</b></div>
            <div><span>Золото ${j(b?.gold,S?.gold)}</span><b><img src="/art/t_ui_goldbars_icon.webp" alt="" />${b?.gold??"—"}</b></div>
            <div><span>Открытия</span><b>${b?.unlocks??"—"}</b></div>
            <div><span>Стоимость</span><b>${ge(b?.account_value)}</b></div>
            <div><span>Снимков</span><b>${$.length}</b></div>
          </section>
          ${s?`<section class="fight-card">
            <header>
              <p class="eyebrow">Статистика игрока</p>
              <p>Этот сервер, за всё время</p>
            </header>
            <div class="bento">
              <div class="tile tile-kd">
                <span>К/Д</span>
                ${L(s.kd,2)}
                <small>${u(s.kills)} убийств · ${u(s.deaths)} смертей</small>
                <em>Место #${u(s.place)} из ${u(s.of)}</em>
                ${X("kd")}
              </div>
              <div class="tile tile-win">
                <div class="tile-ring" style="--p:${Math.max(0,Math.min(100,Number(s.winrate)||0))}" aria-hidden="true">
                  <b>${s.winrate==null?"—":`${Number(s.winrate).toFixed(0)}%`}</b>
                </div>
                <span>Винрейт · последние 10</span>
                <small>${Number(s.winGames)>0?`по ${u(s.winGames)} последним матчам`:"ещё нет матчей"}</small>
                ${(s.form??[]).length?`<div class="form" role="img" aria-label="Последние игры">${(s.form??[]).slice().reverse().map(e=>`<i class="${e==="win"?"win":"loss"}" title="${e==="win"?"Победа":"Поражение"}"></i>`).join("")}</div>`:""}
              </div>
              <div class="tile tile-win">
                <div class="tile-ring" style="--p:${Math.max(0,Math.min(100,Number(s.careerWinrate)||0))}" aria-hidden="true">
                  <b>${s.careerWinrate==null?"—":`${Number(s.careerWinrate).toFixed(0)}%`}</b>
                </div>
                <span>Винрейт · все матчи</span>
                <small>${Number(s.careerGames)>0?`${u(s.careerWins)} побед из ${u(s.careerGames)}`:"ещё нет матчей"}</small>
              </div>
              <div class="tile">
                <span>ELO · FOB</span>
                ${L(s.elo)}
                <small>${s.eloLevel!=null?`уровень ${u(s.eloLevel)}`:"после побед на сервере"}${Number(s.eloGames)>0?` · ${u(s.eloGames)} игр`:""}</small>
              </div>
              <div class="tile"><span>Хедшоты</span>${L(s.headshotPct,1,"%")}<small>${s.headshots==null?"":`${u(s.headshots)} шт.`}</small>${X("headshots")||q("crosshair")}</div>
              <div class="tile"><span>Лучший матч</span>${L(s.bestMatch)}<small>убийств</small>${X("kills")||q("trophy")}</div>
              <div class="tile"><span>Самое дальнее</span>${L(s.longest,0," м")}${q("ruler")}</div>
              <div class="tile"><span>Ср. дистанция</span>${L(s.average,0," м")}${q("target")}</div>
              <div class="tile"><span>Матчи</span>${E?L(E):"<b>—</b>"}<small>${E?`по ${s.perMatch??"—"} убийств`:""}</small>${q("swords")}</div>
              <div class="tile"><span>Основная сторона</span><b class="${oe(String(s.faction||""))}">${c(String(s.faction||"").trim())||"—"}</b>${q("shield")}</div>
              <div class="tile"><span>Убийства своих</span>${L(s.teamkills)}${q("shield")}</div>
              <div class="tile tile-wide">
                <p><span>Заклятый враг</span><b>${ce(s.enemy)}</b></p>
                <p><span>Любимая цель</span><b>${ce(s.target)}</b></p>
              </div>
            </div>
            ${K.length?`<div class="fight-card-guns">
              <p class="eyebrow">Оружие</p>
              ${K.map((e,t)=>{const a=String(e.name||"неизвестно"),o=J(a),d=Number(e.kills)||0,p=d>=10&&(Number(e.headshots)||0)/d>=.2?`<svg class="gun-tag" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" role="img" aria-label="Много хедшотов"><title>Много хедшотов</title>${de.crosshair}</svg>`:"";return`<p class="gun-bar">${o?`<img src="/art/${o}" alt="" width="76" height="30" loading="lazy" decoding="async" />`:'<span class="ico-gap">—</span>'}<span class="gun-body"><b>${c(a)}${p}</b><i><u style="--w:${Math.max(3,Math.round(d/_e*100))}%;--d:${t*90}ms"></u></i></span><span class="gun-num"><strong>${u(e.kills)}</strong> · ${u(e.headshots)} HS</span></p>`}).join("")}
            </div>`:'<p class="note">Оружие, хедшоты и дистанция появятся со следующими убийствами, которые пришлёт сервер.</p>'}
            ${le?`<p class="note">${le}</p>`:""}
          </section>`:'<p class="note">Боевой карточки пока нет. Она появится после матчей на сервере.</p>'}
          ${ne.length?`<section class="punishments">
            <header>
              <p class="eyebrow">Наказания</p>
              <p>Этот сервер</p>
            </header>
            <table>
              <thead><tr><th>Что</th><th>За что</th><th>Когда</th><th>Срок</th></tr></thead>
              <tbody>
                ${ne.map(e=>`<tr>
                  <td>${e.kind==="ban"?"Бан":"Наказание"}</td>
                  <td>${c(e.reason||"не указана")}</td>
                  <td>${c(A(e.startedAt)||"—")}</td>
                  <td>${c(ye(e))}</td>
                </tr>`).join("")}
              </tbody>
            </table>
          </section>`:""}
          </div>
          <div data-dossier-pane="matches" hidden>
          ${_.length?`<section class="match-log">
            <header>
              <p class="eyebrow">Матчи</p>
              <p>С открытия сервера · все матчи</p>
            </header>
            <div class="match-scroll">
              <table>
                <thead>
                  <tr>${_.some(e=>A(e.endedAt))?"<th>Завершено</th>":""}<th>Карта</th><th>Сторона</th><th>Результат</th><th>Место</th><th>У</th><th title="Помощь">П</th><th>С</th><th title="(убийства + помощь) / смерти">КДА</th><th>ХШ</th><th>ТК</th><th>Оружие</th></tr>
                </thead>
                <tbody id="match-rows">
                  ${me(_)}
                </tbody>
              </table>
            </div>
            ${E>_.length?`<button class="btn-outline small" id="more-matches" type="button" data-offset="${_.length}">Ещё матчи</button>`:""}
          </section>`:'<p class="note">Матчей пока нет.</p>'}
          </div>
          <div data-dossier-pane="classes" hidden>
          <section class="dossier-split">
            <div class="panel">
              <p class="eyebrow">Классы</p>
              <h2>${D.level?c(D.name):"Классов пока нет"}</h2>
              <div class="class-lanes">
                ${y.map(e=>`
                  <div class="lane${e.name===D.name&&e.level?" lead":""}">
                    <img src="${e.icon}" alt="" width="22" height="22" loading="lazy" decoding="async" />
                    <span>${e.name}</span>
                    <i><b style="--w:${Math.round(e.level/R*100)}%"></b></i>
                    <strong>${e.level||"—"}</strong>
                  </div>`).join("")}
              </div>
            </div>
            <div class="panel">
              <p class="eyebrow">Как рос уровень</p>
              <h2>${$.length>1?j(b?.wardog_level,$[0]?.wardog_level)?`${j(b?.wardog_level,$[0]?.wardog_level)} с первого снимка`:"Уровень держится":"Ждём второй снимок"}</h2>
              ${Te($,H[I]??"#e4b04a")}
              <p class="note">Последний снимок: ${c(se(b?.created_at)||"ещё не было")}. <a href="https://steamcommunity.com/profiles/${v}">Steam</a> · <button class="linkish" id="copy-profile" type="button">Скопировать ссылку</button></p>
            </div>
          </section>
          </div>
          ${g?`<div data-dossier-pane="settings" hidden><form class="dossier-tune" id="tune">
            <label>Строка под ником
              <input id="motto" maxlength="80" value="${c(O)}" placeholder="Коротко о себе, до 80 знаков" />
            </label>
            <div class="swatches" role="radiogroup" aria-label="Цвет досье">
              ${[["","Как есть"],["orange","Огонь"],["gold","Золото"],["blue","Синий"],["red","Красный"],["green","Зелёный"]].map(([e,t])=>`
                <label class="swatch">
                  <input type="radio" name="accent" value="${e}" ${I===e?"checked":""} />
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
            <p class="note">Закрой WARDOGS, нажми «Снять из игры», подтверди Steam — мы только запишем цифры. Вход на сайт в шапке отдельно. Резерв кланового VIP на сервере выдаётся и без Discord. Роль Спонсор и очки за чат идут на Discord, привязанный здесь.</p>
          </div></div>`:""}
        </article>
      `}catch{ee='<h1>Не удалось открыть досье</h1><p class="note">Обнови страницу. Если полоски останутся — напиши в Discord.</p>'}k.innerHTML=ee,k.querySelectorAll("[data-dossier]").forEach(e=>{e.addEventListener("click",()=>{const t=e.dataset.dossier;k.querySelectorAll("[data-dossier]").forEach(a=>{a.setAttribute("aria-selected",String(a===e))}),k.querySelectorAll("[data-dossier-pane]").forEach(a=>{a.hidden=a.dataset.dossierPane!==t})})}),document.querySelector("#more-matches")?.addEventListener("click",async e=>{const t=e.currentTarget;t.disabled=!0;const a=Number(t.dataset.offset)||_.length;try{const o=await fetch(`/api/players/${v}/matches?offset=${a}&limit=25`),d=o.ok?await o.json():null,n=(Array.isArray(d?.matches)?d.matches:[]).filter(x=>x.result==="win"||x.result==="loss"||x.result==="leave"),p=document.querySelector("#match-rows");p&&n.length&&p.insertAdjacentHTML("beforeend",me(n));const f=a+(Array.isArray(d?.matches)?d.matches.length:0);d?.hasMore?(t.dataset.offset=String(f),t.disabled=!1):t.remove()}catch{t.disabled=!1}});const he=window.matchMedia("(prefers-reduced-motion: reduce)").matches,N=k.querySelector(".dossier-hero");N&&!he&&(N.addEventListener("pointermove",e=>{const t=N.getBoundingClientRect();N.style.setProperty("--px",((e.clientX-t.left)/t.width-.5).toFixed(3)),N.style.setProperty("--py",((e.clientY-t.top)/t.height-.5).toFixed(3))}),N.addEventListener("pointerleave",()=>{N.style.setProperty("--px","0"),N.style.setProperty("--py","0")}));const Fe=e=>{const t=Number(e.dataset.count),a=Number(e.dataset.dec)||0,o=e.dataset.suffix??"",d=performance.now(),n=p=>{const f=Math.min(1,(p-d)/1200),x=1-Math.pow(1-f,3);e.textContent=`${(t*x).toLocaleString("ru-RU",{minimumFractionDigits:a,maximumFractionDigits:a})}${o}`,f<1&&requestAnimationFrame(n)};requestAnimationFrame(n)},Ie=k.querySelectorAll("[data-count]");if(!he&&"IntersectionObserver"in window){const e=new IntersectionObserver(t=>{for(const a of t)a.isIntersecting&&(e.unobserve(a.target),Fe(a.target))},{threshold:.4});Ie.forEach(t=>e.observe(t))}const qe=async()=>{const e=document.querySelector("#show-top").checked;await fetch("/api/me",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({showInTop:e})})};document.querySelector("#show-top")?.addEventListener("change",qe);const fe=()=>document.querySelector("#discord-note"),te={pending:"Ищем этот Discord на сервере FOB…",dm:"Бот написал в личку. Нажми там «Подтвердить».",linked:"Discord привязан.",taken:"Этот Discord уже привязан к другому Steam.",dm_closed:"Бот не смог написать в личку. На сервере FOB разреши личные сообщения от участников — или «Войти через Discord».",not_in_guild:"Этого Discord нет на сервере FOB. Зайди на discord.gg/fob и нажми ещё раз — или «Войти через Discord».",bot_cant_see:"Бот не видит участников. Привяжи через «Войти через Discord» или тикет.",denied:"В личке нажали «Это не я». Вставь свой ID ещё раз.",bad_request:"Нужен числовой ID Discord, 17–20 цифр.",failed:"Не получилось. Проще кнопка «Войти через Discord»."};document.querySelector("#discord-form")?.addEventListener("submit",async e=>{e.preventDefault();const t=fe(),a=document.querySelector("#discord-id");if(!a||!t)return;const o=e.currentTarget.querySelector('button[type="submit"]');o&&(o.disabled=!0),t.textContent="Отправляю…";try{const d=await fetch("/api/me/discord",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({discordId:a.value.trim()})});if(d.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}const n=await d.json().catch(()=>({})),p=n.error||n.detail||n.status||"";if(t.textContent=te[p]||Q(n.detail||n.error),n.status==="linked")location.reload();else if(n.status==="pending"||n.status==="dm"){const f=window.setInterval(async()=>{const x=await fetch("/api/me").then(Pe=>Pe.json()).catch(()=>null),P=x?.discordRequest;if(x?.discordLinked){window.clearInterval(f),location.reload();return}(P?.status==="failed"||P?.status==="dm")&&(t.textContent=te[P.detail]||te[P.status]||Q(P.detail),P.status==="failed"&&window.clearInterval(f))},3e3);window.setTimeout(()=>window.clearInterval(f),18e4)}}catch{t.textContent="Сайт не ответил. Нажми ещё раз."}o&&(o.disabled=!1)}),document.querySelector("#discord-unlink")?.addEventListener("click",async()=>{const e=fe();if(!window.confirm("Отвязать Discord от этого Steam?"))return;const t=await fetch("/api/me/discord",{method:"DELETE"});if(t.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}t.ok?location.reload():e&&(e.textContent="Не отвязалось. Обнови страницу.")}),document.querySelector("#tune")?.addEventListener("submit",async e=>{e.preventDefault();const t=document.querySelector("#tune-note"),a=document.querySelector("#motto"),o=document.querySelector('input[name="accent"]:checked'),d=await fetch("/api/me",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({motto:a?.value??"",accent:o?.value??""})});if(d.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}if(!d.ok){t.textContent="Не сохранилось. Выбери цвет из списка и укороти строку.";return}location.reload()}),document.querySelector("#resync")?.addEventListener("click",async()=>{const e=document.querySelector("#sync-note"),t=document.querySelector("#resync");t.disabled=!0,e.classList.add("dossier-alert"),e.textContent="Обновляю статистику…";try{const a=await fetch(`https://wardogstracker.gg/api/v1/players/${v}`,{signal:AbortSignal.timeout(8e3)}),o=a.ok?await a.json().catch(()=>null):null,d=await fetch("/api/me/sync",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(o&&o.player?{player:o.player}:{}),signal:AbortSignal.timeout(8e3)});if(d.status===401){location.href=`/auth/steam?next=${encodeURIComponent(`/p/?id=${v}`)}`;return}const n=await d.json().catch(()=>({}));if(n.saved){const p=new URL("/p/",location.origin);p.searchParams.set("id",v),n.unchanged&&p.searchParams.set("sync","same"),n.coins?p.searchParams.set("reward",String(n.coins)):n.already&&p.searchParams.set("reward","done"),location.href=p.pathname+p.search;return}e.textContent=n.reason==="tracker_down"?"База карьеры не ответила. Нажми ещё раз.":"В открытой базе этого игрока ещё нет."}catch{e.textContent="Слишком долго. Нажми ещё раз — запрос оборвался."}t.disabled=!1}),document.querySelector("#copy-profile")?.addEventListener("click",async()=>{const e=document.querySelector("#copy-profile");if(!e)return;const t=location.href;let a=!1;try{await navigator.clipboard.writeText(t),a=!0}catch{const o=document.createElement("textarea");o.value=t,o.setAttribute("readonly",""),o.style.position="fixed",o.style.left="-9999px",document.body.append(o),o.select();try{a=document.execCommand("copy")}catch{a=!1}o.remove()}e.textContent=a?"Ссылка скопирована":"Не скопировалось"})}}else try{const l=(await fetch("/api/me").then(h=>h.json()))?.user?.steam_id;/^\d{17}$/.test(l||"")?location.replace(`/p/?id=${l}`):k.innerHTML='<h1>Такой страницы нет</h1><p><a class="btn" href="/auth/steam?next=/ratings">Войти через Steam</a></p>'}catch{k.innerHTML="<h1>Такой страницы нет</h1>"}
