const _=document.querySelector("#squad-page"),d=new URLSearchParams(location.search).get("id")??"",s=m=>m.replace(/[&<>"']/g,v=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[v]??v),V=m=>{const v=/(?:https?:\/\/|www\.)[^\s]+|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:ru|su|com|net|org|gg|io|me|tv|app|dev)(?:\/[^\s]*)?/gi;let i="",l=0;for(const S of m.matchAll(v)){const $=S.index??0;i+=s(m.slice(l,$));const f=S[0],b=f.replace(/[.,!?;:)]+$/g,""),j=f.slice(b.length),I=/^https?:\/\//i.test(b)?b:`https://${b}`;let w=!1;try{const h=new URL(I);w=h.protocol==="http:"||h.protocol==="https:"}catch{w=!1}i+=w?`<a href="${s(I)}" target="_blank" rel="noopener noreferrer">${s(b)}</a>${s(j)}`:s(f),l=$+f.length}return i+s(m.slice(l))};if(!/^\d+$/.test(d))_.innerHTML="<h1>Такой страницы нет</h1>";else{const[m,v]=await Promise.all([fetch(`/api/squads/${d}`),fetch("/api/me").then(i=>i.json()).catch(()=>({user:null}))]);if(!m.ok)_.innerHTML="<h1>Сквада нет</h1><p>Его не опубликовали или он ещё на проверке.</p>";else{const i=await m.json(),l=i.squad,S=i.members,$=i.seat,f=!!$&&String($?.squad_id)===d,b=f&&$?.status==="member",j=f&&$?.status==="pending",I=$?.status==="member"&&!f,w=i.office==="leader"||i.office==="deputy"?i.office:"",h=!!w,E=v.user?.steam_id?String(v.user.steam_id):"",x=S.filter(t=>t.status==="member"),T=h?S.filter(t=>t.status==="pending"):[],D=t=>{if(!t)return"—";const a=new Date(t).getTime();if(!Number.isFinite(a))return"—";const e=864e5,o=c=>{const r=new Date(c+108e5);return Date.UTC(r.getUTCFullYear(),r.getUTCMonth(),r.getUTCDate())},n=Math.round((o(Date.now())-o(a))/e);return n<=0?"сегодня":n===1?"вчера":n<7?`${n} дн. назад`:new Intl.DateTimeFormat("ru-RU",{timeZone:"Europe/Moscow",day:"numeric",month:"short",year:"numeric"}).format(new Date(t))},N=t=>`
            <em class="mate-meta" title="${s(t.lastActiveAt||"")}">активность · ${s(D(t.lastActiveAt))}</em>
            <em class="mate-meta" title="${s(t.joinedAt||"")}">принят · ${s(D(t.joinedAt))}</em>`,U=(t,a,e="")=>`
        <a href="/p?id=${t.steam_id}">
          <span class="mate-face">
            ${t.avatar?`<img src="${s(t.avatar)}" alt="" />`:`<span class="mate-fallback">${s((t.persona??"?").slice(0,1))}</span>`}
            ${t.inactive?'<span class="mate-idle" title="Статистика на сайте ещё не обновлялась">неактивен</span>':""}
          </span>
          <span>
            <strong>${s(t.persona??t.steam_id)}</strong>
            <small>${a}</small>
            <em class="mate-id">ID ${s(t.steam_id.slice(-6))}</em>
            ${e}
          </span>
        </a>`,k=i.activity,J=new Map(x.map(t=>[t.steam_id,t.persona??t.steam_id])),F=h&&k?`
        <section class="activity">
          <div class="hall-head">
            <h2>Активность</h2>
            <p class="note">Место в скваде за день, по времени на сервере</p>
          </div>
          ${(()=>{const t=k.days.map((e,o)=>{let n=0,c=0,r=0;for(const u of k.rows){const y=u.cells[o];y&&(n+=y.minutes,c+=y.kills,r+=1)}return{day:e,minutes:n,kills:c,people:r}}),a=Math.max(...t.map(e=>e.minutes),1);return`<div class="act-chart" role="img" aria-label="Минуты сквада на сервере по дням">${t.map(e=>`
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
                  <td><a href="/p?id=${t.steamId}">${s(J.get(t.steamId)??t.steamId)}</a></td>
                  ${t.cells.map(a=>`<td>${a?`<b>${a.place}</b><small>${a.minutes} мин${a.kills?` · ${a.kills}`:""}</small>`:"—"}</td>`).join("")}
                </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>`:"",q=i.clan,p=q?.slots??[],O=new Map(p.filter(t=>t.holder).map(t=>[t.holder,t.until])),g=t=>new Intl.DateTimeFormat("ru-RU",{timeZone:"Europe/Moscow",day:"numeric",month:"long",year:"numeric"}).format(new Date(t)),L=t=>{const a=t%10,e=t%100;return a===1&&e!==11?"слот":a>=2&&a<=4&&(e<12||e>14)?"слота":"слотов"},H=x.map(t=>{const a=O.get(t.steam_id),e=`${t.role==="leader"?"лидер":t.role==="deputy"?"заместитель":"в составе"}${a?` · VIP до ${g(a)}`:""}${t.inactive?" · без статистики":""}`,o=h&&t.role!=="leader"&&t.steam_id!==E?`<button class="btn ghost small" type="button" data-role="${t.steam_id}" data-deputy="${t.role==="deputy"?"0":"1"}">${t.role==="deputy"?"Снять заместителя":"Сделать заместителем"}</button><button class="btn ghost small" type="button" data-remove="${t.steam_id}">Исключить</button>`:"";return`
        <article class="mate${t.role==="leader"?" lead":t.role==="deputy"?" deputy":""}${t.inactive?" idle":""}" data-member="${t.steam_id}" data-label="${s(e)}">
          ${U(t,e,N(t))}
          ${t.steam_id===E?"":`<span class="mate-actions"><button class="mate-report" type="button" data-steam="${t.steam_id}" data-name="${s(t.persona??t.steam_id)}">Репорт</button>${o}</span>`}
        </article>`}).join(""),A=T.map(t=>`
        <article class="mate wait">
          ${U(t,"заявка")}
          <span class="mate-actions">
            <button class="btn small" type="button" data-decide="${t.steam_id}" data-accept="1">Принять</button>
            <button class="btn ghost small" type="button" data-decide="${t.steam_id}" data-accept="0">Отклонить</button>
          </span>
        </article>`).join(""),z=l.status==="approved"?"Одобрено":l.status==="rejected"?"Отклонён":"На модерации",B=l.status==="approved"?"approved":l.status==="rejected"?"rejected":"pending";_.innerHTML=`
        <p class="eyebrow"><a href="/squads">Сквады</a></p>
        <article class="hall${l.banner?" has-banner":""}">
          <header class="hall-hero">
            <div class="hall-banner${l.banner?"":" plain"}"${l.banner?` style="background-image:url('${s(l.banner)}')"`:""}></div>
            <div class="hall-id">
              <div class="hall-mark">${l.logo?`<img src="${s(l.logo)}" alt="" />`:s(l.tag)}</div>
              <div>
                <h1>[${s(l.tag)}] ${s(l.name)}</h1>
                <div class="dossier-tags">
                  <span class="squad-status ${B}">${z}</span>
                  <span class="pill">${l.members} в составе</span>
                  <a class="pill" href="/p?id=${l.owner_steam_id}">${s(l.owner_name??"владелец")}</a>
                  ${l.closed?'<span class="pill old">набор закрыт</span>':'<span class="pill now">набор открыт</span>'}
                </div>
              </div>
            </div>
          </header>
          <section class="hall-split">
            <div>
              <p class="eyebrow">Описание</p>
              <p class="hall-copy">${l.about?V(l.about):"Сквад ещё не заполнил описание."}</p>
            </div>
            <div>
              <p class="eyebrow">Критерии набора</p>
              <p class="hall-copy">${l.criteria?V(l.criteria):"Критерии не указаны."}</p>
            </div>
          </section>
          <div class="hall-actions">
            ${l.discord_url?`<a class="btn small" href="${s(l.discord_url)}">Discord сквада</a>`:""}
            ${b?'<span class="note">Вы в составе.</span>':j?'<span class="note">Заявка на рассмотрении.</span>':I?'<span class="note">Вы уже состоите в скваде.</span>':l.closed?'<span class="note">Набор закрыт.</span>':'<button class="btn small" id="join" type="button">Подать заявку</button>'}
          </div>
        </article>
        ${p.length&&!h?`<p class="note">VIP: ${p.length} ${L(p.length)}. ${s([...new Set(p.map(t=>g(t.until)))].length===1?`Оплачены до ${g(p[0].until)}`:"Сроки у слотов разные")}</p>`:""}
        ${h&&q?(()=>{const t=[...new Set(p.map(c=>g(c.until)))],a=p.length?t.length===1?`Оплачены до ${t[0]}`:"Сроки у слотов разные":"Оплаченных слотов нет",e=x.filter(c=>!O.has(c.steam_id)&&!c.inactive),o=p.map(c=>{if(c.holder){const u=c.lockedUntil?` · смена с ${s(g(c.lockedUntil))}`:"",y=c.lockedUntil?'<span class="note">смена через 24ч</span>':`<button class="btn ghost small" type="button" data-clear-slot="${c.id}">Снять</button>`;return`<li><b>до ${s(g(c.until))}</b> · ${s(c.holderName||c.holder)}${u} ${y}</li>`}const r=e.map(u=>`<option value="${u.steam_id}">${s(u.persona??u.steam_id)}</option>`).join("");return`<li><b>до ${s(g(c.until))}</b> · свободен <select data-slot-holder="${c.id}"><option value="">— участник —</option>${r}</select> <button class="btn small" type="button" data-assign="${c.id}">Выдать</button></li>`}).join(""),n=Number(q.price)||0;return`<section class="clan-desk">
            <div class="hall-head"><h2>Казна и VIP</h2><p class="note">Очки за квесты — в казну (слот за очки ниже). За рубли: <b>300 ₽</b> за слот, первая покупка от <b>10</b>, докупка от <b>1</b> — тикет «Клановый VIP» в Discord. Выдаёте сами; смена носителя — через 24 часа после выдачи.</p></div>
            <p class="clan-stats"><b>${Number(q.coins)||0}</b> очков в казне · <b>${p.length}</b> VIP ${L(p.length)} · ${s(a)}</p>
            ${n>0?`<button class="btn small" id="buy-slot" type="button">Купить слот · ${n} очков · ${Number(q.days)||0} дней</button>`:'<p class="note">Покупка слота за очки сейчас закрыта.</p>'}
            ${o?`<ul class="clan-slots">${o}</ul>`:""}
            ${w==="leader"?'<button class="btn ghost small" id="disband" type="button">Расформировать состав</button>':""}
          </section>`})():""}
        ${A?`<div class="hall-head"><h2>Заявки</h2><p class="note">${T.length}</p></div><div class="hall-roster">${A}</div>`:""}
        <div class="hall-head">
          <h2>Состав</h2>
          <p class="note">${(()=>{const t=x.length,a=t%10,e=t%100,o=a===1&&e!==11?"человек":a>=2&&a<=4&&(e<12||e>14)?"человека":"человек";return`${t} ${o}`})()} · <span id="on-server">смотрим сервер</span></p>
        </div>
        ${h?`<form id="add-mate" class="add-mate">
          <label class="add-mate-label" for="add-mate-ref">Добавить по Steam ID или ссылке</label>
          <div class="add-mate-row">
            <input id="add-mate-ref" name="ref" type="text" maxlength="200" placeholder="7656… / steamcommunity.com/… / ссылка профиля на сайте" autocomplete="off" />
            <button class="btn small" type="submit">В состав</button>
          </div>
          <p class="note">Без обновлённой статистики на сайте — серый значок «неактивен», VIP-слот такому игроку выдать нельзя.</p>
        </form>`:""}
        <div class="hall-roster">${H||"<p>В составе пока никого.</p>"}</div>
        ${F}
        <form id="report-form" class="report" hidden>
          <p>Жалоба на <strong id="report-who"></strong></p>
          <textarea id="report-note" maxlength="400" placeholder="Что человек сделал. Минимум 10 символов."></textarea>
          <button class="btn small" type="submit">Отправить</button>
        </form>
        <p class="note" id="squad-note"></p>
      `;const M=async()=>{const t=await fetch("/api/server").then(n=>n.ok?n.json():null).catch(()=>null),a=new Map;for(const n of t?.teams??[])for(const c of n.players??[])a.set(String(c.steamId),String(n.name||""));let e=0;document.querySelectorAll("[data-member]").forEach(n=>{const r=a.get(n.dataset.member??"")!==void 0;n.classList.toggle("live",r),r&&(e+=1);const u=n.querySelector("small"),y=n.dataset.label??"";u&&(u.textContent=r?`${y} · на сервере`:y)});const o=document.querySelector("#on-server");o&&(o.textContent=e?`${e} на сервере`:"на сервере никого")};M(),window.setInterval(()=>void M(),2e4),document.querySelector("#join")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note"),a=await fetch(`/api/squads/${d}/join`,{method:"POST"}),e=await a.json().catch(()=>({}));a.status===401&&(location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`),t.textContent=a.ok?"Заявка отправлена. Лидер сквада её примет или отклонит.":e.error==="closed"?"Набор закрыт.":e.error==="already"?"Вы уже состоите в скваде.":"Сейчас вступить не получилось.",a.ok&&location.reload()}),document.querySelectorAll("[data-decide]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note"),e=await fetch(`/api/squads/${d}/decide`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.decide,accept:t.dataset.accept==="1"})});if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?t.dataset.accept==="1"?"Игрок принят в состав.":"Заявка отклонена.":"Эта заявка уже решена.",e.ok&&location.reload()})}),document.querySelectorAll("[data-remove]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note");if(!window.confirm("Исключить этого игрока из сквада?"))return;const e=await fetch(`/api/squads/${d}/remove`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.remove})});if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?"Игрок исключён из состава.":"Этого игрока уже нет в составе.",e.ok&&location.reload()})});const C={poor:"В казне не хватает очков.",closed:"Покупка слота сейчас закрыта.",discord:"У этого игрока не привязан Discord. Роль Спонсор некуда выдать.",held:"У этого игрока уже есть слот.",taken:"Этот слот уже выдан.",gone:"Слот или игрок уже изменились.",cooldown:"Смена носителя VIP доступна через 24 часа после выдачи.",inactive:"Сначала игрок должен обновить статистику на сайте. VIP таким не выдаём."};document.querySelector("#add-mate")?.addEventListener("submit",async t=>{t.preventDefault();const a=document.querySelector("#squad-note"),o=document.querySelector("#add-mate-ref")?.value.trim()||"";if(!o){a.textContent="Вставьте Steam ID или ссылку на профиль.";return}const n=await fetch(`/api/squads/${d}/add`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({ref:o})}),c=await n.json().catch(()=>({}));if(n.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}const r={steam:"Не удалось распознать Steam ID или ссылку.",already:"Этот игрок уже в составе.",elsewhere:"Игрок уже состоит в другом скваде.",self:"Себя добавить нельзя.",gone:"Сквад недоступен."};a.textContent=n.ok?c.inactive?"Игрок добавлен. Статистики ещё нет — горит «неактивен», VIP пока недоступен.":"Игрок добавлен в состав.":r[String(c.error)]||"Добавить не получилось.",n.ok&&location.reload()}),document.querySelector("#buy-slot")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note"),a=Number(q?.price)||0;if(!window.confirm(`Купить слот за ${a} очков казны?`))return;const e=await fetch(`/api/squads/${d}/slots`,{method:"POST"}),o=await e.json().catch(()=>({}));if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}t.textContent=e.ok?"Слот куплен. Его можно выдать участнику.":C[String(o.error)]||"Купить слот не получилось.",e.ok&&location.reload()}),document.querySelectorAll("[data-assign]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note"),e=document.querySelector(`[data-slot-holder="${t.dataset.assign}"]`),o=e?.selectedOptions[0]?.textContent?.trim()||"игрока";if(!e?.value){a.textContent="Выберите участника.";return}if(!window.confirm(`Выдать VIP-слот игроку ${o}?

