const E=document.querySelector("#squad-page"),d=new URLSearchParams(location.search).get("id")??"",s=$=>$.replace(/[&<>"']/g,v=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[v]??v),F=$=>{const v=/(?:https?:\/\/|www\.)[^\s]+|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:ru|su|com|net|org|gg|io|me|tv|app|dev)(?:\/[^\s]*)?/gi;let l="",r=0;for(const k of $.matchAll(v)){const y=k.index??0;l+=s($.slice(r,y));const b=k[0],f=b.replace(/[.,!?;:)]+$/g,""),_=b.slice(f.length),j=/^https?:\/\//i.test(f)?f:`https://${f}`;let q=!1;try{const p=new URL(j);q=p.protocol==="http:"||p.protocol==="https:"}catch{q=!1}l+=q?`<a href="${s(j)}" target="_blank" rel="noopener noreferrer">${s(f)}</a>${s(_)}`:s(b),r=y+b.length}return l+s($.slice(r))};if(!/^\d+$/.test(d))E.innerHTML="<h1>Такой страницы нет</h1>";else{const[$,v]=await Promise.all([fetch(`/api/squads/${d}`),fetch("/api/me").then(l=>l.json()).catch(()=>({user:null}))]);if(!$.ok)E.innerHTML="<h1>Сквада нет</h1><p>Его не опубликовали или он ещё на проверке.</p>";else{const l=await $.json(),r=l.squad,k=l.members,y=l.seat,b=!!y&&String(y?.squad_id)===d,f=b&&y?.status==="member",_=b&&y?.status==="pending",j=y?.status==="member"&&!b,q=l.office==="leader"||l.office==="deputy"?l.office:"",p=!!q,T=v.user?.steam_id?String(v.user.steam_id):"",C=k.filter(t=>t.status==="member"),U=p?k.filter(t=>t.status==="pending"):[],N=t=>{if(!t)return"—";const a=new Date(t).getTime();if(!Number.isFinite(a))return"—";const e=864e5,o=c=>{const i=new Date(c+108e5);return Date.UTC(i.getUTCFullYear(),i.getUTCMonth(),i.getUTCDate())},n=Math.round((o(Date.now())-o(a))/e);return n<=0?"сегодня":n===1?"вчера":n<7?`${n} дн. назад`:new Intl.DateTimeFormat("ru-RU",{timeZone:"Europe/Moscow",day:"numeric",month:"short",year:"numeric"}).format(new Date(t))},B=t=>`
            <em class="mate-meta" title="${s(t.lastActiveAt||"")}">активность · ${s(N(t.lastActiveAt))}</em>
            <em class="mate-meta" title="${s(t.joinedAt||"")}">принят · ${s(N(t.joinedAt))}</em>`,O=(t,a,e="")=>`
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
        </a>`,I=l.activity,H=new Map(C.map(t=>[t.steam_id,t.persona??t.steam_id])),z=p&&I?`
        <section class="activity">
          <div class="hall-head">
            <h2>Активность</h2>
            <p class="note">Место в скваде за день, по времени на сервере</p>
          </div>
          ${(()=>{const t=I.days.map((e,o)=>{let n=0,c=0,i=0;for(const u of I.rows){const h=u.cells[o];h&&(n+=h.minutes,c+=h.kills,i+=1)}return{day:e,minutes:n,kills:c,people:i}}),a=Math.max(...t.map(e=>e.minutes),1);return`<div class="act-chart" role="img" aria-label="Минуты сквада на сервере по дням">${t.map(e=>`
              <div class="act-bar" tabindex="0">
                <div class="act-tip"><b>${s(e.day)}</b><span>${e.minutes} мин на сервере</span><span>${e.people} игроков · ${e.kills} убийств</span></div>
                <div class="act-fill" style="height:${e.minutes?Math.max(4,Math.round(e.minutes/a*100)):2}%"></div>
                <span class="act-day">${s(e.day.slice(-5))}</span>
              </div>`).join("")}</div>`})()}
          <div class="activity-scroll">
            <table>
              <thead><tr><th>Участник</th>${I.days.map(t=>`<th>${s(t)}</th>`).join("")}</tr></thead>
              <tbody>
                ${I.rows.map(t=>`<tr>
                  <td><a href="/p?id=${t.steamId}">${s(H.get(t.steamId)??t.steamId)}</a></td>
                  ${t.cells.map(a=>`<td>${a?`<b>${a.place}</b><small>${a.minutes} мин${a.kills?` · ${a.kills}`:""}</small>`:"—"}</td>`).join("")}
                </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>`:"",g=l.clan,S=Number(l.purse)||0,L=f&&r.status==="approved"?`<form id="fund-form" class="fund-form">
          <p class="note">Ваши очки: <b>${S}</b>. Перевод необратный: обратно на личный счёт они не возвращаются.</p>
          <div class="add-mate-row">
            <input id="fund-amount" type="number" min="1" max="${Math.max(S,1)}" step="1" inputmode="numeric" value="${S>0?Math.min(100,S):""}" placeholder="Сколько очков" ${S>0?"":"disabled"} />
            <button class="btn small" type="submit" ${S>0?"":"disabled"}>В казну</button>
          </div>
        </form>`:"",m=g?.slots??[],V=new Map(m.filter(t=>t.holder).map(t=>[t.holder,t.until])),w=t=>new Intl.DateTimeFormat("ru-RU",{timeZone:"Europe/Moscow",day:"numeric",month:"long",year:"numeric"}).format(new Date(t)),M=t=>{const a=t%10,e=t%100;return a===1&&e!==11?"слот":a>=2&&a<=4&&(e<12||e>14)?"слота":"слотов"},W=C.map(t=>{const a=V.get(t.steam_id),e=`${t.role==="leader"?"лидер":t.role==="deputy"?"заместитель":"в составе"}${a?` · VIP до ${w(a)}`:""}${t.inactive?" · без статистики":""}`,o=p&&t.role!=="leader"&&t.steam_id!==T?`<button class="btn ghost small" type="button" data-role="${t.steam_id}" data-deputy="${t.role==="deputy"?"0":"1"}">${t.role==="deputy"?"Снять заместителя":"Сделать заместителем"}</button><button class="btn ghost small" type="button" data-remove="${t.steam_id}">Исключить</button>`:"";return`
        <article class="mate${t.role==="leader"?" lead":t.role==="deputy"?" deputy":""}${t.inactive?" idle":""}" data-member="${t.steam_id}" data-label="${s(e)}">
          ${O(t,e,B(t))}
          ${t.steam_id===T?"":`<span class="mate-actions"><button class="mate-report" type="button" data-steam="${t.steam_id}" data-name="${s(t.persona??t.steam_id)}">Репорт</button>${o}</span>`}
        </article>`}).join(""),R=U.map(t=>`
        <article class="mate wait">
          ${O(t,"заявка")}
          <span class="mate-actions">
            <button class="btn small" type="button" data-decide="${t.steam_id}" data-accept="1">Принять</button>
            <button class="btn ghost small" type="button" data-decide="${t.steam_id}" data-accept="0">Отклонить</button>
          </span>
        </article>`).join(""),Z=r.status==="approved"?"Одобрено":r.status==="rejected"?"Отклонён":"На модерации",Y=r.status==="approved"?"approved":r.status==="rejected"?"rejected":"pending";E.innerHTML=`
        <p class="eyebrow"><a href="/squads">Сквады</a></p>
        <article class="hall${r.banner?" has-banner":""}">
          <header class="hall-hero">
            <div class="hall-banner${r.banner?"":" plain"}"${r.banner?` style="background-image:url('${s(r.banner)}')"`:""}></div>
            <div class="hall-id">
              <div class="hall-mark">${r.logo?`<img src="${s(r.logo)}" alt="" />`:s(r.tag)}</div>
              <div>
                <h1>[${s(r.tag)}] ${s(r.name)}</h1>
                <div class="dossier-tags">
                  <span class="squad-status ${Y}">${Z}</span>
                  <span class="pill">${r.members} в составе</span>
                  <a class="pill" href="/p?id=${r.owner_steam_id}">${s(r.owner_name??"владелец")}</a>
                  ${r.closed?'<span class="pill old">набор закрыт</span>':'<span class="pill now">набор открыт</span>'}
                </div>
              </div>
            </div>
          </header>
          <section class="hall-split">
            <div>
              <p class="eyebrow">Описание</p>
              <p class="hall-copy">${r.about?F(r.about):"Сквад ещё не заполнил описание."}</p>
            </div>
            <div>
              <p class="eyebrow">Критерии набора</p>
              <p class="hall-copy">${r.criteria?F(r.criteria):"Критерии не указаны."}</p>
            </div>
          </section>
          <div class="hall-actions">
            ${r.discord_url?`<a class="btn small" href="${s(r.discord_url)}">Discord сквада</a>`:""}
            ${f?'<span class="note">Вы в составе.</span>':_?'<span class="note">Заявка на рассмотрении.</span>':j?'<span class="note">Вы уже состоите в скваде.</span>':r.closed?'<span class="note">Набор закрыт.</span>':'<button class="btn small" id="join" type="button">Подать заявку</button>'}
          </div>
        </article>
        ${m.length&&!p?`<p class="note">VIP: ${m.length} ${M(m.length)}. ${s([...new Set(m.map(t=>w(t.until)))].length===1?`Оплачены до ${w(m[0].until)}`:"Сроки у слотов разные")}</p>`:""}
        ${f&&r.status==="approved"&&!p?`<section class="clan-desk">
          <div class="hall-head"><h2>Казна</h2><p class="note">Личные очки списываются у вас и приходят в казну. Ими лидер покупает VIP-слоты.</p></div>
          <p class="clan-stats"><b>${Number(g?.coins)||0}</b> очков в казне</p>
          ${L}
        </section>`:""}
        ${p?(()=>{const t=l.promo,a=Number(t?.price)||600,e=Number(t?.days)||7,o=!!t?.until;return`<section class="promo-desk">
            <div class="hall-head"><h2>Баннер на главной</h2><p class="note">${a} очков казны · ${e} дней в ротации</p></div>
            <div class="promo-desk-row">
              <p class="note">${o?`Ваш баннер в ротации. Осталось: <b>${s(t?.remain||"—")}</b>`:"Сейчас баннера в ленте нет."}</p>
              <button class="btn small" type="button" id="promo-renew">${o?`Продлить за ${a} очков`:`Разместить за ${a} очков`}</button>
            </div>
            ${t?.image?`<img class="promo-preview" src="${s(t.image)}" alt="" />`:""}
          </section>`})():""}
        ${p&&g?(()=>{const t=[...new Set(m.map(c=>w(c.until)))],a=m.length?t.length===1?`Оплачены до ${t[0]}`:"Сроки у слотов разные":"Оплаченных слотов нет",e=C.filter(c=>!V.has(c.steam_id)&&!c.inactive),o=m.map(c=>{if(c.holder){const u=c.lockedUntil?` · смена с ${s(w(c.lockedUntil))}`:"",h=c.lockedUntil?'<span class="note">смена через 24ч</span>':`<button class="btn ghost small" type="button" data-clear-slot="${c.id}">Снять</button>`;return`<li><b>до ${s(w(c.until))}</b> · ${s(c.holderName||c.holder)}${u} ${h}</li>`}const i=e.map(u=>{const h=u.discord?"":" · роль после привязки Discord";return`<option value="${u.steam_id}" data-discord="${u.discord?"1":"0"}">${s(u.persona??u.steam_id)}${h}</option>`}).join("");return`<li class="clan-slot-row"><span class="clan-slot-meta"><b>до ${s(w(c.until))}</b> · свободен</span> <select data-slot-holder="${c.id}"><option value="">— участник —</option>${i}</select> <button class="btn small" type="button" data-assign="${c.id}">Выдать</button></li>`}).join(""),n=Number(g.price)||0;return`<section class="clan-desk">
            <div class="hall-head"><h2>Казна и VIP</h2><p class="note">Казна растёт только взносами состава. Слот покупается из этих очков. Выдаёте сами; смена носителя — через 24 часа. <a href="https://discord.gg/fob" target="_blank" rel="noopener">Тикет «Клановый VIP»</a> — если платите рублями.</p></div>
            <p class="clan-flash" id="clan-flash" hidden></p>
            <p class="clan-stats"><b>${Number(g.coins)||0}</b> очков в казне · <b>${m.length}</b> VIP ${M(m.length)} · ${s(a)}</p>
            ${L}
            <p class="note">VIP выдаётся участнику со статистикой на сайте. Резерв на сервере появляется и без Discord. Роль Спонсор — сразу, если Discord уже привязан, иначе после привязки в профиле.</p>
            ${n>0?`<button class="btn small" id="buy-slot" type="button">Купить слот · ${n} очков · ${Number(g.days)||0} дней</button>`:'<p class="note">Покупка слота за очки сейчас закрыта.</p>'}
            ${o?`<ul class="clan-slots">${o}</ul>`:""}
            ${q==="leader"?'<button class="btn ghost small" id="disband" type="button">Расформировать состав</button>':""}
          </section>`})():""}
        ${R?`<div class="hall-head"><h2>Заявки</h2><p class="note">${U.length}</p></div><div class="hall-roster">${R}</div>`:""}
        <div class="hall-head">
          <h2>Состав</h2>
          <p class="note">${(()=>{const t=C.length,a=t%10,e=t%100,o=a===1&&e!==11?"человек":a>=2&&a<=4&&(e<12||e>14)?"человека":"человек";return`${t} ${o}`})()} · <span id="on-server">смотрим сервер</span></p>
        </div>
        ${p?`<form id="add-mate" class="add-mate">
          <label class="add-mate-label" for="add-mate-ref">Добавить по Steam ID или ссылке</label>
          <div class="add-mate-row">
            <input id="add-mate-ref" name="ref" type="text" maxlength="200" placeholder="7656… / steamcommunity.com/… / ссылка профиля на сайте" autocomplete="off" />
            <button class="btn small" type="submit">В состав</button>
          </div>
          <p class="note">Без обновлённой статистики на сайте — серый значок «неактивен», VIP-слот такому игроку выдать нельзя.</p>
        </form>`:""}
        <div class="hall-roster">${W||"<p>В составе пока никого.</p>"}</div>
        ${z}
        <form id="report-form" class="report" hidden>
          <p>Жалоба на <strong id="report-who"></strong></p>
          <textarea id="report-note" maxlength="400" placeholder="Что человек сделал. Минимум 10 символов."></textarea>
          <button class="btn small" type="submit">Отправить</button>
        </form>
        <p class="note" id="squad-note"></p>
      `;const A=async()=>{const t=await fetch("/api/server").then(n=>n.ok?n.json():null).catch(()=>null),a=new Map;for(const n of t?.teams??[])for(const c of n.players??[])a.set(String(c.steamId),String(n.name||""));let e=0;document.querySelectorAll("[data-member]").forEach(n=>{const i=a.get(n.dataset.member??"")!==void 0;n.classList.toggle("live",i),i&&(e+=1);const u=n.querySelector("small"),h=n.dataset.label??"";u&&(u.textContent=i?`${h} · на сервере`:h)});const o=document.querySelector("#on-server");o&&(o.textContent=e?`${e} на сервере`:"на сервере никого")};A(),window.setInterval(()=>void A(),2e4),document.querySelector("#join")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note"),a=await fetch(`/api/squads/${d}/join`,{method:"POST"}),e=await a.json().catch(()=>({}));a.status===401&&(location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`),t.textContent=a.ok?"Заявка отправлена. Лидер сквада её примет или отклонит.":e.error==="closed"?"Набор закрыт.":e.error==="already"?"Вы уже состоите в скваде.":"Сейчас вступить не получилось.",a.ok&&location.reload()}),document.querySelectorAll("[data-decide]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note"),e=await fetch(`/api/squads/${d}/decide`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.decide,accept:t.dataset.accept==="1"})});if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?t.dataset.accept==="1"?"Игрок принят в состав.":"Заявка отклонена.":"Эта заявка уже решена.",e.ok&&location.reload()})}),document.querySelectorAll("[data-remove]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note");if(!window.confirm("Исключить этого игрока из сквада?"))return;const e=await fetch(`/api/squads/${d}/remove`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.remove})});if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?"Игрок исключён из состава.":"Этого игрока уже нет в составе.",e.ok&&location.reload()})});const P={poor:"В казне не хватает очков.",closed:"Покупка слота сейчас закрыта.",discord:"Роль в Discord появится после привязки. Резерв на сервере уже можно выдать.",held:"У этого игрока уже есть слот.",taken:"Этот слот уже выдан.",gone:"Слот или игрок уже изменились. Обновите страницу.",cooldown:"Смена носителя VIP доступна через 24 часа после выдачи.",inactive:"Сначала игрок должен обновить статистику на сайте. VIP таким не выдаём.",image:"Сначала загрузите баннер сквада или картинку на главной.",bad_request:"Не выбран участник или Steam ID битый."},x=(t,a=!1)=>{const e=document.querySelector("#clan-flash")||document.querySelector("#squad-note"),o=document.querySelector("#squad-note");e&&(e.hidden=!1,e.textContent=t,e.classList.toggle("ok",a),e.classList.toggle("bad",!a),e.scrollIntoView({behavior:"smooth",block:"center"})),o&&o!==e&&(o.textContent=t)};document.querySelector("#promo-renew")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note"),a=Number(l.promo?.price)||600;if(!window.confirm(`Списать ${a} очков казны за 7 дней баннера на главной?`))return;const e=JSON.stringify({squadId:Number(d)});let o=await fetch("/api/squad-promos",{method:"POST",headers:{"content-type":"application/json"},body:e});o.status===404&&(o=await fetch("/api/squad-ads",{method:"POST",headers:{"content-type":"application/json"},body:e}));const n=await o.json().catch(()=>({}));if(o.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}t.textContent=o.ok?`Баннер в ротации. Осталось ${n.remain||"7 дней"}.`:P[String(n.error)]||"Разместить баннер не получилось.",o.ok&&location.reload()}),document.querySelector("#add-mate")?.addEventListener("submit",async t=>{t.preventDefault();const a=document.querySelector("#squad-note"),o=document.querySelector("#add-mate-ref")?.value.trim()||"";if(!o){a.textContent="Вставьте Steam ID или ссылку на профиль.";return}const n=await fetch(`/api/squads/${d}/add`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({ref:o})}),c=await n.json().catch(()=>({}));if(n.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}const i={steam:"Не удалось распознать Steam ID или ссылку.",already:"Этот игрок уже в составе.",elsewhere:"Игрок уже состоит в другом скваде.",self:"Себя добавить нельзя.",gone:"Сквад недоступен."};a.textContent=n.ok?c.inactive?"Игрок добавлен. Статистики ещё нет — горит «неактивен», VIP пока недоступен.":"Игрок добавлен в состав.":i[String(c.error)]||"Добавить не получилось.",n.ok&&location.reload()}),document.querySelector("#fund-form")?.addEventListener("submit",async t=>{t.preventDefault();const a=document.querySelector("#squad-note"),e=document.querySelector("#fund-amount"),o=Math.floor(Number(e?.value));if(!Number.isInteger(o)||o<1){a.textContent="Укажите целое число очков.";return}if(!window.confirm(`Перевести ${o} личных очков в казну сквада?`))return;const n=await fetch(`/api/squads/${d}/fund`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({amount:o})}),c=await n.json().catch(()=>({}));if(n.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}const i={poor:"Личных очков не хватает.",bad_request:"Укажите от 1 до 1 000 000 очков.",forbidden:"Пополнить казну может участник этого сквада."};a.textContent=n.ok?`В казну ушло ${o}. Осталось личных очков: ${Number(c.purse)||0}.`:i[String(c.error)]||"Перевести очки не получилось.",n.ok&&location.reload()}),document.querySelector("#buy-slot")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note"),a=Number(g?.price)||0;if(!window.confirm(`Купить слот за ${a} очков казны?`))return;const e=await fetch(`/api/squads/${d}/slots`,{method:"POST"}),o=await e.json().catch(()=>({}));if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}t.textContent=e.ok?"Слот куплен. Его можно выдать участнику.":P[String(o.error)]||"Купить слот не получилось.",e.ok&&location.reload()}),document.querySelectorAll("[data-assign]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector(`[data-slot-holder="${t.dataset.assign}"]`),e=a?.selectedOptions[0],o=e?.textContent?.trim()||"игрока";if(!a?.value){x("Выберите участника в списке.");return}const n=e?.dataset.discord!=="0",c=n?`Выдать VIP-слот игроку ${o}?

Резерв на сервере и роль Спонсор появятся в течение минуты.
Сменить носителя можно будет через 24 часа.`:`Выдать VIP-слот игроку ${o}?

Discord не привязан: резерв на сервере всё равно появится.
Роль Спонсор придёт, когда игрок привяжет Discord в профиле.
Сменить носителя можно будет через 24 часа.`;if(window.confirm(c)){t.disabled=!0,x("Выдаём слот…",!0);try{const i=await fetch(`/api/squads/${d}/slots/${t.dataset.assign}/assign`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:a.value})}),u=await i.json().catch(()=>({}));if(i.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}if(!i.ok){x(P[String(u.error)]||`Выдать слот не получилось (${i.status}).`),t.disabled=!1;return}x(n?"VIP выдан. Резерв и роль Спонсор появятся в течение минуты.":"VIP выдан. Резерв на сервере — в течение минуты. Роль в Discord — после привязки.",!0),location.reload()}catch{x("Сеть или сайт не ответили. Обновите страницу и попробуйте ещё раз."),t.disabled=!1}}})}),document.querySelectorAll("[data-clear-slot]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note");if(!window.confirm("Снять VIP с этого игрока? Слот снова станет свободным, резерв на сервере тоже снимется. Новый носитель — только через 24 часа после прошлой выдачи."))return;const e=await fetch(`/api/squads/${d}/slots/${t.dataset.clearSlot}/clear`,{method:"POST"}),o=await e.json().catch(()=>({}));if(e.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=e.ok?"VIP снят. Роль исчезнет в течение минуты, если другого срока нет.":P[String(o.error)]||"Снять слот не получилось.",e.ok&&location.reload()})}),document.querySelectorAll("[data-role]").forEach(t=>{t.addEventListener("click",async()=>{const a=document.querySelector("#squad-note"),e=t.dataset.deputy==="1",o=await fetch(`/api/squads/${d}/role`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:t.dataset.role,deputy:e})});if(o.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=o.ok?e?"Заместитель назначен.":"Заместитель снят.":"Эту должность изменить не получилось.",o.ok&&location.reload()})}),document.querySelector("#disband")?.addEventListener("click",async()=>{const t=document.querySelector("#squad-note");if(!window.confirm("Расформировать состав? Сквад, казна и слоты удалятся. Выданный VIP снимется."))return;const a=await fetch(`/api/squads/${d}/disband`,{method:"POST"});if(a.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.ok?location.href="/squads":t.textContent="Расформировать состав может только лидер."});const D=document.querySelector("#report-form");let J="";document.querySelectorAll(".mate-report").forEach(t=>{t.addEventListener("click",()=>{J=t.dataset.steam??"";const a=document.querySelector("#report-who");a&&(a.textContent=t.dataset.name??""),D?.removeAttribute("hidden"),document.querySelector("#report-note")?.focus()})}),D?.addEventListener("submit",async t=>{t.preventDefault();const a=document.querySelector("#squad-note"),e=document.querySelector("#report-note")?.value.trim()??"";if(e.length<10){a.textContent="Нужно хотя бы 10 символов, что именно случилось.";return}const o=await fetch(`/api/squads/${d}/report`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({steamId:J,note:e})}),n=await o.json().catch(()=>({}));if(o.status===401){location.href=`/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}`;return}a.textContent=o.ok?"Жалоба отправлена. Её увидит администрация сайта.":n.error==="duplicate"?"На этого человека вы уже жаловались на этой неделе.":n.error==="self"?"На себя жалобу отправить нельзя.":"Нужно хотя бы 10 символов, что именно случилось.",o.ok&&D.setAttribute("hidden","")})}}
