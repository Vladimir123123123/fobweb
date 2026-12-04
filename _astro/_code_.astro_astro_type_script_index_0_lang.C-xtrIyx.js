const s=document.querySelector("#gate"),F=new URLSearchParams(location.search).get("invite");let L;try{L=await fetch("/api/admin/session")}catch{L=new Response(null,{status:404})}L.status===404&&F&&(s.innerHTML=`<h1>Подтверждение Steam</h1><p>Ссылка одноразовая. После входа через Steam она погаснет, а доступ останется на вашем SteamID.</p><a class="btn" href="/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}">Подтвердить Steam</a>`,(await fetch("/api/me").then($=>$.json()).catch(()=>null))?.user&&((await fetch("/api/admin/invites/redeem",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token:F})})).ok?location.href=location.pathname:s.innerHTML="<h1>Такой страницы нет</h1><p>Проверьте адрес.</p>"));if(L.ok){const r=await fetch("/api/admin/overview").then(e=>e.json()),$=e=>r.sync.find(t=>t.status===e)?.count??0,o=e=>e.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]??t),_=(r.assets??[]).length+(r.reports??[]).length+r.squads.filter(e=>e.status!=="approved"&&e.status!=="rejected").length,R=e=>`<div class="desk-meter">${e.map(t=>`<p><span>${o(t.label)}</span><b>${t.count}</b></p>`).join("")||"<p><span>Пока пусто</span><b>0</b></p>"}</div>`,k=e=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${e}</svg>`,S={users:k('<circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.2 2.7-5.500 6-5.500s6 2.300 6 5.500"/><circle cx="17" cy="9" r="2.400"/><path d="M17 14c2.400 0 4 1.700 4 4.500"/>'),eye:k('<path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'),chat:k('<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8.500 10h7"/>'),link:k('<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>')},Z=e=>{if(!e.length)return'<p class="note">Просмотров за две недели пока нет.</p>';const t=Math.max(...e.map(a=>a.count),1),i=e.map((a,c)=>{const l=e.length===1?50:c/(e.length-1)*100,u=100-Math.max(4,Math.round(a.count/t*92));return`${l},${u}`});return`<div class="activity-chart area-chart">
        <svg class="area-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffc107" stop-opacity="0.45"/><stop offset="100%" stop-color="#ffc107" stop-opacity="0"/></linearGradient></defs>
          <polygon points="${`0,100 ${i.join(" ")} 100,100`}" fill="url(#areaFill)"/>
          <polyline points="${i.join(" ")}" fill="none" stroke="#ffc107" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
        </svg>
        <div class="bars" role="img" aria-label="Просмотры по дням">${e.map(a=>`<div class="bar" title="${o(a.day)}: ${a.count}"><span class="bar-value">${a.count}</span><div class="bar-track"><div class="bar-fill" style="height:${Math.max(3,Math.round(a.count/t*100))}%"></div></div><span class="bar-day">${o(a.day.slice(5).split("-").reverse().join("."))}</span></div>`).join("")}</div>
      </div>`},Q=(e,t)=>{const i=Math.max(...e.map(c=>c.count),1),n=e.map(c=>`<span style="--w:${1+Math.round(c.count/i*4)}">${o(`${c.query||"без текста"}`)}<sup>${c.count}</sup></span>`),a=t.map(c=>`<span style="--w:0;opacity:.7">${o(c)}</span>`);return`<div class="tag-cloud">${[...n,...a].join("")||"<span>Пока пусто</span>"}</div>`};s.innerHTML=`
      <h1>Сводка</h1>
      <nav class="desk-nav" id="desk-nav">
        <button type="button" data-desk="home" class="on">Сводка</button>
        <button type="button" data-desk="clanvip">VIP слоты</button>
        <button type="button" data-desk="guides">Гайды</button>
        <button type="button" data-desk="players">Игроки</button>
        <button type="button" data-desk="squads">Сквады${_?` ${_}`:""}</button>
        <button type="button" data-desk="builds">Сборки</button>
        <button type="button" data-desk="quests">Квесты</button>
        <button type="button" data-desk="shop">Магазин</button>
        <button type="button" data-desk="balance">Баланс</button>
        <button type="button" data-desk="access">Доступ</button>
      </nav>
      <section class="desk" data-desk="home">
        <div class="stats">
          <div class="stat"><span class="stat-icon">${S.users}</span><b>${r.liveCis}</b><span>Живые профили СНГ, 7 дней</span></div>
          <div class="stat"><span class="stat-icon">${S.eye}</span><b>${r.views7d}</b><span>Просмотры, 7 дней</span></div>
          <div class="stat"><span class="stat-icon">${S.chat}</span><b>${r.discordClicks7d}</b><span>Клики в Discord, 7 дней</span></div>
          <div class="stat"><span class="stat-icon">${S.link}</span><b>${r.shares7d}</b><span>Ссылки сборок, 7 дней</span></div>
        </div>
        <p class="note">Входы за 7 дней: ${r.logins7d}. Клики по баннерам сквадов: ${r.squadBannerClicks7d??0}. Сессии синка: живые ${$("active")}, погасшие ${$("expired")}.</p>
        <h2>Откуда пришли</h2>
        ${R(r.sources.map(e=>({label:e.source,count:e.count})))}
        <h2>По дням</h2>
        ${Z(r.days)}
        <h2>Поисковые запросы</h2>
        <p class="note">Крупнее — чаще. Серые — формулировки, под которые подписаны страницы. Яркие — слова, которые поисковик передал вместе с переходом. Google часто их не отдаёт.</p>
        ${Q(r.searchHits??[],r.searchTags??[])}
      </section>
      <section class="desk" data-desk="clanvip" hidden>
        <h2>Квота VIP-слотов клану</h2>
        <p class="note">Выдаёте свободные слоты на N дней. Лидер и зам сами назначают, кому выдать. За рубли: 300 ₽/слот, первая покупка от 10, докупка от 1 — через Discord.</p>
        <form id="clan-slot-form" class="guide-form">
          <div class="desk-split">
            <label>Тег сквада
              <select id="clan-slot-tag" required>
                <option value="">Выберите</option>
                ${r.squads.filter(e=>e.status==="approved").map(e=>`<option value="${o(e.tag)}">[${o(e.tag)}] ${o(e.name)}</option>`).join("")}
              </select>
            </label>
            <label>Слотов<input id="clan-slot-count" type="number" min="1" max="100" value="10" required></label>
            <label>Дней<input id="clan-slot-days" type="number" min="1" max="366" value="30" required></label>
          </div>
          <button class="btn" type="submit">Выдать квоту</button>
          <p id="clan-slot-note" class="note"></p>
        </form>
      </section>
      <section class="desk" data-desk="guides" hidden>
        <h2>Гайды</h2>
        <p class="note">Пустая строка начинает абзац. Строка с «- » — пункт списка. **так** выделяет слово. Ссылка необязательна: страница сайта вроде /ratings или адрес https://…</p>
        <form id="guide-form" class="guide-form">
          <div class="desk-split">
            <label>Рубрика<input id="guide-rubric" maxlength="40" placeholder="Steam"></label>
            <label>Порядок<input id="guide-sort" type="number" min="0" max="9999" value="0"></label>
          </div>
          <label>Заголовок<input id="guide-title" maxlength="120" required></label>
          <label>Текст<textarea id="guide-body" maxlength="8000" required></textarea></label>
          <label>Ссылка<input id="guide-href" maxlength="200" placeholder="/ratings"></label>
          <label class="check"><input id="guide-hidden" type="checkbox"> Скрыть с сайта</label>
          <div class="row">
            <button class="btn" id="guide-save" type="submit">Добавить</button>
            <button class="btn ghost" id="guide-cancel" type="button" hidden>Отмена</button>
          </div>
          <p id="guide-note" class="note"></p>
        </form>
        <div class="desk-list" id="guide-list"></div>
      </section>
      <section class="desk" data-desk="players" hidden>
        <h2>Игроки в топе</h2>
        <p class="note">По умолчанию все в рейтинге. Здесь можно скрыть или вернуть вручную.</p>
        <div class="desk-list" id="players">
          ${r.players.map(e=>{const t=!!e.hide_leaderboard||e.cis_opt_in===!1;return`<div class="desk-row"><a class="grow" href="/p?id=${e.steam_id}">${e.persona??e.steam_id}</a><span class="desk-state">${t?"скрыт":"в топе"}</span><button class="btn ghost small" data-hide="${e.steam_id}" data-on="${t?"1":"0"}" type="button">${t?"Показать в топе":"Скрыть из топа"}</button></div>`}).join("")}
        </div>
      </section>
      <section class="desk" data-desk="squads" hidden>
        <h2>Картинки сквадов</h2>
        <div class="desk-cards" id="assets">${(r.assets??[]).map(e=>`<article class="panel"><img class="${e.kind==="logo"?"asset-preview logo":"asset-preview"}" src="/api/media/${o(e.path)}" alt="" /><p>[${o(e.tag)}] ${o(e.name)} · ${e.kind==="logo"?"логотип":"баннер"}</p>${e.discord_url?`<p>${o(e.discord_url)}</p>`:""}<button class="btn small" data-asset="${e.id}" data-accept="1" type="button">Одобрить</button> <button class="btn ghost small" data-asset="${e.id}" data-accept="0" type="button">Отклонить</button></article>`).join("")||"<p>Новых картинок нет.</p>"}</div>
        <h2>Жалобы на участников</h2>
        <div class="desk-list" id="reports">${(r.reports??[]).map(e=>`<div class="desk-row"><p class="grow">[${o(e.tag)}] ${o(e.name)} · на <a href="/p?id=${e.target_steam_id}">${o(e.target_name??e.target_steam_id)}</a> · от ${o(e.reporter_name??"игрока")}<br>${o(e.note)}</p><button class="btn ghost small" data-report="${e.id}" type="button">Закрыть</button></div>`).join("")||"<p>Открытых жалоб нет.</p>"}</div>
        <h2>Сквады</h2>
        <div class="desk-list" id="squads">${r.squads.map(e=>`<div class="desk-row"><p class="grow">[${o(e.tag)}] ${o(e.name)} · ${o(e.persona??"")}</p><span class="desk-state">${e.status==="approved"?"в списке":e.status==="rejected"?"отклонён":"ждёт проверки"}</span>${e.status==="approved"?`<button class="btn ghost small" data-review="${e.id}" data-accept="0" type="button">Убрать из списка</button>`:`<button class="btn small" data-review="${e.id}" data-accept="1" type="button">Одобрить сквад</button>`}${e.closed?'<span class="desk-state">набор закрыт</span>':`<button class="btn ghost small" data-close="${e.id}" type="button">Закрыть набор</button>`}${e.has_banner?`<button class="btn ghost small" data-clear="${e.id}" data-kind="banner" type="button">Снять баннер</button>`:""}${e.has_logo?`<button class="btn ghost small" data-clear="${e.id}" data-kind="logo" type="button">Скрыть логотип</button>`:""}</div>`).join("")}</div>
      </section>
      <section class="desk" data-desk="builds" hidden>
        <h2>Сборки</h2>
        <div class="desk-list" id="builds">${(r.builds??[]).map(e=>`<div class="desk-row"><p class="grow"><a href="/b?id=${e.id}">${o(e.title)}</a> · сезон ${o(String(e.season))} · ${o(e.persona??"")}</p>${e.hidden?`<button class="btn ghost small" data-build="${e.id}" data-on="1" type="button">Вернуть</button>`:`<button class="btn ghost small" data-build="${e.id}" data-on="0" type="button">Скрыть</button>`}</div>`).join("")||"<p>Сборок нет.</p>"}</div>
      </section>
      <section class="desk" data-desk="quests" hidden>
        <h2>Квесты</h2>
        <p class="note">Игроки запускают их на <a href="/quests">/quests</a> после входа через Steam. Считаются чужие убийства после кнопки «Начать»: свои и самоубийства не входят. Опыт и очки — сообщества, не карьера в игре. 50 опыта поднимают уровень на 1, потолок 600.</p>
        <div class="row">
          <button class="btn ghost" id="quest-templates" type="button">Шаблоны</button>
          <button class="btn" id="quest-new" type="button">Новый квест</button>
        </div>
        <div id="quest-template-list" class="quest-templates" hidden></div>
        <form id="quest-form" class="guide-form" hidden>
          <div class="desk-split">
            <label>Заголовок<input id="quest-title" maxlength="120" required></label>
            <label>Убийства<input id="quest-kills" type="number" min="1" max="500" value="10" required></label>
          </div>
          <div class="desk-split">
            <label>Сложность<select id="quest-difficulty"><option value="easy">Легкая</option><option value="mid" selected>Средняя</option><option value="hard">Сложная</option></select></label>
            <label>Повтор<select id="quest-repeat"><option value="once">Раз в 24 часа</option><option value="weekly">Еженедельно</option><option value="monthly">Ежемесячно</option></select></label>
          </div>
          <label>Описание для игроков<textarea id="quest-body" maxlength="500" required></textarea></label>
          <div class="desk-split">
            <label>Опыт<input id="quest-xp" type="number" min="0" max="2000" value="100"></label>
            <label>Очки<input id="quest-coins" type="number" min="0" max="5000" value="40"></label>
          </div>
          <div class="desk-split">
            <label>Не ближе, м<input id="quest-min" type="number" min="0" max="2000" value="0"></label>
            <label>Не дальше, м<input id="quest-max" type="number" min="0" max="2000" value="0"></label>
          </div>
          <label>Оружие, слова через запятую<input id="quest-weapon" maxlength="120" placeholder="пусто — любое"></label>
          <label class="check"><input id="quest-head" type="checkbox"> Только в голову</label>
          <div class="desk-split">
            <label>Начало<input id="quest-start" type="datetime-local"></label>
            <label>Конец<input id="quest-end" type="datetime-local"></label>
          </div>
          <div class="row">
            <button class="btn" id="quest-live" type="submit">Сохранить и запустить</button>
            <button class="btn ghost" id="quest-draft" type="button">Сохранить черновик</button>
            <button class="btn ghost" id="quest-cancel" type="button">Отмена</button>
          </div>
          <p id="quest-note" class="note"></p>
        </form>
        <div class="quest-table" id="quest-admin"></div>
      </section>
      <section class="desk" data-desk="shop" hidden>
        <h2>Магазин</h2>
        <p class="note">Очки берутся из квестов и из сида: игрок на сервере, пока онлайн ниже порога. Минута даёт очки, день ограничен, чтобы простой сид не обгонял оплату. Кнопка «Обновить статистику» даёт 10 очков раз в московские сутки. Квест, сид и обновление статистики пишут только личный счёт. В казну очки попадают взносом со страницы сквада. Клановый слот не продаётся игроку: его цену и срок берёт казна. Скрытый клановый товар отключает покупку слота. VIP за очки даёт роль Ветеран и просит привязанный Discord. Клановый слот пишет резерв на сервер по Steam сразу; роль Спонсор бот выдаёт, когда Discord привязан.</p>
        <form id="shop-settings" class="guide-form">
          <div class="desk-split">
            <label>Очков за минуту сида<input id="seed-coins" type="number" min="0" max="100" required></label>
            <label>Потолок в день<input id="seed-cap" type="number" min="0" max="100000" required></label>
          </div>
          <label>Сид, пока на сервере меньше<input id="seed-below" type="number" min="1" max="200" required></label>
          <button class="btn" type="submit">Сохранить сид</button>
          <p id="shop-settings-note" class="note"></p>
        </form>
        <h2>Товар</h2>
        <form id="shop-form" class="guide-form">
          <label>Название<input id="shop-title" maxlength="80" required></label>
          <label>Текст<textarea id="shop-body" maxlength="300"></textarea></label>
          <div class="desk-split">
            <label>Цена, очки<input id="shop-price" type="number" min="1" max="1000000" required></label>
            <label>Дней роли<input id="shop-days" type="number" min="0" max="366" value="30"></label>
          </div>
          <label>Что выдаёт<select id="shop-kind"><option value="vip">VIP, роль Спонсор</option><option value="clanvip">Клановый слот, покупает казна сквада</option><option value="note">Просто записать покупку</option></select></label>
          <label class="check"><input id="shop-hidden" type="checkbox"> Скрыть с сайта</label>
          <div class="row">
            <button class="btn" type="submit">Сохранить товар</button>
            <button class="btn ghost" id="shop-cancel" type="button" hidden>Отмена</button>
          </div>
          <p id="shop-form-note" class="note"></p>
        </form>
        <div class="quest-table" id="shop-admin"></div>
        <h2>Последние покупки</h2>
        <div class="desk-list" id="shop-orders"></div>
      </section>
      <section class="desk" data-desk="balance" hidden>
        <h2>Автобаланс</h2>
        <p class="note">Стороны сводятся по людям, по массе тегов и по среднему ELO. Если на одной стороне сидит крупный тег, на другую уходят целые мелкие теги. Когда мелких не хватает, крупный делится до своей доли. Если на противоположной стороне тегов уже столько же, никого не трогаем. Новичок этого матча не едет, пока разрыв не дойдёт до отдельного порога. Пока галка снята, ниже только расчёт: на сервер перевод не уходит.</p>
        <form id="balance-form" class="guide-form balance-form">
          <label class="check"><input id="balance-enabled" type="checkbox"> Баланс включён</label>
          <div class="balance-grid" id="balance-fields"></div>
          <label>Личное сообщение<input id="balance-whisper" maxlength="180"></label>
          <p class="note">В тексте можно оставить {team} — сторона, и {reason} — почему перевели.</p>
          <div class="row">
            <button class="btn" type="submit">Сохранить</button>
            <button class="btn ghost" id="balance-refresh" type="button">Обновить состав</button>
          </div>
          <p id="balance-save-note" class="note"></p>
        </form>
        <div id="balance-live"></div>
        <h2>Журнал переводов</h2>
        <p class="note">Строка помнит матч, в котором перевод сработал.</p>
        <div class="desk-list" id="balance-log"></div>
      </section>
      <section class="desk" data-desk="access" hidden>
        <h2>Топ сезона ${o(String(r.season??""))}</h2>
        <p class="note">В этом сезоне снимков: ${r.seasonPlayers??0}. Кнопка стирает только текущий сезон. Сезон 2 остаётся.</p>
        <button class="btn" id="reset-season" type="button">Обнулить топ сезона</button>
        <p id="reset-note" class="note"></p>
        <h2>Ссылка доступа</h2>
        <button class="btn" id="invite" type="button">Выдать ссылку на 48 часов</button>
        <p id="invite-url"></p>
      </section>
    `;const U=[...s.querySelectorAll(".desk")],W=e=>{for(const t of U)t.hidden=t.dataset.desk!==e;s.querySelectorAll("#desk-nav button").forEach(t=>t.classList.toggle("on",t.dataset.desk===e)),e==="quests"&&O(),e==="shop"&&E(),e==="balance"&&C()};s.querySelector("#clan-slot-form")?.addEventListener("submit",async e=>{e.preventDefault();const t=s.querySelector("#clan-slot-note"),i=s.querySelector("#clan-slot-tag")?.value||"",n=Number(s.querySelector("#clan-slot-count")?.value||0),a=Number(s.querySelector("#clan-slot-days")?.value||0);if(!i){t&&(t.textContent="Выберите тег сквада.");return}if(!window.confirm(`Выдать скваду [${i}] ${n} VIP-слот(ов) на ${a} дн.?`))return;const c=await fetch("/api/admin/clan-slots",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({tag:i,count:n,days:a})}),l=await c.json().catch(()=>({}));t&&(t.textContent=c.ok?`Готово: ${l.count||n} слотов до ${String(l.until||"").slice(0,10)}. Лидер выдаст носителей на странице сквада.`:"Не вышло. Проверьте тег, число слотов и дни.")}),s.querySelector("#desk-nav")?.addEventListener("click",e=>{const t=e.target.closest("button");t?.dataset.desk&&W(t.dataset.desk)});const D=r.guides??[],j=s.querySelector("#guide-form"),N=s.querySelector("#guide-list"),H=s.querySelector("#guide-note"),M=s.querySelector("#guide-cancel"),x=s.querySelector("#guide-save");let q=0;const b=e=>s.querySelector(e),Y=()=>{N&&(N.innerHTML=D.map(e=>`<div class="desk-row"><p class="grow"><b>${o(e.title)}</b> · ${o(e.rubric||"без рубрики")}</p><span class="desk-state">${e.hidden?"скрыт":"на сайте"}</span><button class="btn ghost small" data-guide-edit="${e.id}" type="button">Править</button><button class="btn ghost small" data-guide-hide="${e.id}" type="button">${e.hidden?"Показать":"Скрыть"}</button><button class="btn ghost small" data-guide-delete="${e.id}" type="button">Удалить</button></div>`).join("")||"<p>Пока пусто.</p>")},z=()=>{q=0,j?.reset(),x&&(x.textContent="Добавить"),M?.setAttribute("hidden","")};Y(),j?.addEventListener("submit",async e=>{e.preventDefault();const t={rubric:b("#guide-rubric")?.value??"",title:b("#guide-title")?.value??"",body:b("#guide-body")?.value??"",href:b("#guide-href")?.value??"",sort:Number(b("#guide-sort")?.value||0),hidden:s.querySelector("#guide-hidden")?.checked===!0};if(!(await fetch(q?`/api/admin/guides/${q}`:"/api/admin/guides",{method:q?"PATCH":"POST",headers:{"content-type":"application/json"},body:JSON.stringify(t)})).ok){H&&(H.textContent="Не сохранилось. Нужны заголовок и текст.");return}location.reload()}),M?.addEventListener("click",z),N?.addEventListener("click",async e=>{const t=e.target.closest("button");if(!t)return;const i=Number(t.dataset.guideEdit||t.dataset.guideHide||t.dataset.guideDelete),n=D.find(a=>a.id===i);if(n){if(t.dataset.guideEdit){q=n.id;const a=b("#guide-rubric"),c=b("#guide-title"),l=b("#guide-body"),u=b("#guide-href"),y=b("#guide-sort"),h=s.querySelector("#guide-hidden");a&&(a.value=n.rubric||""),c&&(c.value=n.title),l&&(l.value=n.body),u&&(u.value=n.href||""),y&&(y.value=String(n.sort_order||0)),h&&(h.checked=!!n.hidden),x&&(x.textContent="Сохранить"),M?.removeAttribute("hidden"),j?.scrollIntoView({block:"center"});return}if(t.dataset.guideHide){await fetch(`/api/admin/guides/${n.id}`,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({...n,sort:n.sort_order,hidden:!n.hidden})}),location.reload();return}t.dataset.guideDelete&&confirm(`Удалить «${n.title}»?`)&&(await fetch(`/api/admin/guides/${n.id}`,{method:"DELETE"}),location.reload())}}),s.querySelector("#reset-season")?.addEventListener("click",async()=>{if(!confirm(`Обнулить топ сезона ${r.season}? Снимки сезона 2 не удаляются.`)||prompt("Для подтверждения напишите ОБНУЛИТЬ")!=="ОБНУЛИТЬ")return;const t=await fetch("/api/admin/season/reset",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({confirm:"ОБНУЛИТЬ"})}),i=await t.json().catch(()=>({})),n=s.querySelector("#reset-note");if(!t.ok){n&&(n.textContent=i.error==="season_locked"?"Сезон 2 не обнуляется. На сервере API в GAME_SEASON должен быть 03, затем перезапуск Node.":"Не вышло.");return}n&&(n.textContent=`Снято снимков: ${i.removed}. Сезон ${i.season}.`),location.reload()}),s.querySelector("#invite")?.addEventListener("click",async()=>{const t=await(await fetch("/api/admin/invites",{method:"POST"})).json(),i=s.querySelector("#invite-url");i&&(i.textContent=t.url??"")}),s.querySelectorAll("[data-hide]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/players/${e.dataset.hide}/hide`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({hide:e.dataset.on!=="1"})}),location.reload()})}),s.querySelectorAll("[data-close]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/squads/${e.dataset.close}/close`,{method:"POST"}),location.reload()})}),s.querySelectorAll("[data-review]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/squads/${e.dataset.review}/review`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({accept:e.dataset.accept==="1"})}),location.reload()})}),s.querySelectorAll("[data-clear]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/squads/${e.dataset.clear}/clear`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({kind:e.dataset.kind})}),location.reload()})}),s.querySelectorAll("[data-asset]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/assets/${e.dataset.asset}/review`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({accept:e.dataset.accept==="1"})}),location.reload()})}),s.querySelectorAll("[data-report]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/reports/${e.dataset.report}/close`,{method:"POST"}),location.reload()})}),s.querySelectorAll("[data-build]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/builds/${e.dataset.build}/hide`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({hide:e.dataset.on!=="1"})}),location.reload()})});let m=0,T=[];const d=e=>s.querySelector(e),v=s.querySelector("#quest-form"),f=s.querySelector("#quest-template-list"),I=e=>{if(!e)return"";const t=new Date(String(e).replace(" ","T")+(String(e).endsWith("Z")?"":"Z"));if(Number.isNaN(t.getTime()))return"";const i=n=>String(n).padStart(2,"0");return`${t.getFullYear()}-${i(t.getMonth()+1)}-${i(t.getDate())}T${i(t.getHours())}:${i(t.getMinutes())}`},B=e=>{v?.removeAttribute("hidden"),d("#quest-title")&&(d("#quest-title").value=e.title),d("#quest-body")&&(d("#quest-body").value=e.body),d("#quest-kills")&&(d("#quest-kills").value=String(e.kills)),d("#quest-difficulty")&&(d("#quest-difficulty").value=e.difficulty),d("#quest-repeat")&&(d("#quest-repeat").value=e.repeat),d("#quest-xp")&&(d("#quest-xp").value=String(e.xp)),d("#quest-coins")&&(d("#quest-coins").value=String(e.coins)),d("#quest-min")&&(d("#quest-min").value=String(e.minMeters||0)),d("#quest-max")&&(d("#quest-max").value=String(e.maxMeters||0)),d("#quest-weapon")&&(d("#quest-weapon").value=e.weapon||"");const t=s.querySelector("#quest-head");t&&(t.checked=!!e.headshot),d("#quest-start")&&(d("#quest-start").value=I(e.startsAt)),d("#quest-end")&&(d("#quest-end").value=I(e.endsAt))},K=e=>({title:d("#quest-title")?.value??"",body:d("#quest-body")?.value??"",kills:Number(d("#quest-kills")?.value||0),difficulty:d("#quest-difficulty")?.value||"mid",repeat:d("#quest-repeat")?.value||"once",xp:Number(d("#quest-xp")?.value||0),coins:Number(d("#quest-coins")?.value||0),minMeters:Number(d("#quest-min")?.value||0),maxMeters:Number(d("#quest-max")?.value||0),weapon:d("#quest-weapon")?.value??"",headshot:s.querySelector("#quest-head")?.checked===!0,startsAt:d("#quest-start")?.value?new Date(d("#quest-start").value).toISOString():null,endsAt:d("#quest-end")?.value?new Date(d("#quest-end").value).toISOString():null,status:e}),J=async e=>{const t=s.querySelector("#quest-note"),i=K(e);if(!(await fetch(m?`/api/admin/quests/${m}`:"/api/admin/quests",{method:m?"PATCH":"POST",headers:{"content-type":"application/json"},body:JSON.stringify(i)})).ok){t&&(t.textContent="Проверь заголовок, описание и число убийств.");return}m=0,v?.reset(),v?.setAttribute("hidden",""),O()},O=async()=>{const e=await fetch("/api/admin/quests").then(a=>a.ok?a.json():null),t=s.querySelector("#quest-admin");if(!e||!t||!f)return;T=e.templates??[];const i={easy:"Легкая",mid:"Средняя",hard:"Сложная"},n={once:"Раз в 24 ч",weekly:"Еженедельно",monthly:"Ежемесячно"};f.innerHTML=T.map((a,c)=>`<article class="panel"><p class="eyebrow">${i[a.difficulty]||"Средняя"}</p><h3>${o(a.title)}</h3><p>${o(a.body)}</p><p class="note">${a.kills} убийств · ${a.xp} опыта · ${a.coins} очков</p><button class="btn small" data-template="${c}" type="button">Использовать как черновик</button></article>`).join(""),t.innerHTML=e.quests.map(a=>`<article class="quest-line"><div><b>${o(a.title)}</b><p>${o(a.body)}</p></div><p><span class="pill">${a.status==="live"?"Идёт":"Черновик"}</span> <span class="pill">${i[a.difficulty]||""}</span> <span class="pill">${n[a.repeat]||""}</span></p><p class="note">${a.kills} убийств${a.headshot?" · в голову":""}${a.minMeters?` · от ${a.minMeters} м`:""}${a.maxMeters?` · до ${a.maxMeters} м`:""}${a.weapon?` · ${o(a.weapon)}`:""}</p><p>Начато ${a.started||0}<br>Завершено ${a.finished||0}</p><p>${a.xp} опыта<br>${a.coins} очков</p><p><button class="btn ghost small" data-quest-edit="${a.id}" type="button">Изменить</button> <button class="btn ghost small" data-quest-delete="${a.id}" type="button">Удалить</button></p></article>`).join("")||"<p>Квестов пока нет. Шаблон можно запустить как есть.</p>",t.querySelectorAll("[data-quest-edit]").forEach(a=>{a.addEventListener("click",()=>{const c=e.quests.find(l=>l.id===Number(a.dataset.questEdit));c&&(m=Number(c.id),B(c))})}),t.querySelectorAll("[data-quest-delete]").forEach(a=>{a.addEventListener("click",async()=>{await fetch(`/api/admin/quests/${a.dataset.questDelete}`,{method:"DELETE"}),O()})})};s.querySelector("#quest-templates")?.addEventListener("click",()=>{f&&(f.hidden=!f.hidden)}),f?.addEventListener("click",e=>{const t=e.target.closest("[data-template]");if(!t)return;const i=T[Number(t.dataset.template)];i&&(m=0,B(i))}),s.querySelector("#quest-new")?.addEventListener("click",()=>{m=0,v?.reset(),v?.removeAttribute("hidden")}),s.querySelector("#quest-cancel")?.addEventListener("click",()=>{m=0,v?.reset(),v?.setAttribute("hidden","")}),v?.addEventListener("submit",e=>{e.preventDefault(),J("live")}),s.querySelector("#quest-draft")?.addEventListener("click",()=>J("draft"));let g=0,P=[];const X={vip:"VIP",clanvip:"Клановый слот",note:"Запись"},w=s.querySelector("#shop-form"),E=async()=>{const e=await fetch("/api/admin/shop").then(l=>l.ok?l.json():null);if(!e)return;const t=s.querySelector("#seed-coins"),i=s.querySelector("#seed-cap"),n=s.querySelector("#seed-below");t&&(t.value=String(e.seedCoins??1)),i&&(i.value=String(e.seedCap??60)),n&&(n.value=String(e.seedBelow??20)),P=e.products??[];const a=s.querySelector("#shop-admin");a&&(a.innerHTML=P.map(l=>`<article class="quest-line"><div><b>${o(l.title)}</b><p>${o(l.body)}</p></div><p>${l.price} очков<br>${l.days||0} дней</p><p><span class="pill">${X[l.kind]||"VIP"}</span>${l.hidden?' <span class="pill">Скрыт</span>':""}</p><p><button class="btn ghost small" data-shop-edit="${l.id}" type="button">Изменить</button> <button class="btn ghost small" data-shop-delete="${l.id}" type="button">Удалить</button></p></article>`).join("")||"<p>Товаров нет.</p>");const c=s.querySelector("#shop-orders");c&&(c.innerHTML=(e.orders??[]).map(l=>`<div class="desk-row"><p class="grow">${o(l.name)} · ${o(l.title)} · ${l.price} очков${l.days?` · ${l.days} дней`:""}</p></div>`).join("")||"<p>Покупок ещё нет.</p>")};s.querySelector("#shop-settings")?.addEventListener("submit",async e=>{e.preventDefault();const t=s.querySelector("#shop-settings-note"),i=await fetch("/api/admin/shop",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({seedCoins:Number(s.querySelector("#seed-coins")?.value),seedCap:Number(s.querySelector("#seed-cap")?.value),seedBelow:Number(s.querySelector("#seed-below")?.value)})});t&&(t.textContent=i.ok?"Сид сохранён.":"Проверь числа."),i.ok&&E()}),w?.addEventListener("submit",async e=>{e.preventDefault();const t=s.querySelector("#shop-form-note"),i={title:s.querySelector("#shop-title")?.value??"",body:s.querySelector("#shop-body")?.value??"",price:Number(s.querySelector("#shop-price")?.value),days:Number(s.querySelector("#shop-days")?.value),kind:s.querySelector("#shop-kind")?.value??"vip",hidden:!!s.querySelector("#shop-hidden")?.checked};if(!(await fetch(g?`/api/admin/shop/${g}`:"/api/admin/shop",{method:g?"PATCH":"POST",headers:{"content-type":"application/json"},body:JSON.stringify(i)})).ok){t&&(t.textContent="Проверь название и цену. Для VIP нужны дни.");return}g=0,w.reset(),s.querySelector("#shop-cancel")?.setAttribute("hidden",""),t&&(t.textContent="Товар сохранён."),E()}),s.querySelector("#shop-cancel")?.addEventListener("click",()=>{g=0,w?.reset(),s.querySelector("#shop-cancel")?.setAttribute("hidden","")}),s.querySelector("#shop-admin")?.addEventListener("click",async e=>{const t=e.target.closest("[data-shop-edit]"),i=e.target.closest("[data-shop-delete]");if(t){const n=P.find(p=>p.id===Number(t.dataset.shopEdit));if(!n||!w)return;g=n.id;const a=s.querySelector("#shop-title"),c=s.querySelector("#shop-body"),l=s.querySelector("#shop-price"),u=s.querySelector("#shop-days"),y=s.querySelector("#shop-kind"),h=s.querySelector("#shop-hidden");a&&(a.value=n.title),c&&(c.value=n.body),l&&(l.value=String(n.price)),u&&(u.value=String(n.days)),y&&(y.value=n.kind),h&&(h.checked=n.hidden),s.querySelector("#shop-cancel")?.removeAttribute("hidden")}i&&(await fetch(`/api/admin/shop/${i.dataset.shopDelete}`,{method:"DELETE"}),E())});const A=[["minPlayers","Минимум людей","Ниже этого баланс молчит."],["countGap","Разрыв по людям","Столько лишних на одной стороне уже повод."],["sustainSec","Держать, секунд","Разрыв должен продержаться, прежде чем кого-то трогать."],["eloGap","Разрыв среднего ELO","Стороны сводятся, когда средний рейтинг разошёлся сильнее."],["newGraceMin","Новичок матча, минут","Столько он уже в этом матче. Раньше его не трогаем."],["severeCount","Крупный разрыв по людям","При таком разрыве новичка всё же можно перевести."],["severeElo","Крупный разрыв ELO","При таком разрыве рейтинга новичка можно менять."],["cooldownMin","Пауза игрока, минут","Одного и того же не кидаем из стороны в сторону."],["maxMovesPerPass","За проход, человек","Сколько людей трогаем за один заход. Обмен считается с обеих сторон."],["maxMovesPerMatch","За матч, человек","Дальше в этом матче баланс останавливается."],["tagSplitAt","Делить тег от, человек","Тег меньше этого уходит только целиком."],["smallTagMax","Мелкий тег до, человек","Такой тег не режем: он едет целиком, как противовес."],["tagSlack","Допуск тегов, человек","Насколько массы тегов могут отличаться, и это ещё норма."],["skipLead","Пауза при отрыве счёта","0 — не смотреть на счёт. Иначе при таком отрыве никого не трогаем."],["nearCap","Очков до конца матча","0 — не смотреть. Иначе у потолка счёта баланс замолкает."]],V={count:"люди",tag:"тег",elo:"ELO",blocked:"стоп"},ee=e=>{const t=new Date(e);return Number.isNaN(t.getTime())?"":t.toLocaleString("ru-RU",{timeZone:"Europe/Moscow",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})},te=e=>{const t=s.querySelector("#balance-enabled");t&&(t.checked=e.settings.enabled===!0);const i=s.querySelector("#balance-whisper");i&&document.activeElement!==i&&(i.value=String(e.settings.whisper||""));for(const[l]of A){const u=s.querySelector(`#balance-${l}`);!u||document.activeElement===u||(u.value=String(e.settings[l]??""))}const n=e.live,a=s.querySelector("#balance-live");if(a){const l=n?.gaps,u=n?.held,y=(n?.sides||[]).map(p=>{const se=p.tags.map(G=>`[${o(G.tag)}] ${G.count}`).join(", ")||"тегов нет";return`<article class="balance-side"><b>${o(p.name)}</b><p>${p.count} людей · ELO ${p.avgElo}</p><p>${se}</p></article>`}).join(""),h=(n?.planned||[]).map(p=>`<div class="desk-row"><p class="grow">${o(p.name)}${p.tag?` [${o(p.tag)}]`:""} · ${o(p.from)} → ${o(p.to)}</p><span class="desk-state">${o(V[p.reason]||p.reason)}</span><p>${o(p.detail)}</p></div>`).join("");a.innerHTML=`
          <h2>Сейчас на сервере</h2>
          <p class="note">${o(n?.canMoveNote||"Состав ещё не прочитан.")}${n?.matchId?` Матч ${o(n.matchId)}.`:" Матч ещё не размечен."}${n?.map?` Карта ${o(n.map)}.`:""}</p>
          <p class="note">${o(n?.note||"")}</p>
          ${l?`<p class="note">Разрыв: люди ${l.count}, теги ${l.tag}, ELO ${l.elo}. Держится: люди ${u?.count??0} с, теги ${u?.tag??0} с, ELO ${u?.elo??0} с.</p>`:""}
          <div class="balance-sides">${y||'<p class="note">Игроков на сторонах нет.</p>'}</div>
          ${h?`<h2>Ближайший перевод</h2><div class="desk-list">${h}</div>`:""}
        `}const c=s.querySelector("#balance-log");c&&(c.innerHTML=e.log.map(l=>{const u=String(l.persona||l.steam_id||"сервер"),y=l.tag?` [${o(String(l.tag))}]`:"",h=l.from_faction?`${o(String(l.from_faction))} → ${o(String(l.to_faction))}`:"",p=Number(l.ok)===0?" · не вышло":"";return`<div class="desk-row"><p class="grow">${ee(String(l.created_at||""))} · ${o(u)}${y} ${h}</p><span class="desk-state">${o(V[String(l.reason)]||String(l.reason))}${p}</span><p>${o(String(l.detail||""))}${l.match_id?` · матч ${o(String(l.match_id))}`:""}</p></div>`}).join("")||'<p class="note">Переводов ещё не было.</p>')},C=async()=>{const e=s.querySelector("#balance-fields");e&&!e.childElementCount&&(e.innerHTML=A.map(([i,n,a])=>`<label>${n}<input id="balance-${i}" type="number" min="0" step="1" required><small>${a}</small></label>`).join(""));const t=await fetch("/api/admin/balance").then(i=>i.ok?i.json():null);if(!t){const i=s.querySelector("#balance-save-note");i&&(i.textContent="Панель баланса не открылась.");return}te(t)};s.querySelector("#balance-form")?.addEventListener("submit",async e=>{e.preventDefault();const t=s.querySelector("#balance-save-note"),i={enabled:!!s.querySelector("#balance-enabled")?.checked,whisper:s.querySelector("#balance-whisper")?.value||""};for(const[a]of A)i[a]=Number(s.querySelector(`#balance-${a}`)?.value);const n=await fetch("/api/admin/balance",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify(i)});t&&(t.textContent=n.ok?"Сохранено.":"Не сохранились. Проверьте числа."),n.ok&&C()}),s.querySelector("#balance-refresh")?.addEventListener("click",()=>C())}
