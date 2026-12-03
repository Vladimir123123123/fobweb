const D=document.querySelector("#squad-page"),p=new URLSearchParams(location.search).get("id")??"",o=$=>$.replace(/[&<>"']/g,b=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[b]??b),M=$=>{const b=/(?:https?:\/\/|www\.)[^\s]+|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:ru|su|com|net|org|gg|io|me|tv|app|dev)(?:\/[^\s]*)?/gi;let r="",l=0;for(const S of $.matchAll(b)){const f=S.index??0;r+=o($.slice(l,f));const y=S[0],v=y.replace(/[.,!?;:)]+$/g,""),P=y.slice(v.length),x=/^https?:\/\//i.test(v)?v:`https://${v}`;let w=!1;try{const m=new URL(x);w=m.protocol==="http:"||m.protocol==="https:"}catch{w=!1}r+=w?`<a href="${o(x)}" target="_blank" rel="noopener noreferrer">${o(v)}</a>${o(P)}`:o(y),l=f+y.length}return r+o($.slice(l))};if(!/^\d+$/.test(p))D.innerHTML="<h1>Такой страницы нет</h1>";else{const[$,b]=await Promise.all([fetch(`/api/squads/${p}`),fetch("/api/me").then(r=>r.json()).catch(()=>({user:null}))]);if(!$.ok)D.innerHTML="<h1>Сквада нет</h1><p>Его не опубликовали или он ещё на проверке.</p>";else{const r=await $.json(),l=r.squad,S=r.members,f=r.seat,y=!!f&&String(f?.squad_id)===p,v=y&&f?.status==="member",P=y&&f?.status==="pending",x=f?.status==="member"&&!y,w=r.office==="leader"||r.office==="deputy"?r.office:"",m=!!w,E=b.user?.steam_id?String(b.user.steam_id):"",j=S.filter(t=>t.status==="member"),T=m?S.filter(t=>t.status==="pending"):[],U=t=>{if(!t)return"—";const a=new Date(t).getTime();if(!Number.isFinite(a))return"—";const e=864e5,s=c=>{const i=new Date(c+108e5);return Date.UTC(i.getUTCFullYear(),i.getUTCMonth(),i.getUTCDate())},n=Math.round((s(Date.now())-s(a))/e);return n<=0?"сегодня":n===1?"вчера":n<7?`${n} дн. назад`:new Intl.DateTimeFormat("ru-RU",{timeZone:"Europe/Moscow",day:"numeric",month:"short",year:"numeric"}).format(new Date(t))},J=t=>`
            <em class="mate-meta" title="${o(t.lastActiveAt||"")}">активность · ${o(U(t.lastActiveAt))}</em>
            <em class="mate-meta" title="${o(t.joinedAt||"")}">принят · ${o(U(t.joinedAt))}</em>`,L=(t,a,e="")=>`
        <a href="/p?id=${t.steam_id}">
          <span class="mate-face">
            ${t.avatar?`<img src="${o(t.avatar)}" alt="" />`:`<span class="mate-fallback">${o((t.persona??"?").slice(0,1))}</span>`}
            ${t.inactive?'<span class="mate-idle" title="Статистика на сайте ещё не обновлялась">неактивен</span>':""}
          </span>
          <span>
            <strong>${o(t.persona??t.steam_id)}</strong>
            <small>${a}</small>
            <em class="mate-id">ID ${o(t.steam_id.slice(-6))}</em>
            ${e}
          </span>
        </a>`,k=r.activity,F=new Map(j.map(t=>[t.steam_id,t.persona??t.steam_id])),H=m&&k?`
        <section class="activity">
          <div class="hall-head">
            <h2>Активность</h2>
            <p class="note">Место в скваде за день, по времени на сервере</p>
          </div>
          ${(()=>{const t=k.days.map((e,s)=>{let n=0,c=0,i=0;for(const d of k.rows){const h=d.cells[s];h&&(n+=h.minutes,c+=h.kills,i+=1)}return{day:e,minutes:n,kills:c,people:i}}),a=Math.max(...t.map(e=>e.minutes),1);return`<div class="act-chart" role="img" aria-label="Минуты сквада на сервере по дням">${t.map(e=>`
              <div class="act-bar" tabindex="0">
                <div class="act-tip"><b>${o(e.day)}</b><span>${e.minutes} мин на сервере</span><span>${e.people} игроков · ${e.kills} убийств</span></div>
                <div class="act-fill" style="height:${e.minutes?Math.max(4,Math.round(e.minutes/a*100)):2}%"></div>
                <span class="act-day">${o(e.day.slice(-5))}</span>
              </div>`).join("")}</div>`})()}
          <div class="activity-scroll">
            <table>
              <thead><tr><th>Участник</th>${k.days.map(t=>`<th>${o(t)}</th>`).join("")}</tr></thead>
              <tbody>
                ${k.rows.map(t=>`<tr>
                  <td><a href="/p?id=${t.steamId}">${o(F.get(t.steamId)??t.steamId)}</a></td>
                  ${t.cells.map(a=>`<td>${a?`<b>${a.place}</b><small>${a.minutes} мин${a.kills?` · ${a.kills}`:""}</small>`:"—"}</td>`).join("")}
                </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>`:"",q=r.clan,u=q?.slots??[],O=new Map(u.filter(t=>t.holder).map(t=>[t.holder,t.until])),g=t=>new Intl.DateTimeFormat("ru-RU",{timeZone:"Europe/Moscow",day:"numeric",month:"long",year:"numeric"}).format(new Date(t)),V=t=>{const a=t%10,e=t%100;return a===1&&e!==11?"слот":a>=2&&a<=4&&(e<12||e>14)?"слота":"слотов"},B=j.map(t=>{const a=O.get(t.steam_id),e=`${t.role==="leader"?"лидер":t.role==="deputy"?"заместитель":"в составе"}${a?` · VIP до ${g(a)}`:""}${t.inactive?" · без статистики":""}`,s=m&&t.role!=="leader"&&t.steam_id!==E?`<button class="btn ghost small" type="button" data-role="${t.steam_id}" data-deputy="${t.role==="deputy"?"0":"1"}">${t.role==="deputy"?"Снять заместителя":"Сделать заместителем"}</button><button class="btn ghost small" type="button" data-remove="${t.steam_id}">Исключить</button>`:"";return`
        <article class="mate${t.role==="leader"?" lead":t.role==="deputy"?" deputy":""}${t.inactive?" idle":""}" data-member="${t.steam_id}" data-label="${o(e)}">
          ${L(t,e,J(t))}
          ${t.steam_id===E?"":`<span class="mate-actions"><button class="mate-report" type="button" data-steam="${t.steam_id}" data-name="${o(t.persona??t.steam_id)}">Репорт</button>${s}</span>`}
        </article>`}).join(""),N=T.map(t=>`
        <article class="mate wait">
          ${L(t,"заявка")}
          <span class="mate-actions">
            <button class="btn small" type="button" data-decide="${t.steam_id}" data-accept="1">Принять</button>
            <button class="btn ghost small" type="button" data-decide="${t.steam_id}" data-accept="0">Отклонить</button>
          </span>
        </article>`).join(""),z=l.status==="approved"?"Одобрено":l.status==="rejected"?"Отклонён":"На модерации",W=l.status==="approved"?"approved":l.status==="rejected"?"rejected":"pending";D.innerHTML=`
        <p class="eyebrow"><a href="/squads">Сквады</a></p>
        <article class="hall${l.banner?" has-banner":""}">
          <header class="hall-hero">
            <div class="hall-banner${l.banner?"":" plain"}"${l.banner?` style="background-image:url('${o(l.banner)}')"`:""}></div>
            <div class="hall-id">
              <div class="hall-mark">${l.logo?`<img src="${o(l.logo)}" alt="" />`:o(l.tag)}</div>
              <div>
                <h1>[${o(l.tag)}] ${o(l.name)}</h1>
                <div class="dossier-tags">
                  <span class="squad-status ${W}">${z}</span>
                  <span class="pill">${l.members} в составе</span>
                  <a class="pill" href="/p?id=${l.owner_steam_id}">${o(l.owner_name??"владелец")}</a>
                  ${l.closed?'<span class="pill old">набор закрыт</span>':'<span class="pill now">набор открыт</span>'}
                </div>
              </div>
            </div>
          </header>
          <section class="hall-split">
            <div>
              <p class="eyebrow">Описание</p>
              <p class="hall-copy">${l.about?M(l.about):"Сквад ещё не заполнил описание."}</p>
            </div>
            <div>
              <p class="eyebrow">Критерии набора</p>
              <p class="hall-copy">${l.criteria?M(l.criteria):"Критерии не указаны."}</p>
            </div>
          </section>
          <div class="hall-actions">
            ${l.discord_url?`<a class="btn small" href="${o(l.discord_url)}">Discord сквада</a>`:""}
            ${v?'<span class="note">Вы в составе.</span>':P?'<span class="note">Заявка на рассмотрении.</span>':x?'<span class="note">Вы уже состоите в скваде.</span>':l.closed?'<span class="note">Набор закрыт.</span>':'<button class="btn small" id="join" type="button">Подать заявку</button>'}
          </div>
        </article>
        ${u.length&&!m?`<p class="note">VIP: ${u.length} ${V(u.length)}. ${o([...new Set(u.map(t=>g(t.until)))].length===1?`Оплачены до ${g(u[0].until)}`:"Сроки у слотов разные")}</p>`:""}
        ${m?(()=>{const t=r.promo,a=Number(t?.price)||600,e=Number(t?.days)||7,s=!!t?.until;return`<section class="promo-desk">
            <div class="hall-head"><h2>Баннер на главной</h2><p class="note">${a} очков казны · ${e} дней в ротации</p></div>
            <div class="promo-desk-row">
              <p class="note">${s?`Ваш баннер в ротации. Осталось: <b>${o(t?.remain||"—")}</b>`:"Сейчас баннера в ленте нет."}</p>
              <button class="btn small" type="button" id="promo-renew">${s?`Продлить за ${a} очков`:`Разместить за ${a} очков`}</button>
            </div>
            ${t?.image?`<img class="promo-preview" src="${o(t.image)}" alt="" />`:""}
          </section>`})():""}
        ${m&&q?(()=>{const t=[...new Set(u.map(c=>g(c.until)))],a=u.length?t.length===1?`Оплачены до ${t[0]}`:"Сроки у слотов разные":"Оплаченных слотов нет",e=j.filter(c=>!O.has(c.steam_id)&&!c.inactive),s=u.map(c=>{if(c.holder){const d=c.lockedUntil?` · смена с ${o(g(c.lockedUntil))}`:"",h=c.lockedUntil?'<span class="note">смена через 24ч</span>':`<button class="btn ghost small" type="button" data-clear-slot="${c.id}">Снять</button>`;return`<li><b>до ${o(g(c.until))}</b> · ${o(c.holderName||c.holder)}${d} ${h}</li>`}const i=e.map(d=>{const h=d.discord?"":" · роль после привязки Discord";return`<option value="${d.steam_id}" data-discord="${d.discord?"1":"0"}">${o(d.persona??d.steam_id)}${h}</option>`}).join("");return`<li class="clan-slot-row"><span class="clan-slot-meta"><b>до ${o(g(c.until))}</b> · свободен</span> <select data-slot-holder="${c.id}"><option value="">— участник —</option>${i}</select> <button class="btn small" type="button" data-assign="${c.id}">Выдать</button></li>`}).join(""),n=Number(q.price)||0;return`<section class="clan-desk">
            <div class="hall-head"><h2>Казна и VIP</h2><p class="note">Очки за квесты — в казну (слот за очки ниже). За рубли: <b>300 ₽</b> за слот, первая покупка от <b>10</b>, докупка от <b>1</b> — тикет «Клановый VIP» в Discord. Выдаёте сами; смена носителя — через 24 часа после выдачи.</p></div>
            <p class="clan-flash" id="clan-flash" hidden></p>
            <p class="clan-stats"><b>${Number(q.coins)||0}</b> очков в казне · <b>${u.length}</b> VIP ${V(u.length)} · ${o(a)}</p>
            <p class="note">VIP выдаётся участнику со статистикой на сайте. Резерв на сервере появляется и без Discord. Роль Спонсор — сразу, если Discord уже привязан, иначе после привязки в профиле.</p>
            ${n>0?`<button class="btn small" id="buy-slot" type="button">Купить слот · ${n} очков · ${Number(q.days)||0} дней</button>`:'<p class="note">Покупка слота за очки сейчас закрыта.</p>'}
            ${s?`<ul class="clan-slots">${s}</ul>`:""}
            ${w==="leader"?'<button class="btn ghost small" id="disband" type="button">Расформировать состав</button>':""}
          </section>`})():""}
        ${N?`<div class="hall-head"><h2>Заявки</h2><p class="note">${T.length}</p></div><div class="hall-roster">${N}</div>`:""}
        <div class="hall-head">
          <h2>Состав</h2>
          <p class="note">${(()=>{const t=j.length,a=t%10,e=t%100,s=a===1&&e!==11?"человек":a>=2&&a<=4&&(e<12||e>14)?"человека":"человек";return`${t} ${s}`})()} · <span id="on-server">смотрим сервер</span></p>
        </div>
        ${m?`<form id="add-mate" class="add-mate">
          <label class="add-mate-label" for="add-mate-ref">Добавить по Steam ID или ссылке</label>
          <div class="add-mate-row">
            <input id="add-mate-ref" name="ref" type="text" maxlength="200" placeholder="7656… / steamcommunity.com/… / ссылка профиля на сайте" autocomplete="off" />
            <button class="btn small" type="submit">В состав</button>
          </div>
          <p class="note">Без обновлённой статистики на сайте — серый значок «неактивен», VIP-слот такому игроку выдать нельзя.</p>
        </form>`:""}
        <div class="hall-roster">${B||"<p>В составе пока никого.</p>"}</div>
        ${H}
        <form id="report-form" class="report" hidden>
          <p>Жалоба на <strong id="report-who"></strong></p>
          <textarea id="report-note" maxlength="400" placeholder="Что человек сделал. Минимум 10 символов."></textarea>
          <button class="btn small" type="submit">Отправить</button>
        </form>
        <p class="note" id="squad-note"></p>
      `;const A=async()=>{const t=await fetch("/api/server").then(n=>n.ok?n.json():null).catch(()=>null),a=new Map;for(const n of t?.teams??[])for(const c of n.players??[])a.set(String(c.steamId),String(n.name||""));let e=0;document.querySelectorAll("[data-member]").forEach(n=>{const i=a.get(n.dataset.member??"")!==void 0;n.classList.toggle("live",i),i&&(e+=1);const d=n.querySelector("small"),h=n.dataset.label??"";d&&(d.textContent=i?`${h} · на сервере`:h)});const s=document.querySelector("#on-server");s&&(s.textContent=e?`${e} на сервере`:"на сервере никого")};A(),window.setInterval(()=>void A(),2e4),document.querySelector("#join")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note"),a=await fetch(`/api/squads/${p}/join`,{method:"POST"}),e=await a.json().catch(()=>({}));a.status===401&&(location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`),t.textContent=a.ok?"Заявка отправлена. Лидер сквада её примет или отклонит.":e.error==="closed"?"Набор закрыт.":e.error==="already"?"Вы уже состоите в скваде.":"Сейчас вступить не получилось.",a.ok&&location.reload()}),document.querySelectorAll("[data-decide]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note"),e=await fetch(`/api/squads/${p}/decide`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.decide,accept:t.dataset.accept==="1"})});if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?t.dataset.accept==="1"?"Игрок принят в состав.":"Заявка отклонена.":"Эта заявка уже решена.",e.ok&&location.reload()})}),document.querySelectorAll("[data-remove]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note");if(!window.confirm("Исключить этого игрока из сквада?"))return;const e=await fetch(`/api/squads/${p}/remove`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.remove})});if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?"Игрок исключён из состава.":"Этого игрока уже нет в составе.",e.ok&&location.reload()})});const C={poor:"В казне не хватает очков.",closed:"Покупка слота сейчас закрыта.",discord:"Роль в Discord появится после привязки. Резерв на сервере уже можно выдать.",held:"У этого игрока уже есть слот.",taken:"Этот слот уже выдан.",gone:"Слот или игрок уже изменились. Обновите страницу.",cooldown:"Смена носителя VIP доступна через 24 часа после выдачи.",inactive:"Сначала игрок должен обновить статистику на сайте. VIP таким не выдаём.",image:"Сначала загрузите баннер сквада или картинку на главной.",bad_request:"Не выбран участник или Steam ID битый."},I=(t,a=!1)=>{const e=document.querySelector("#clan-flash")||document.querySelector("#squad-note"),s=document.querySelector("#squad-note");e&&(e.hidden=!1,e.textContent=t,e.classList.toggle("ok",a),e.classList.toggle("bad",!a),e.scrollIntoView({behavior:"smooth",block:"center"})),s&&s!==e&&(s.textContent=t)};document.querySelector("#promo-renew")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note"),a=Number(r.promo?.price)||600;if(!window.confirm(`Списать ${a} очков казны за 7 дней баннера на главной?`))return;const e=await fetch("/api/squad-ads",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({squadId:Number(p)})}),s=await e.json().catch(()=>({}));if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}t.textContent=e.ok?`Баннер в ротации. Осталось ${s.remain||"7 дней"}.`:C[String(s.error)]||"Разместить баннер не получилось.",e.ok&&location.reload()}),document.querySelector("#add-mate")?.addEventListener("submit",async t=>{t.preventDefault();const a=document.querySelector("#squad-note"),s=document.querySelector("#add-mate-ref")?.value.trim()||"";if(!s){a.textContent="Вставьте Steam ID или ссылку на профиль.";return}const n=await fetch(`/api/squads/${p}/add`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({ref:s})}),c=await n.json().catch(()=>({}));if(n.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}const i={steam:"Не удалось распознать Steam ID или ссылку.",already:"Этот игрок уже в составе.",elsewhere:"Игрок уже состоит в другом скваде.",self:"Себя добавить нельзя.",gone:"Сквад недоступен."};a.textContent=n.ok?c.inactive?"Игрок добавлен. Статистики ещё нет — горит «неактивен», VIP пока недоступен.":"Игрок добавлен в состав.":i[String(c.error)]||"Добавить не получилось.",n.ok&&location.reload()}),document.querySelector("#buy-slot")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note"),a=Number(q?.price)||0;if(!window.confirm(`Купить слот за ${a} очков казны?`))return;const e=await fetch(`/api/squads/${p}/slots`,{method:"POST"}),s=await e.json().catch(()=>({}));if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}t.textContent=e.ok?"Слот куплен. Его можно выдать участнику.":C[String(s.error)]||"Купить слот не получилось.",e.ok&&location.reload()}),document.querySelectorAll("[data-assign]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector(`[data-slot-holder="${t.dataset.assign}"]`),e=a?.selectedOptions[0],s=e?.textContent?.trim()||"игрока";if(!a?.value){I("Выберите участника в списке.");return}const n=e?.dataset.discord!=="0",c=n?`Выдать VIP-слот игроку ${s}?

Резерв на сервере и роль Спонсор появятся в течение минуты.
Сменить носителя можно будет через 24 часа.`:`Выдать VIP-слот игроку ${s}?

Discord не привязан: резерв на сервере всё равно появится.
Роль Спонсор придёт, когда игрок привяжет Discord в профиле.
Сменить носителя можно будет через 24 часа.`;if(window.confirm(c)){t.disabled=!0,I("Выдаём слот…",!0);try{const i=await fetch(`/api/squads/${p}/slots/${t.dataset.assign}/assign`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:a.value})}),d=await i.json().catch(()=>({}));if(i.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}if(!i.ok){I(C[String(d.error)]||`Выдать слот не получилось (${i.status}).`),t.disabled=!1;return}I(n?"VIP выдан. Резерв и роль Спонсор появятся в течение минуты.":"VIP выдан. Резерв на сервере — в течение минуты. Роль в Discord — после привязки.",!0),location.reload()}catch{I("Сеть или сайт не ответили. Обновите страницу и попробуйте ещё раз."),t.disabled=!1}}})}),document.querySelectorAll("[data-clear-slot]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note");if(!window.confirm("Снять VIP с этого игрока? Слот снова станет свободным, резерв на сервере тоже снимется. Новый носитель — только через 24 часа после прошлой выдачи."))return;const e=await fetch(`/api/squads/${p}/slots/${t.dataset.clearSlot}/clear`,{method:"POST"}),s=await e.json().catch(()=>({}));if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?"VIP снят. Роль исчезнет в течение минуты, если другого срока нет.":C[String(s.error)]||"Снять слот не получилось.",e.ok&&location.reload()})}),document.querySelectorAll("[data-role]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note"),e=t.dataset.deputy==="1",s=await fetch(`/api/squads/${p}/role`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.role,deputy:e})});if(s.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=s.ok?e?"Заместитель назначен.":"Заместитель снят.":"Эту должность изменить не получилось.",s.ok&&location.reload()})}),document.querySelector("#disband")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note");if(!window.confirm("Расформировать состав? Сквад, казна и слоты удалятся. Выданный VIP снимется."))return;const a=await fetch(`/api/squads/${p}/disband`,{method:"POST"});if(a.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.ok?location.href="/squads":t.textContent="Расформировать состав может только лидер."});const _=document.querySelector("#report-form");let R="";document.querySelectorAll(".mate-report").forEach(t=>{t.addEventListener("click",()=>{R=t.dataset.steam??"";const a=document.querySelector("#report-who");a&&(a.textContent=t.dataset.name??""),_?.removeAttribute("hidden"),document.querySelector("#report-note")?.focus()})}),_?.addEventListener("submit",async t=>{t.preventDefault();const a=document.querySelector("#squad-note"),e=document.querySelector("#report-note")?.value.trim()??"";if(e.length<10){a.textContent="Нужно хотя бы 10 символов, что именно случилось.";return}const s=await fetch(`/api/squads/${p}/report`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:R,note:e})}),n=await s.json().catch(()=>({}));if(s.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=s.ok?"Жалоба отправлена. Её увидит администрация сайта.":n.error==="duplicate"?"На этого человека вы уже жаловались на этой неделе.":n.error==="self"?"На себя жалобу отправить нельзя.":"Нужно хотя бы 10 символов, что именно случилось.",s.ok&&_.setAttribute("hidden","")})}}
