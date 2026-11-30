const P=document.querySelector("#squad-page"),d=new URLSearchParams(location.search).get("id")??"",s=h=>h.replace(/[&<>"']/g,v=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[v]??v),N=h=>{const v=/(?:https?:\/\/|www\.)[^\s]+|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:ru|su|com|net|org|gg|io|me|tv|app|dev)(?:\/[^\s]*)?/gi;let r="",c=0;for(const S of h.matchAll(v)){const m=S.index??0;r+=s(h.slice(c,m));const $=S[0],b=$.replace(/[.,!?;:)]+$/g,""),j=$.slice(b.length),x=/^https?:\/\//i.test(b)?b:`https://${b}`;let w=!1;try{const f=new URL(x);w=f.protocol==="http:"||f.protocol==="https:"}catch{w=!1}r+=w?`<a href="${s(x)}" target="_blank" rel="noopener noreferrer">${s(b)}</a>${s(j)}`:s($),c=m+$.length}return r+s(h.slice(c))};if(!/^\d+$/.test(d))P.innerHTML="<h1>Такой страницы нет</h1>";else{const[h,v]=await Promise.all([fetch(`/api/squads/${d}`),fetch("/api/me").then(r=>r.json()).catch(()=>({user:null}))]);if(!h.ok)P.innerHTML="<h1>Сквада нет</h1><p>Его не опубликовали или он ещё на проверке.</p>";else{const r=await h.json(),c=r.squad,S=r.members,m=r.seat,$=!!m&&String(m?.squad_id)===d,b=$&&m?.status==="member",j=$&&m?.status==="pending",x=m?.status==="member"&&!$,w=r.office==="leader"||r.office==="deputy"?r.office:"",f=!!w,T=v.user?.steam_id?String(v.user.steam_id):"",I=S.filter(t=>t.status==="member"),E=f?S.filter(t=>t.status==="pending"):[],U=t=>{if(!t)return"—";const a=new Date(t).getTime();if(!Number.isFinite(a))return"—";const e=864e5,n=l=>{const i=new Date(l+108e5);return Date.UTC(i.getUTCFullYear(),i.getUTCMonth(),i.getUTCDate())},o=Math.round((n(Date.now())-n(a))/e);return o<=0?"сегодня":o===1?"вчера":o<7?`${o} дн. назад`:new Intl.DateTimeFormat("ru-RU",{timeZone:"Europe/Moscow",day:"numeric",month:"short",year:"numeric"}).format(new Date(t))},V=t=>`
            <em class="mate-meta" title="${s(t.lastActiveAt||"")}">активность · ${s(U(t.lastActiveAt))}</em>
            <em class="mate-meta" title="${s(t.joinedAt||"")}">принят · ${s(U(t.joinedAt))}</em>`,D=(t,a,e="")=>`
        <a href="/p?id=${t.steam_id}">
          ${t.avatar?`<img src="${s(t.avatar)}" alt="" />`:`<span class="mate-fallback">${s((t.persona??"?").slice(0,1))}</span>`}
          <span>
            <strong>${s(t.persona??t.steam_id)}</strong>
            <small>${a}</small>
            <em class="mate-id">ID ${s(t.steam_id.slice(-6))}</em>
            ${e}
          </span>
        </a>`,k=r.activity,F=new Map(I.map(t=>[t.steam_id,t.persona??t.steam_id])),H=f&&k?`
        <section class="activity">
          <div class="hall-head">
            <h2>Активность</h2>
            <p class="note">Место в скваде за день, по времени на сервере</p>
          </div>
          ${(()=>{const t=k.days.map((e,n)=>{let o=0,l=0,i=0;for(const u of k.rows){const y=u.cells[n];y&&(o+=y.minutes,l+=y.kills,i+=1)}return{day:e,minutes:o,kills:l,people:i}}),a=Math.max(...t.map(e=>e.minutes),1);return`<div class="act-chart" role="img" aria-label="Минуты сквада на сервере по дням">${t.map(e=>`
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
                  <td><a href="/p?id=${t.steamId}">${s(F.get(t.steamId)??t.steamId)}</a></td>
                  ${t.cells.map(a=>`<td>${a?`<b>${a.place}</b><small>${a.minutes} мин${a.kills?` · ${a.kills}`:""}</small>`:"—"}</td>`).join("")}
                </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>`:"",q=r.clan,p=q?.slots??[],A=new Map(p.filter(t=>t.holder).map(t=>[t.holder,t.until])),g=t=>new Intl.DateTimeFormat("ru-RU",{timeZone:"Europe/Moscow",day:"numeric",month:"long",year:"numeric"}).format(new Date(t)),L=t=>{const a=t%10,e=t%100;return a===1&&e!==11?"слот":a>=2&&a<=4&&(e<12||e>14)?"слота":"слотов"},J=I.map(t=>{const a=A.get(t.steam_id),e=`${t.role==="leader"?"лидер":t.role==="deputy"?"заместитель":"в составе"}${a?` · VIP до ${g(a)}`:""}`,n=f&&t.role!=="leader"&&t.steam_id!==T?`<button class="btn ghost small" type="button" data-role="${t.steam_id}" data-deputy="${t.role==="deputy"?"0":"1"}">${t.role==="deputy"?"Снять заместителя":"Сделать заместителем"}</button><button class="btn ghost small" type="button" data-remove="${t.steam_id}">Исключить</button>`:"";return`
        <article class="mate${t.role==="leader"?" lead":t.role==="deputy"?" deputy":""}" data-member="${t.steam_id}" data-label="${s(e)}">
          ${D(t,e,V(t))}
          ${t.steam_id===T?"":`<span class="mate-actions"><button class="mate-report" type="button" data-steam="${t.steam_id}" data-name="${s(t.persona??t.steam_id)}">Репорт</button>${n}</span>`}
        </article>`}).join(""),O=E.map(t=>`
        <article class="mate wait">
          ${D(t,"заявка")}
          <span class="mate-actions">
            <button class="btn small" type="button" data-decide="${t.steam_id}" data-accept="1">Принять</button>
            <button class="btn ghost small" type="button" data-decide="${t.steam_id}" data-accept="0">Отклонить</button>
          </span>
        </article>`).join(""),z=c.status==="approved"?"Одобрено":c.status==="rejected"?"Отклонён":"На модерации",B=c.status==="approved"?"approved":c.status==="rejected"?"rejected":"pending";P.innerHTML=`
        <p class="eyebrow"><a href="/squads">Сквады</a></p>
        <article class="hall${c.banner?" has-banner":""}">
          <header class="hall-hero">
            <div class="hall-banner${c.banner?"":" plain"}"${c.banner?` style="background-image:url('${s(c.banner)}')"`:""}></div>
            <div class="hall-id">
              <div class="hall-mark">${c.logo?`<img src="${s(c.logo)}" alt="" />`:s(c.tag)}</div>
              <div>
                <h1>[${s(c.tag)}] ${s(c.name)}</h1>
                <div class="dossier-tags">
                  <span class="squad-status ${B}">${z}</span>
                  <span class="pill">${c.members} в составе</span>
                  <a class="pill" href="/p?id=${c.owner_steam_id}">${s(c.owner_name??"владелец")}</a>
                  ${c.closed?'<span class="pill old">набор закрыт</span>':'<span class="pill now">набор открыт</span>'}
                </div>
              </div>
            </div>
          </header>
          <section class="hall-split">
            <div>
              <p class="eyebrow">Описание</p>
              <p class="hall-copy">${c.about?N(c.about):"Сквад ещё не заполнил описание."}</p>
            </div>
            <div>
              <p class="eyebrow">Критерии набора</p>
              <p class="hall-copy">${c.criteria?N(c.criteria):"Критерии не указаны."}</p>
            </div>
          </section>
          <div class="hall-actions">
            ${c.discord_url?`<a class="btn small" href="${s(c.discord_url)}">Discord сквада</a>`:""}
            ${b?'<span class="note">Вы в составе.</span>':j?'<span class="note">Заявка на рассмотрении.</span>':x?'<span class="note">Вы уже состоите в скваде.</span>':c.closed?'<span class="note">Набор закрыт.</span>':'<button class="btn small" id="join" type="button">Подать заявку</button>'}
          </div>
        </article>
        ${p.length&&!f?`<p class="note">VIP: ${p.length} ${L(p.length)}. ${s([...new Set(p.map(t=>g(t.until)))].length===1?`Оплачены до ${g(p[0].until)}`:"Сроки у слотов разные")}</p>`:""}
        ${f&&q?(()=>{const t=[...new Set(p.map(l=>g(l.until)))],a=p.length?t.length===1?`Оплачены до ${t[0]}`:"Сроки у слотов разные":"Оплаченных слотов нет",e=I.filter(l=>!A.has(l.steam_id)),n=p.map(l=>{if(l.holder){const u=l.lockedUntil?` · смена с ${s(g(l.lockedUntil))}`:"",y=l.lockedUntil?'<span class="note">смена через 24ч</span>':`<button class="btn ghost small" type="button" data-clear-slot="${l.id}">Снять</button>`;return`<li><b>до ${s(g(l.until))}</b> · ${s(l.holderName||l.holder)}${u} ${y}</li>`}const i=e.map(u=>`<option value="${u.steam_id}">${s(u.persona??u.steam_id)}</option>`).join("");return`<li><b>до ${s(g(l.until))}</b> · свободен <select data-slot-holder="${l.id}">${i}</select> <button class="btn small" type="button" data-assign="${l.id}">Выдать</button></li>`}).join(""),o=Number(q.price)||0;return`<section class="clan-desk">
            <div class="hall-head"><h2>Казна и VIP</h2><p class="note">Очки за квесты — в казну (слот за очки ниже). За рубли: <b>300 ₽</b> за слот, первая покупка от <b>10</b>, докупка от <b>1</b> — тикет «Клановый VIP» в Discord. Выдаёте сами; смена носителя — через 24 часа после выдачи.</p></div>
            <p class="clan-stats"><b>${Number(q.coins)||0}</b> очков в казне · <b>${p.length}</b> VIP ${L(p.length)} · ${s(a)}</p>
            ${o>0?`<button class="btn small" id="buy-slot" type="button">Купить слот · ${o} очков · ${Number(q.days)||0} дней</button>`:'<p class="note">Покупка слота за очки сейчас закрыта.</p>'}
            ${n?`<ul class="clan-slots">${n}</ul>`:""}
            ${w==="leader"?'<button class="btn ghost small" id="disband" type="button">Расформировать состав</button>':""}
          </section>`})():""}
        ${O?`<div class="hall-head"><h2>Заявки</h2><p class="note">${E.length}</p></div><div class="hall-roster">${O}</div>`:""}
        <div class="hall-head">
          <h2>Состав</h2>
          <p class="note">${(()=>{const t=I.length,a=t%10,e=t%100,n=a===1&&e!==11?"человек":a>=2&&a<=4&&(e<12||e>14)?"человека":"человек";return`${t} ${n}`})()} · <span id="on-server">смотрим сервер</span></p>
        </div>
        <div class="hall-roster">${J||"<p>В составе пока никого.</p>"}</div>
        ${H}
        <form id="report-form" class="report" hidden>
          <p>Жалоба на <strong id="report-who"></strong></p>
          <textarea id="report-note" maxlength="400" placeholder="Что человек сделал. Минимум 10 символов."></textarea>
          <button class="btn small" type="submit">Отправить</button>
        </form>
        <p class="note" id="squad-note"></p>
      `;const M=async()=>{const t=await fetch("/api/server").then(o=>o.ok?o.json():null).catch(()=>null),a=new Map;for(const o of t?.teams??[])for(const l of o.players??[])a.set(String(l.steamId),String(o.name||""));let e=0;document.querySelectorAll("[data-member]").forEach(o=>{const i=a.get(o.dataset.member??"")!==void 0;o.classList.toggle("live",i),i&&(e+=1);const u=o.querySelector("small"),y=o.dataset.label??"";u&&(u.textContent=i?`${y} · на сервере`:y)});const n=document.querySelector("#on-server");n&&(n.textContent=e?`${e} на сервере`:"на сервере никого")};M(),window.setInterval(()=>void M(),2e4),document.querySelector("#join")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note"),a=await fetch(`/api/squads/${d}/join`,{method:"POST"}),e=await a.json().catch(()=>({}));a.status===401&&(location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`),t.textContent=a.ok?"Заявка отправлена. Лидер сквада её примет или отклонит.":e.error==="closed"?"Набор закрыт.":e.error==="already"?"Вы уже состоите в скваде.":"Сейчас вступить не получилось.",a.ok&&location.reload()}),document.querySelectorAll("[data-decide]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note"),e=await fetch(`/api/squads/${d}/decide`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.decide,accept:t.dataset.accept==="1"})});if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?t.dataset.accept==="1"?"Игрок принят в состав.":"Заявка отклонена.":"Эта заявка уже решена.",e.ok&&location.reload()})}),document.querySelectorAll("[data-remove]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note");if(!window.confirm("Исключить этого игрока из сквада?"))return;const e=await fetch(`/api/squads/${d}/remove`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.remove})});if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?"Игрок исключён из состава.":"Этого игрока уже нет в составе.",e.ok&&location.reload()})});const C={poor:"В казне не хватает очков.",closed:"Покупка слота сейчас закрыта.",discord:"У этого игрока не привязан Discord. Роль Спонсор некуда выдать.",held:"У этого игрока уже есть слот.",taken:"Этот слот уже выдан.",gone:"Слот или игрок уже изменились.",cooldown:"Смена носителя VIP доступна через 24 часа после выдачи."};document.querySelector("#buy-slot")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note"),a=Number(q?.price)||0;if(!window.confirm(`Купить слот за ${a} очков казны?`))return;const e=await fetch(`/api/squads/${d}/slots`,{method:"POST"}),n=await e.json().catch(()=>({}));if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}t.textContent=e.ok?"Слот куплен. Его можно выдать участнику.":C[String(n.error)]||"Купить слот не получилось.",e.ok&&location.reload()}),document.querySelectorAll("[data-assign]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note"),e=document.querySelector(`[data-slot-holder="${t.dataset.assign}"]`),n=e?.selectedOptions[0]?.textContent?.trim()||"игрока";if(!e?.value){a.textContent="Выберите участника.";return}if(!window.confirm(`Выдать VIP-слот игроку ${n}?

