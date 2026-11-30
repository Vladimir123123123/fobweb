const P=document.querySelector("#squad-page"),r=new URLSearchParams(location.search).get("id")??"",s=u=>u.replace(/[&<>"']/g,b=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[b]??b),D=u=>{const b=/(?:https?:\/\/|www\.)[^\s]+|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:ru|su|com|net|org|gg|io|me|tv|app|dev)(?:\/[^\s]*)?/gi;let i="",n=0;for(const S of u.matchAll(b)){const h=S.index??0;i+=s(u.slice(n,h));const m=S[0],v=m.replace(/[.,!?;:)]+$/g,""),j=m.slice(v.length),x=/^https?:\/\//i.test(v)?v:`https://${v}`;let w=!1;try{const $=new URL(x);w=$.protocol==="http:"||$.protocol==="https:"}catch{w=!1}i+=w?`<a href="${s(x)}" target="_blank" rel="noopener noreferrer">${s(v)}</a>${s(j)}`:s(m),n=h+m.length}return i+s(u.slice(n))};if(!/^\d+$/.test(r))P.innerHTML="<h1>Такой страницы нет</h1>";else{const[u,b]=await Promise.all([fetch(`/api/squads/${r}`),fetch("/api/me").then(i=>i.json()).catch(()=>({user:null}))]);if(!u.ok)P.innerHTML="<h1>Сквада нет</h1><p>Его не опубликовали или он ещё на проверке.</p>";else{const i=await u.json(),n=i.squad,S=i.members,h=i.seat,m=!!h&&String(h?.squad_id)===r,v=m&&h?.status==="member",j=m&&h?.status==="pending",x=h?.status==="member"&&!m,w=i.office==="leader"||i.office==="deputy"?i.office:"",$=!!w,E=b.user?.steam_id?String(b.user.steam_id):"",I=S.filter(t=>t.status==="member"),L=$?S.filter(t=>t.status==="pending"):[],O=(t,a)=>`
        <a href="/p?id=${t.steam_id}">
          ${t.avatar?`<img src="${s(t.avatar)}" alt="" />`:`<span class="mate-fallback">${s((t.persona??"?").slice(0,1))}</span>`}
          <span>
            <strong>${s(t.persona??t.steam_id)}</strong>
            <small>${a}</small>
            <em class="mate-id">ID ${s(t.steam_id.slice(-6))}</em>
          </span>
        </a>`,k=i.activity,M=new Map(I.map(t=>[t.steam_id,t.persona??t.steam_id])),N=$&&k?`
        <section class="activity">
          <div class="hall-head">
            <h2>Активность</h2>
            <p class="note">Место в скваде за день, по времени на сервере</p>
          </div>
          ${(()=>{const t=k.days.map((e,o)=>{let c=0,l=0,f=0;for(const p of k.rows){const y=p.cells[o];y&&(c+=y.minutes,l+=y.kills,f+=1)}return{day:e,minutes:c,kills:l,people:f}}),a=Math.max(...t.map(e=>e.minutes),1);return`<div class="act-chart" role="img" aria-label="Минуты сквада на сервере по дням">${t.map(e=>`
              <div class="act-bar" tabindex="0">
                <div class="act-tip"><b>${s(e.day)}</b><span>${e.minutes} мин на сервере</span><span>${e.people} игроков · ${e.kills} убийств</span></div>
                <div class="act-fill" style="height:${e.minutes?Math.max(4,Math.round(e.minutes/a*100)):2}%"></div>
                <span class="act-day">${s(e.day.slice(-5))}</span>
              </div>`).join("")}</div>`})()}
          <div class="activity-scroll">
            <table>
              <thead><tr><th>Участник</th>${k.days.map(t=>`<th>${s(t)}</th>`).join("")}</tr></thead>
              <tbody>
                ${k.rows.map(t=>`<tr>
                  <td><a href="/p?id=${t.steamId}">${s(M.get(t.steamId)??t.steamId)}</a></td>
                  ${t.cells.map(a=>`<td>${a?`<b>${a.place}</b><small>${a.minutes} мин${a.kills?` · ${a.kills}`:""}</small>`:"—"}</td>`).join("")}
                </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>`:"",q=i.clan,d=q?.slots??[],T=new Map(d.filter(t=>t.holder).map(t=>[t.holder,t.until])),g=t=>new Intl.DateTimeFormat("ru-RU",{timeZone:"Europe/Moscow",day:"numeric",month:"long",year:"numeric"}).format(new Date(t)),U=t=>{const a=t%10,e=t%100;return a===1&&e!==11?"слот":a>=2&&a<=4&&(e<12||e>14)?"слота":"слотов"},H=I.map(t=>{const a=T.get(t.steam_id),e=`${t.role==="leader"?"лидер":t.role==="deputy"?"заместитель":"в составе"}${a?` · VIP до ${g(a)}`:""}`,o=$&&t.role!=="leader"&&t.steam_id!==E?`<button class="btn ghost small" type="button" data-role="${t.steam_id}" data-deputy="${t.role==="deputy"?"0":"1"}">${t.role==="deputy"?"Снять заместителя":"Сделать заместителем"}</button><button class="btn ghost small" type="button" data-remove="${t.steam_id}">Исключить</button>`:"";return`
        <article class="mate${t.role==="leader"?" lead":t.role==="deputy"?" deputy":""}" data-member="${t.steam_id}" data-label="${s(e)}">
          ${O(t,e)}
          ${t.steam_id===E?"":`<span class="mate-actions"><button class="mate-report" type="button" data-steam="${t.steam_id}" data-name="${s(t.persona??t.steam_id)}">Репорт</button>${o}</span>`}
        </article>`}).join(""),R=L.map(t=>`
        <article class="mate wait">
          ${O(t,"заявка")}
          <span class="mate-actions">
            <button class="btn small" type="button" data-decide="${t.steam_id}" data-accept="1">Принять</button>
            <button class="btn ghost small" type="button" data-decide="${t.steam_id}" data-accept="0">Отклонить</button>
          </span>
        </article>`).join(""),J=n.status==="approved"?"Одобрено":n.status==="rejected"?"Отклонён":"На модерации",z=n.status==="approved"?"approved":n.status==="rejected"?"rejected":"pending";P.innerHTML=`
        <p class="eyebrow"><a href="/squads">Сквады</a></p>
        <article class="hall${n.banner?" has-banner":""}">
          <header class="hall-hero">
            <div class="hall-banner${n.banner?"":" plain"}"${n.banner?` style="background-image:url('${s(n.banner)}')"`:""}></div>
            <div class="hall-id">
              <div class="hall-mark">${n.logo?`<img src="${s(n.logo)}" alt="" />`:s(n.tag)}</div>
              <div>
                <h1>[${s(n.tag)}] ${s(n.name)}</h1>
                <div class="dossier-tags">
                  <span class="squad-status ${z}">${J}</span>
                  <span class="pill">${n.members} в составе</span>
                  <a class="pill" href="/p?id=${n.owner_steam_id}">${s(n.owner_name??"владелец")}</a>
                  ${n.closed?'<span class="pill old">набор закрыт</span>':'<span class="pill now">набор открыт</span>'}
                </div>
              </div>
            </div>
          </header>
          <section class="hall-split">
            <div>
              <p class="eyebrow">Описание</p>
              <p class="hall-copy">${n.about?D(n.about):"Сквад ещё не заполнил описание."}</p>
            </div>
            <div>
              <p class="eyebrow">Критерии набора</p>
              <p class="hall-copy">${n.criteria?D(n.criteria):"Критерии не указаны."}</p>
            </div>
          </section>
          <div class="hall-actions">
            ${n.discord_url?`<a class="btn small" href="${s(n.discord_url)}">Discord сквада</a>`:""}
            ${v?'<span class="note">Вы в составе.</span>':j?'<span class="note">Заявка на рассмотрении.</span>':x?'<span class="note">Вы уже состоите в скваде.</span>':n.closed?'<span class="note">Набор закрыт.</span>':'<button class="btn small" id="join" type="button">Подать заявку</button>'}
          </div>
        </article>
        ${d.length&&!$?`<p class="note">VIP: ${d.length} ${U(d.length)}. ${s([...new Set(d.map(t=>g(t.until)))].length===1?`Оплачены до ${g(d[0].until)}`:"Сроки у слотов разные")}</p>`:""}
        ${$&&q?(()=>{const t=[...new Set(d.map(l=>g(l.until)))],a=d.length?t.length===1?`Оплачены до ${t[0]}`:"Сроки у слотов разные":"Оплаченных слотов нет",e=I.filter(l=>!T.has(l.steam_id)),o=d.map(l=>{if(l.holder){const p=l.lockedUntil?` · смена с ${s(g(l.lockedUntil))}`:"",y=l.lockedUntil?'<span class="note">смена через 24ч</span>':`<button class="btn ghost small" type="button" data-clear-slot="${l.id}">Снять</button>`;return`<li><b>до ${s(g(l.until))}</b> · ${s(l.holderName||l.holder)}${p} ${y}</li>`}const f=e.map(p=>`<option value="${p.steam_id}">${s(p.persona??p.steam_id)}</option>`).join("");return`<li><b>до ${s(g(l.until))}</b> · свободен <select data-slot-holder="${l.id}">${f}</select> <button class="btn small" type="button" data-assign="${l.id}">Выдать</button></li>`}).join(""),c=Number(q.price)||0;return`<section class="clan-desk">
            <div class="hall-head"><h2>Казна и VIP</h2><p class="note">Очки за квесты — в казну (слот за очки ниже). За рубли: <b>300 ₽</b> за слот, первая покупка от <b>10</b>, докупка от <b>1</b> — тикет «Клановый VIP» в Discord. Выдаёте сами; смена носителя — через 24 часа после выдачи.</p></div>
            <p class="clan-stats"><b>${Number(q.coins)||0}</b> очков в казне · <b>${d.length}</b> VIP ${U(d.length)} · ${s(a)}</p>
            ${c>0?`<button class="btn small" id="buy-slot" type="button">Купить слот · ${c} очков · ${Number(q.days)||0} дней</button>`:'<p class="note">Покупка слота за очки сейчас закрыта.</p>'}
            ${o?`<ul class="clan-slots">${o}</ul>`:""}
            ${w==="leader"?'<button class="btn ghost small" id="disband" type="button">Расформировать состав</button>':""}
          </section>`})():""}
        ${R?`<div class="hall-head"><h2>Заявки</h2><p class="note">${L.length}</p></div><div class="hall-roster">${R}</div>`:""}
        <div class="hall-head">
          <h2>Состав</h2>
          <p class="note">${(()=>{const t=I.length,a=t%10,e=t%100,o=a===1&&e!==11?"человек":a>=2&&a<=4&&(e<12||e>14)?"человека":"человек";return`${t} ${o}`})()} · <span id="on-server">смотрим сервер</span></p>
        </div>
        <div class="hall-roster">${H||"<p>В составе пока никого.</p>"}</div>
        ${N}
        <form id="report-form" class="report" hidden>
          <p>Жалоба на <strong id="report-who"></strong></p>
          <textarea id="report-note" maxlength="400" placeholder="Что человек сделал. Минимум 10 символов."></textarea>
          <button class="btn small" type="submit">Отправить</button>
        </form>
        <p class="note" id="squad-note"></p>
      `;const V=async()=>{const t=await fetch("/api/server").then(c=>c.ok?c.json():null).catch(()=>null),a=new Map;for(const c of t?.teams??[])for(const l of c.players??[])a.set(String(l.steamId),String(c.name||""));let e=0;document.querySelectorAll("[data-member]").forEach(c=>{const f=a.get(c.dataset.member??"")!==void 0;c.classList.toggle("live",f),f&&(e+=1);const p=c.querySelector("small"),y=c.dataset.label??"";p&&(p.textContent=f?`${y} · на сервере`:y)});const o=document.querySelector("#on-server");o&&(o.textContent=e?`${e} на сервере`:"на сервере никого")};V(),window.setInterval(()=>void V(),2e4),document.querySelector("#join")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note"),a=await fetch(`/api/squads/${r}/join`,{method:"POST"}),e=await a.json().catch(()=>({}));a.status===401&&(location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`),t.textContent=a.ok?"Заявка отправлена. Лидер сквада её примет или отклонит.":e.error==="closed"?"Набор закрыт.":e.error==="already"?"Вы уже состоите в скваде.":"Сейчас вступить не получилось.",a.ok&&location.reload()}),document.querySelectorAll("[data-decide]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note"),e=await fetch(`/api/squads/${r}/decide`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.decide,accept:t.dataset.accept==="1"})});if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?t.dataset.accept==="1"?"Игрок принят в состав.":"Заявка отклонена.":"Эта заявка уже решена.",e.ok&&location.reload()})}),document.querySelectorAll("[data-remove]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note");if(!window.confirm("Исключить этого игрока из сквада?"))return;const e=await fetch(`/api/squads/${r}/remove`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.remove})});if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?"Игрок исключён из состава.":"Этого игрока уже нет в составе.",e.ok&&location.reload()})});const _={poor:"В казне не хватает очков.",closed:"Покупка слота сейчас закрыта.",discord:"У этого игрока не привязан Discord. Роль Спонсор некуда выдать.",held:"У этого игрока уже есть слот.",taken:"Этот слот уже выдан.",gone:"Слот или игрок уже изменились.",cooldown:"Смена носителя VIP доступна через 24 часа после выдачи."};document.querySelector("#buy-slot")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note"),a=Number(q?.price)||0;if(!window.confirm(`Купить слот за ${a} очков казны?`))return;const e=await fetch(`/api/squads/${r}/slots`,{method:"POST"}),o=await e.json().catch(()=>({}));if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}t.textContent=e.ok?"Слот куплен. Его можно выдать участнику.":_[String(o.error)]||"Купить слот не получилось.",e.ok&&location.reload()}),document.querySelectorAll("[data-assign]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note"),e=document.querySelector(`[data-slot-holder="${t.dataset.assign}"]`),o=e?.selectedOptions[0]?.textContent?.trim()||"игрока";if(!e?.value){a.textContent="Выберите участника.";return}if(!window.confirm(`Выдать VIP-слот игроку ${o}?

Система сама выдаст роль Спонсор в Discord.
Сменить носителя можно будет через 24 часа.`))return;const c=await fetch(`/api/squads/${r}/slots/${t.dataset.assign}/assign`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:e.value})}),l=await c.json().catch(()=>({}));if(c.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=c.ok?"VIP выдан. Роль Спонсор появится в Discord в течение минуты.":_[String(l.error)]||"Выдать слот не получилось.",c.ok&&location.reload()})}),document.querySelectorAll("[data-clear-slot]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note");if(!window.confirm("Снять VIP с этого игрока? Слот снова станет свободным. Новый носитель — только через 24 часа после прошлой выдачи."))return;const e=await fetch(`/api/squads/${r}/slots/${t.dataset.clearSlot}/clear`,{method:"POST"}),o=await e.json().catch(()=>({}));if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?"VIP снят. Роль исчезнет в течение минуты, если другого срока нет.":_[String(o.error)]||"Снять слот не получилось.",e.ok&&location.reload()})}),document.querySelectorAll("[data-role]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note"),e=t.dataset.deputy==="1",o=await fetch(`/api/squads/${r}/role`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.role,deputy:e})});if(o.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=o.ok?e?"Заместитель назначен.":"Заместитель снят.":"Эту должность изменить не получилось.",o.ok&&location.reload()})}),document.querySelector("#disband")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note");if(!window.confirm("Расформировать состав? Сквад, казна и слоты удалятся. Выданный VIP снимется."))return;const a=await fetch(`/api/squads/${r}/disband`,{method:"POST"});if(a.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.ok?location.href="/squads":t.textContent="Расформировать состав может только лидер."});const C=document.querySelector("#report-form");let A="";document.querySelectorAll(".mate-report").forEach(t=>{t.addEventListener("click",()=>{A=t.dataset.steam??"";const a=document.querySelector("#report-who");a&&(a.textContent=t.dataset.name??""),C?.removeAttribute("hidden"),document.querySelector("#report-note")?.focus()})}),C?.addEventListener("submit",async t=>{t.preventDefault();const a=document.querySelector("#squad-note"),e=document.querySelector("#report-note")?.value.trim()??"";if(e.length<10){a.textContent="Нужно хотя бы 10 символов, что именно случилось.";return}const o=await fetch(`/api/squads/${r}/report`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:A,note:e})}),c=await o.json().catch(()=>({}));if(o.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=o.ok?"Жалоба отправлена. Её увидит администрация сайта.":c.error==="duplicate"?"На этого человека вы уже жаловались на этой неделе.":c.error==="self"?"На себя жалобу отправить нельзя.":"Нужно хотя бы 10 символов, что именно случилось.",o.ok&&C.setAttribute("hidden","")})}}