Система сама выдаст роль Спонсор в Discord.
Сменить носителя можно будет через 24 часа.`))return;const n=await fetch(`/api/squads/${d}/slots/${t.dataset.assign}/assign`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:e.value})}),c=await n.json().catch(()=>({}));if(n.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=n.ok?"VIP выдан. Роль Спонсор появится в Discord в течение минуты.":C[String(c.error)]||"Выдать слот не получилось.",n.ok&&location.reload()})}),document.querySelectorAll("[data-clear-slot]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note");if(!window.confirm("Снять VIP с этого игрока? Слот снова станет свободным. Новый носитель — только через 24 часа после прошлой выдачи."))return;const e=await fetch(`/api/squads/${d}/slots/${t.dataset.clearSlot}/clear`,{method:"POST"}),o=await e.json().catch(()=>({}));if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?"VIP снят. Роль исчезнет в течение минуты, если другого срока нет.":C[String(o.error)]||"Снять слот не получилось.",e.ok&&location.reload()})}),document.querySelectorAll("[data-role]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note"),e=t.dataset.deputy==="1",o=await fetch(`/api/squads/${d}/role`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.role,deputy:e})});if(o.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=o.ok?e?"Заместитель назначен.":"Заместитель снят.":"Эту должность изменить не получилось.",o.ok&&location.reload()})}),document.querySelector("#disband")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note");if(!window.confirm("Расформировать состав? Сквад, казна и слоты удалятся. Выданный VIP снимется."))return;const a=await fetch(`/api/squads/${d}/disband`,{method:"POST"});if(a.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.ok?location.href="/squads":t.textContent="Расформировать состав может только лидер."});const P=document.querySelector("#report-form");let R="";document.querySelectorAll(".mate-report").forEach(t=>{t.addEventListener("click",()=>{R=t.dataset.steam??"";const a=document.querySelector("#report-who");a&&(a.textContent=t.dataset.name??""),P?.removeAttribute("hidden"),document.querySelector("#report-note")?.focus()})}),P?.addEventListener("submit",async t=>{t.preventDefault();const a=document.querySelector("#squad-note"),e=document.querySelector("#report-note")?.value.trim()??"";if(e.length<10){a.textContent="Нужно хотя бы 10 символов, что именно случилось.";return}const o=await fetch(`/api/squads/${d}/report`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:R,note:e})}),n=await o.json().catch(()=>({}));if(o.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=o.ok?"Жалоба отправлена. Её увидит администрация сайта.":n.error==="duplicate"?"На этого человека вы уже жаловались на этой неделе.":n.error==="self"?"На себя жалобу отправить нельзя.":"Нужно хотя бы 10 символов, что именно случилось.",o.ok&&P.setAttribute("hidden","")})}}