Система сама выдаст роль Спонсор в Discord.
Сменить носителя можно будет через 24 часа.`))return;const o=await fetch(`/api/squads/${d}/slots/${t.dataset.assign}/assign`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:e.value})}),l=await o.json().catch(()=>({}));if(o.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=o.ok?"VIP выдан. Роль Спонсор появится в Discord в течение минуты.":C[String(l.error)]||"Выдать слот не получилось.",o.ok&&location.reload()})}),document.querySelectorAll("[data-clear-slot]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note");if(!window.confirm("Снять VIP с этого игрока? Слот снова станет свободным. Новый носитель — только через 24 часа после прошлой выдачи."))return;const e=await fetch(`/api/squads/${d}/slots/${t.dataset.clearSlot}/clear`,{method:"POST"}),n=await e.json().catch(()=>({}));if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?"VIP снят. Роль исчезнет в течение минуты, если другого срока нет.":C[String(n.error)]||"Снять слот не получилось.",e.ok&&location.reload()})}),document.querySelectorAll("[data-role]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note"),e=t.dataset.deputy==="1",n=await fetch(`/api/squads/${d}/role`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.role,deputy:e})});if(n.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=n.ok?e?"Заместитель назначен.":"Заместитель снят.":"Эту должность изменить не получилось.",n.ok&&location.reload()})}),document.querySelector("#disband")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note");if(!window.confirm("Расформировать состав? Сквад, казна и слоты удалятся. Выданный VIP снимется."))return;const a=await fetch(`/api/squads/${d}/disband`,{method:"POST"});if(a.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.ok?location.href="/squads":t.textContent="Расформировать состав может только лидер."});const _=document.querySelector("#report-form");let R="";document.querySelectorAll(".mate-report").forEach(t=>{t.addEventListener("click",()=>{R=t.dataset.steam??"";const a=document.querySelector("#report-who");a&&(a.textContent=t.dataset.name??""),_?.removeAttribute("hidden"),document.querySelector("#report-note")?.focus()})}),_?.addEventListener("submit",async t=>{t.preventDefault();const a=document.querySelector("#squad-note"),e=document.querySelector("#report-note")?.value.trim()??"";if(e.length<10){a.textContent="Нужно хотя бы 10 символов, что именно случилось.";return}const n=await fetch(`/api/squads/${d}/report`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:R,note:e})}),o=await n.json().catch(()=>({}));if(n.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=n.ok?"Жалоба отправлена. Её увидит администрация сайта.":o.error==="duplicate"?"На этого человека вы уже жаловались на этой неделе.":o.error==="self"?"На себя жалобу отправить нельзя.":"Нужно хотя бы 10 символов, что именно случилось.",n.ok&&_.setAttribute("hidden","")})}}
