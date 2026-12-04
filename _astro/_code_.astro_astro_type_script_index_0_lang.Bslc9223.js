const a=document.querySelector("#gate"),ae=new URLSearchParams(location.search).get("invite");let T;try{T=await fetch("/api/admin/session")}catch{T=new Response(null,{status:404})}T.status===404&&ae&&(a.innerHTML=`<h1>Подтверждение Steam</h1><p>Ссылка одноразовая. После входа через Steam она погаснет, а доступ останется на вашем SteamID.</p><a class="btn" href="/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}">Подтвердить Steam</a>`,(await fetch("/api/me").then(w=>w.json()).catch(()=>null))?.user&&((await fetch("/api/admin/invites/redeem",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token:ae})})).ok?location.href=location.pathname:a.innerHTML="<h1>Такой страницы нет</h1><p>Проверьте адрес.</p>"));if(T.ok){const r=await fetch("/api/admin/overview").then(e=>e.json()),w=e=>r.sync.find(t=>t.status===e)?.count??0,l=e=>e.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]??t),V=(r.assets??[]).length+(r.reports??[]).length+r.squads.filter(e=>e.status!=="approved"&&e.status!=="rejected").length,se=e=>`<div class="desk-meter">${e.map(t=>`<p><span>${l(t.label)}</span><b>${t.count}</b></p>`).join("")||"<p><span>Пока пусто</span><b>0</b></p>"}</div>`,L=e=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${e}</svg>`,M={users:L('<circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.2 2.7-5.500 6-5.500s6 2.300 6 5.500"/><circle cx="17" cy="9" r="2.400"/><path d="M17 14c2.400 0 4 1.700 4 4.500"/>'),eye:L('<path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'),chat:L('<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8.500 10h7"/>'),link:L('<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>')},ne=e=>{if(!e.length)return'<p class="note">Просмотров за две недели пока нет.</p>';const t=Math.max(...e.map(s=>s.count),1),n=e.map((s,o)=>{const d=e.length===1?50:o/(e.length-1)*100,m=100-Math.max(4,Math.round(s.count/t*92));return`${d},${m}`});return`<div class="activity-chart area-chart">
        <svg class="area-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffc107" stop-opacity="0.45"/><stop offset="100%" stop-color="#ffc107" stop-opacity="0"/></linearGradient></defs>
          <polygon points="${`0,100 ${n.join(" ")} 100,100`}" fill="url(#areaFill)"/>
          <polyline points="${n.join(" ")}" fill="none" stroke="#ffc107" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
        </svg>
        <div class="bars" role="img" aria-label="Просмотры по дням">${e.map(s=>`<div class="bar" title="${l(s.day)}: ${s.count}"><span class="bar-value">${s.count}</span><div class="bar-track"><div class="bar-fill" style="height:${Math.max(3,Math.round(s.count/t*100))}%"></div></div><span class="bar-day">${l(s.day.slice(5).split("-").reverse().join("."))}</span></div>`).join("")}</div>
      </div>`},ie=(e,t)=>{const n=Math.max(...e.map(o=>o.count),1),i=e.map(o=>`<span style="--w:${1+Math.round(o.count/n*4)}">${l(`${o.query||"без текста"}`)}<sup>${o.count}</sup></span>`),s=t.map(o=>`<span style="--w:0;opacity:.7">${l(o)}</span>`);return`<div class="tag-cloud">${[...i,...s].join("")||"<span>Пока пусто</span>"}</div>`};a.innerHTML=`
      <h1>Сводка</h1>
      <nav class="desk-nav" id="desk-nav">
        <button type="button" data-desk="home" class="on">Сводка</button>
        <button type="button" data-desk="clanvip">VIP слоты</button>
        <button type="button" data-desk="guides">Гайды</button>
        <button type="button" data-desk="players">Игроки</button>
        <button type="button" data-desk="squads">Сквады${V?` ${V}`:""}</button>
        <button type="button" data-desk="builds">Сборки</button>
        <button type="button" data-desk="quests">Квесты</button>
        <button type="button" data-desk="shop">Магазин</button>
        <button type="button" data-desk="balance">Баланс</button>
        <button type="button" data-desk="access">Доступ</button>
      </nav>
      <section class="desk" data-desk="home">
        <div class="stats">
          <div class="stat"><span class="stat-icon">${M.users}</span><b>${r.liveCis}</b><span>Живые профили СНГ, 7 дней</span></div>
          <div class="stat"><span class="stat-icon">${M.eye}</span><b>${r.views7d}</b><span>Просмотры, 7 дней</span></div>
          <div class="stat"><span class="stat-icon">${M.chat}</span><b>${r.discordClicks7d}</b><span>Клики в Discord, 7 дней</span></div>
          <div class="stat"><span class="stat-icon">${M.link}</span><b>${r.shares7d}</b><span>Ссылки сборок, 7 дней</span></div>
        </div>
        <p class="note">Входы за 7 дней: ${r.logins7d}. Клики по баннерам сквадов: ${r.squadBannerClicks7d??0}. Сессии синка: живые ${w("active")}, погасшие ${w("expired")}.</p>
        <h2>Откуда пришли</h2>
        ${se(r.sources.map(e=>({label:e.source,count:e.count})))}
        <h2>По дням</h2>
        ${ne(r.days)}
        <h2>Поисковые запросы</h2>
        <p class="note">Крупнее — чаще. Серые — формулировки, под которые подписаны страницы. Яркие — слова, которые поисковик передал вместе с переходом. Google часто их не отдаёт.</p>
        ${ie(r.searchHits??[],r.searchTags??[])}
      </section>
      <section class="desk" data-desk="clanvip" hidden>
        <h2>Квота VIP-слотов клану</h2>
        <p class="note">Выдаёте свободные слоты на N дней. Лидер и зам сами назначают, кому выдать. За рубли: 300 ₽/слот, первая покупка от 10, докупка от 1 — через Discord.</p>
        <form id="clan-slot-form" class="guide-form">
          <div class="desk-split">
            <label>Тег сквада
              <select id="clan-slot-tag" required>
                <option value="">Выберите</option>
                ${r.squads.filter(e=>e.status==="approved").map(e=>`<option value="${l(e.tag)}">[${l(e.tag)}] ${l(e.name)}</option>`).join("")}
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
        <div class="desk-cards" id="assets">${(r.assets??[]).map(e=>`<article class="panel"><img class="${e.kind==="logo"?"asset-preview logo":"asset-preview"}" src="/api/media/${l(e.path)}" alt="" /><p>[${l(e.tag)}] ${l(e.name)} · ${e.kind==="logo"?"логотип":"баннер"}</p>${e.discord_url?`<p>${l(e.discord_url)}</p>`:""}<button class="btn small" data-asset="${e.id}" data-accept="1" type="button">Одобрить</button> <button class="btn ghost small" data-asset="${e.id}" data-accept="0" type="button">Отклонить</button></article>`).join("")||"<p>Новых картинок нет.</p>"}</div>
        <h2>Жалобы на участников</h2>
        <div class="desk-list" id="reports">${(r.reports??[]).map(e=>`<div class="desk-row"><p class="grow">[${l(e.tag)}] ${l(e.name)} · на <a href="/p?id=${e.target_steam_id}">${l(e.target_name??e.target_steam_id)}</a> · от ${l(e.reporter_name??"игрока")}<br>${l(e.note)}</p><button class="btn ghost small" data-report="${e.id}" type="button">Закрыть</button></div>`).join("")||"<p>Открытых жалоб нет.</p>"}</div>
        <h2>Сквады</h2>
        <div class="desk-list" id="squads">${r.squads.map(e=>`<div class="desk-row"><p class="grow">[${l(e.tag)}] ${l(e.name)} · ${l(e.persona??"")}</p><span class="desk-state">${e.status==="approved"?"в списке":e.status==="rejected"?"отклонён":"ждёт проверки"}</span>${e.status==="approved"?`<button class="btn ghost small" data-review="${e.id}" data-accept="0" type="button">Убрать из списка</button>`:`<button class="btn small" data-review="${e.id}" data-accept="1" type="button">Одобрить сквад</button>`}${e.closed?'<span class="desk-state">набор закрыт</span>':`<button class="btn ghost small" data-close="${e.id}" type="button">Закрыть набор</button>`}${e.has_banner?`<button class="btn ghost small" data-clear="${e.id}" data-kind="banner" type="button">Снять баннер</button>`:""}${e.has_logo?`<button class="btn ghost small" data-clear="${e.id}" data-kind="logo" type="button">Скрыть логотип</button>`:""}</div>`).join("")}</div>
      </section>
      <section class="desk" data-desk="builds" hidden>
        <h2>Сборки</h2>
        <div class="desk-list" id="builds">${(r.builds??[]).map(e=>`<div class="desk-row"><p class="grow"><a href="/b?id=${e.id}">${l(e.title)}</a> · сезон ${l(String(e.season))} · ${l(e.persona??"")}</p>${e.hidden?`<button class="btn ghost small" data-build="${e.id}" data-on="1" type="button">Вернуть</button>`:`<button class="btn ghost small" data-build="${e.id}" data-on="0" type="button">Скрыть</button>`}</div>`).join("")||"<p>Сборок нет.</p>"}</div>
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
        <p class="note">Выбери ровно две играбельные стороны — с третьей (Lonestar / Valkyra / Manticore) людей перенесёт на более слабую из двух (перевес не больше 1). White не трогаем — это слот выбора команды. Пустой выбор — авто как раньше. Дальше сводит людей, теги и средний ELO. Пока галка «Баланс» снята, ниже только расчёт.</p>
        <form id="balance-form" class="guide-form balance-form">
          <label class="check"><input id="balance-enabled" type="checkbox"> Баланс включён</label>
          <label class="check"><input id="balance-wait-death" type="checkbox"> Перевод только после смерти</label>
          <p class="note">Живых с закупом не трогаем: как умер — в окне ниже можно перевести на другую сторону.</p>
          <fieldset class="balance-playable">
            <legend>Играбельные стороны (ровно 2)</legend>
            <label class="check"><input type="checkbox" name="balance-side" value="lonestar"> Lonestar</label>
            <label class="check"><input type="checkbox" name="balance-side" value="valkyra"> Valkyra</label>
            <label class="check"><input type="checkbox" name="balance-side" value="manticore"> Manticore</label>
          </fieldset>
          <div class="balance-grid" id="balance-fields"></div>
          <label>Личное сообщение (запасное)<input id="balance-whisper" maxlength="180"></label>
          <p class="note">При переводе всегда уходит фиксированное предупреждение про возврат и кик. Поле выше — запасной шаблон в настройках.</p>
          <div class="row">
            <button class="btn" type="submit">Сохранить</button>
            <button class="btn ghost" id="balance-refresh" type="button">Обновить состав</button>
          </div>
          <p id="balance-save-note" class="note"></p>
        </form>
        <div id="balance-live"></div>
        <h2>Журнал переводов</h2>
        <p class="note">Сгруппирован по матчу. Иконки — стороны перевода.</p>
        <div class="bal-log" id="balance-log"></div>
      </section>
      <section class="desk" data-desk="access" hidden>
        <h2>Топ сезона ${l(String(r.season??""))}</h2>
        <p class="note">В этом сезоне снимков: ${r.seasonPlayers??0}. Кнопка стирает только текущий сезон. Сезон 2 остаётся.</p>
        <button class="btn" id="reset-season" type="button">Обнулить топ сезона</button>
        <p id="reset-note" class="note"></p>
        <h2>Ссылка доступа</h2>
        <button class="btn" id="invite" type="button">Выдать ссылку на 48 часов</button>
        <p id="invite-url"></p>
      </section>
    `;const le=[...a.querySelectorAll(".desk")],oe=e=>{for(const t of le)t.hidden=t.dataset.desk!==e;a.querySelectorAll("#desk-nav button").forEach(t=>t.classList.toggle("on",t.dataset.desk===e)),e==="quests"&&D(),e==="shop"&&O(),e==="balance"&&J()};a.querySelector("#clan-slot-form")?.addEventListener("submit",async e=>{e.preventDefault();const t=a.querySelector("#clan-slot-note"),n=a.querySelector("#clan-slot-tag")?.value||"",i=Number(a.querySelector("#clan-slot-count")?.value||0),s=Number(a.querySelector("#clan-slot-days")?.value||0);if(!n){t&&(t.textContent="Выберите тег сквада.");return}if(!window.confirm(`Выдать скваду [${n}] ${i} VIP-слот(ов) на ${s} дн.?`))return;const o=await fetch("/api/admin/clan-slots",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({tag:n,count:i,days:s})}),d=await o.json().catch(()=>({}));t&&(t.textContent=o.ok?`Готово: ${d.count||i} слотов до ${String(d.until||"").slice(0,10)}. Лидер выдаст носителей на странице сквада.`:"Не вышло. Проверьте тег, число слотов и дни.")}),a.querySelector("#desk-nav")?.addEventListener("click",e=>{const t=e.target.closest("button");t?.dataset.desk&&oe(t.dataset.desk)});const G=r.guides??[],A=a.querySelector("#guide-form"),C=a.querySelector("#guide-list"),R=a.querySelector("#guide-note"),P=a.querySelector("#guide-cancel"),j=a.querySelector("#guide-save");let x=0;const y=e=>a.querySelector(e),ce=()=>{C&&(C.innerHTML=G.map(e=>`<div class="desk-row"><p class="grow"><b>${l(e.title)}</b> · ${l(e.rubric||"без рубрики")}</p><span class="desk-state">${e.hidden?"скрыт":"на сайте"}</span><button class="btn ghost small" data-guide-edit="${e.id}" type="button">Править</button><button class="btn ghost small" data-guide-hide="${e.id}" type="button">${e.hidden?"Показать":"Скрыть"}</button><button class="btn ghost small" data-guide-delete="${e.id}" type="button">Удалить</button></div>`).join("")||"<p>Пока пусто.</p>")},de=()=>{x=0,A?.reset(),j&&(j.textContent="Добавить"),P?.setAttribute("hidden","")};ce(),A?.addEventListener("submit",async e=>{e.preventDefault();const t={rubric:y("#guide-rubric")?.value??"",title:y("#guide-title")?.value??"",body:y("#guide-body")?.value??"",href:y("#guide-href")?.value??"",sort:Number(y("#guide-sort")?.value||0),hidden:a.querySelector("#guide-hidden")?.checked===!0};if(!(await fetch(x?`/api/admin/guides/${x}`:"/api/admin/guides",{method:x?"PATCH":"POST",headers:{"content-type":"application/json"},body:JSON.stringify(t)})).ok){R&&(R.textContent="Не сохранилось. Нужны заголовок и текст.");return}location.reload()}),P?.addEventListener("click",de),C?.addEventListener("click",async e=>{const t=e.target.closest("button");if(!t)return;const n=Number(t.dataset.guideEdit||t.dataset.guideHide||t.dataset.guideDelete),i=G.find(s=>s.id===n);if(i){if(t.dataset.guideEdit){x=i.id;const s=y("#guide-rubric"),o=y("#guide-title"),d=y("#guide-body"),m=y("#guide-href"),p=y("#guide-sort"),u=a.querySelector("#guide-hidden");s&&(s.value=i.rubric||""),o&&(o.value=i.title),d&&(d.value=i.body),m&&(m.value=i.href||""),p&&(p.value=String(i.sort_order||0)),u&&(u.checked=!!i.hidden),j&&(j.textContent="Сохранить"),P?.removeAttribute("hidden"),A?.scrollIntoView({block:"center"});return}if(t.dataset.guideHide){await fetch(`/api/admin/guides/${i.id}`,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({...i,sort:i.sort_order,hidden:!i.hidden})}),location.reload();return}t.dataset.guideDelete&&confirm(`Удалить «${i.title}»?`)&&(await fetch(`/api/admin/guides/${i.id}`,{method:"DELETE"}),location.reload())}}),a.querySelector("#reset-season")?.addEventListener("click",async()=>{if(!confirm(`Обнулить топ сезона ${r.season}? Снимки сезона 2 не удаляются.`)||prompt("Для подтверждения напишите ОБНУЛИТЬ")!=="ОБНУЛИТЬ")return;const t=await fetch("/api/admin/season/reset",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({confirm:"ОБНУЛИТЬ"})}),n=await t.json().catch(()=>({})),i=a.querySelector("#reset-note");if(!t.ok){i&&(i.textContent=n.error==="season_locked"?"Сезон 2 не обнуляется. На сервере API в GAME_SEASON должен быть 03, затем перезапуск Node.":"Не вышло.");return}i&&(i.textContent=`Снято снимков: ${n.removed}. Сезон ${n.season}.`),location.reload()}),a.querySelector("#invite")?.addEventListener("click",async()=>{const t=await(await fetch("/api/admin/invites",{method:"POST"})).json(),n=a.querySelector("#invite-url");n&&(n.textContent=t.url??"")}),a.querySelectorAll("[data-hide]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/players/${e.dataset.hide}/hide`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({hide:e.dataset.on!=="1"})}),location.reload()})}),a.querySelectorAll("[data-close]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/squads/${e.dataset.close}/close`,{method:"POST"}),location.reload()})}),a.querySelectorAll("[data-review]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/squads/${e.dataset.review}/review`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({accept:e.dataset.accept==="1"})}),location.reload()})}),a.querySelectorAll("[data-clear]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/squads/${e.dataset.clear}/clear`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({kind:e.dataset.kind})}),location.reload()})}),a.querySelectorAll("[data-asset]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/assets/${e.dataset.asset}/review`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({accept:e.dataset.accept==="1"})}),location.reload()})}),a.querySelectorAll("[data-report]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/reports/${e.dataset.report}/close`,{method:"POST"}),location.reload()})}),a.querySelectorAll("[data-build]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/builds/${e.dataset.build}/hide`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({hide:e.dataset.on!=="1"})}),location.reload()})});let f=0,_=[];const c=e=>a.querySelector(e),g=a.querySelector("#quest-form"),q=a.querySelector("#quest-template-list"),F=e=>{if(!e)return"";const t=new Date(String(e).replace(" ","T")+(String(e).endsWith("Z")?"":"Z"));if(Number.isNaN(t.getTime()))return"";const n=i=>String(i).padStart(2,"0");return`${t.getFullYear()}-${n(t.getMonth()+1)}-${n(t.getDate())}T${n(t.getHours())}:${n(t.getMinutes())}`},Z=e=>{g?.removeAttribute("hidden"),c("#quest-title")&&(c("#quest-title").value=e.title),c("#quest-body")&&(c("#quest-body").value=e.body),c("#quest-kills")&&(c("#quest-kills").value=String(e.kills)),c("#quest-difficulty")&&(c("#quest-difficulty").value=e.difficulty),c("#quest-repeat")&&(c("#quest-repeat").value=e.repeat),c("#quest-xp")&&(c("#quest-xp").value=String(e.xp)),c("#quest-coins")&&(c("#quest-coins").value=String(e.coins)),c("#quest-min")&&(c("#quest-min").value=String(e.minMeters||0)),c("#quest-max")&&(c("#quest-max").value=String(e.maxMeters||0)),c("#quest-weapon")&&(c("#quest-weapon").value=e.weapon||"");const t=a.querySelector("#quest-head");t&&(t.checked=!!e.headshot),c("#quest-start")&&(c("#quest-start").value=F(e.startsAt)),c("#quest-end")&&(c("#quest-end").value=F(e.endsAt))},re=e=>({title:c("#quest-title")?.value??"",body:c("#quest-body")?.value??"",kills:Number(c("#quest-kills")?.value||0),difficulty:c("#quest-difficulty")?.value||"mid",repeat:c("#quest-repeat")?.value||"once",xp:Number(c("#quest-xp")?.value||0),coins:Number(c("#quest-coins")?.value||0),minMeters:Number(c("#quest-min")?.value||0),maxMeters:Number(c("#quest-max")?.value||0),weapon:c("#quest-weapon")?.value??"",headshot:a.querySelector("#quest-head")?.checked===!0,startsAt:c("#quest-start")?.value?new Date(c("#quest-start").value).toISOString():null,endsAt:c("#quest-end")?.value?new Date(c("#quest-end").value).toISOString():null,status:e}),W=async e=>{const t=a.querySelector("#quest-note"),n=re(e);if(!(await fetch(f?`/api/admin/quests/${f}`:"/api/admin/quests",{method:f?"PATCH":"POST",headers:{"content-type":"application/json"},body:JSON.stringify(n)})).ok){t&&(t.textContent="Проверь заголовок, описание и число убийств.");return}f=0,g?.reset(),g?.setAttribute("hidden",""),D()},D=async()=>{const e=await fetch("/api/admin/quests").then(s=>s.ok?s.json():null),t=a.querySelector("#quest-admin");if(!e||!t||!q)return;_=e.templates??[];const n={easy:"Легкая",mid:"Средняя",hard:"Сложная"},i={once:"Раз в 24 ч",weekly:"Еженедельно",monthly:"Ежемесячно"};q.innerHTML=_.map((s,o)=>`<article class="panel"><p class="eyebrow">${n[s.difficulty]||"Средняя"}</p><h3>${l(s.title)}</h3><p>${l(s.body)}</p><p class="note">${s.kills} убийств · ${s.xp} опыта · ${s.coins} очков</p><button class="btn small" data-template="${o}" type="button">Использовать как черновик</button></article>`).join(""),t.innerHTML=e.quests.map(s=>`<article class="quest-line"><div><b>${l(s.title)}</b><p>${l(s.body)}</p></div><p><span class="pill">${s.status==="live"?"Идёт":"Черновик"}</span> <span class="pill">${n[s.difficulty]||""}</span> <span class="pill">${i[s.repeat]||""}</span></p><p class="note">${s.kills} убийств${s.headshot?" · в голову":""}${s.minMeters?` · от ${s.minMeters} м`:""}${s.maxMeters?` · до ${s.maxMeters} м`:""}${s.weapon?` · ${l(s.weapon)}`:""}</p><p>Начато ${s.started||0}<br>Завершено ${s.finished||0}</p><p>${s.xp} опыта<br>${s.coins} очков</p><p><button class="btn ghost small" data-quest-edit="${s.id}" type="button">Изменить</button> <button class="btn ghost small" data-quest-delete="${s.id}" type="button">Удалить</button></p></article>`).join("")||"<p>Квестов пока нет. Шаблон можно запустить как есть.</p>",t.querySelectorAll("[data-quest-edit]").forEach(s=>{s.addEventListener("click",()=>{const o=e.quests.find(d=>d.id===Number(s.dataset.questEdit));o&&(f=Number(o.id),Z(o))})}),t.querySelectorAll("[data-quest-delete]").forEach(s=>{s.addEventListener("click",async()=>{await fetch(`/api/admin/quests/${s.dataset.questDelete}`,{method:"DELETE"}),D()})})};a.querySelector("#quest-templates")?.addEventListener("click",()=>{q&&(q.hidden=!q.hidden)}),q?.addEventListener("click",e=>{const t=e.target.closest("[data-template]");if(!t)return;const n=_[Number(t.dataset.template)];n&&(f=0,Z(n))}),a.querySelector("#quest-new")?.addEventListener("click",()=>{f=0,g?.reset(),g?.removeAttribute("hidden")}),a.querySelector("#quest-cancel")?.addEventListener("click",()=>{f=0,g?.reset(),g?.setAttribute("hidden","")}),g?.addEventListener("submit",e=>{e.preventDefault(),W("live")}),a.querySelector("#quest-draft")?.addEventListener("click",()=>W("draft"));let k=0,H=[];const ue={vip:"VIP",clanvip:"Клановый слот",note:"Запись"},N=a.querySelector("#shop-form"),O=async()=>{const e=await fetch("/api/admin/shop").then(d=>d.ok?d.json():null);if(!e)return;const t=a.querySelector("#seed-coins"),n=a.querySelector("#seed-cap"),i=a.querySelector("#seed-below");t&&(t.value=String(e.seedCoins??1)),n&&(n.value=String(e.seedCap??60)),i&&(i.value=String(e.seedBelow??20)),H=e.products??[];const s=a.querySelector("#shop-admin");s&&(s.innerHTML=H.map(d=>`<article class="quest-line"><div><b>${l(d.title)}</b><p>${l(d.body)}</p></div><p>${d.price} очков<br>${d.days||0} дней</p><p><span class="pill">${ue[d.kind]||"VIP"}</span>${d.hidden?' <span class="pill">Скрыт</span>':""}</p><p><button class="btn ghost small" data-shop-edit="${d.id}" type="button">Изменить</button> <button class="btn ghost small" data-shop-delete="${d.id}" type="button">Удалить</button></p></article>`).join("")||"<p>Товаров нет.</p>");const o=a.querySelector("#shop-orders");o&&(o.innerHTML=(e.orders??[]).map(d=>`<div class="desk-row"><p class="grow">${l(d.name)} · ${l(d.title)} · ${d.price} очков${d.days?` · ${d.days} дней`:""}</p></div>`).join("")||"<p>Покупок ещё нет.</p>")};a.querySelector("#shop-settings")?.addEventListener("submit",async e=>{e.preventDefault();const t=a.querySelector("#shop-settings-note"),n=await fetch("/api/admin/shop",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({seedCoins:Number(a.querySelector("#seed-coins")?.value),seedCap:Number(a.querySelector("#seed-cap")?.value),seedBelow:Number(a.querySelector("#seed-below")?.value)})});t&&(t.textContent=n.ok?"Сид сохранён.":"Проверь числа."),n.ok&&O()}),N?.addEventListener("submit",async e=>{e.preventDefault();const t=a.querySelector("#shop-form-note"),n={title:a.querySelector("#shop-title")?.value??"",body:a.querySelector("#shop-body")?.value??"",price:Number(a.querySelector("#shop-price")?.value),days:Number(a.querySelector("#shop-days")?.value),kind:a.querySelector("#shop-kind")?.value??"vip",hidden:!!a.querySelector("#shop-hidden")?.checked};if(!(await fetch(k?`/api/admin/shop/${k}`:"/api/admin/shop",{method:k?"PATCH":"POST",headers:{"content-type":"application/json"},body:JSON.stringify(n)})).ok){t&&(t.textContent="Проверь название и цену. Для VIP нужны дни.");return}k=0,N.reset(),a.querySelector("#shop-cancel")?.setAttribute("hidden",""),t&&(t.textContent="Товар сохранён."),O()}),a.querySelector("#shop-cancel")?.addEventListener("click",()=>{k=0,N?.reset(),a.querySelector("#shop-cancel")?.setAttribute("hidden","")}),a.querySelector("#shop-admin")?.addEventListener("click",async e=>{const t=e.target.closest("[data-shop-edit]"),n=e.target.closest("[data-shop-delete]");if(t){const i=H.find(v=>v.id===Number(t.dataset.shopEdit));if(!i||!N)return;k=i.id;const s=a.querySelector("#shop-title"),o=a.querySelector("#shop-body"),d=a.querySelector("#shop-price"),m=a.querySelector("#shop-days"),p=a.querySelector("#shop-kind"),u=a.querySelector("#shop-hidden");s&&(s.value=i.title),o&&(o.value=i.body),d&&(d.value=String(i.price)),m&&(m.value=String(i.days)),p&&(p.value=i.kind),u&&(u.checked=i.hidden),a.querySelector("#shop-cancel")?.removeAttribute("hidden")}n&&(await fetch(`/api/admin/shop/${n.dataset.shopDelete}`,{method:"DELETE"}),O())});const B=[["minPlayers","Минимум людей","Ниже этого баланс молчит."],["countGap","Допуск людей ±","Нормальный перепад между играбельными сторонами. Больше — выравниваем."],["sideCap","Потолок стороны","На одну играбельную сторону не больше стольких людей (обычно 50)."],["scoreGap","Допуск очков ±","Отрыв счёта. Больше — одна пара опытных за проход, пока отрыв не сузится; повтор людей режет пауза."],["startGraceMin","Пауза после старта, мин","В начале матча никого не переводим — успевают загрузиться и закупиться."],["gearSafeMin","На базе, минут","Столько минут в матче = ещё на базе (подсказка для мелкого перепада)."],["freshMin","Свежие, минут","Зашли недавно — их в первую очередь двигаем по людям; среди них ровняем средний ELO."],["fieldLockMin","Не трогать после, минут","Кто играет дольше — mid-match не переводим (кроме увода с 3-й стороны)."],["deathWindowSec","Окно после смерти, сек","Сколько секунд после смерти можно перевести, пока не зареспаунился."],["sustainSec","Держать, секунд","Небольшой разрыв должен продержаться. Крупный (≥ severe) ждёт не будет."],["eloGap","Разрыв среднего ELO","Стороны сводятся, когда средний рейтинг разошёлся сильнее."],["newGraceMin","Новичок матча, минут","Для ELO/тега. Выравнивание по людям берёт свежих в первую очередь."],["severeCount","Крупный разрыв по людям","С такого перепада можно трогать даже тех, кого недавно переводили."],["severeElo","Крупный разрыв ELO","При таком разрыве рейтинга новичка можно менять."],["cooldownMin","Пауза игрока, минут","После перевода не кидаем снова — иначе сгорает закуп. Обход только при крупном перепаде людей."],["maxMovesPerPass","За проход, человек","Сколько людей трогаем за один заход. Меньше — мягче, дольше сходится."],["maxMovesPerMatch","За матч (ELO/тег)","Лимит для ELO/тегов. Люди и увод с 3-й стороны этим лимитом не режутся."],["tagSplitAt","Делить тег от, человек","Тег меньше этого уходит только целиком."],["smallTagMax","Мелкий тег до, человек","Такой тег не режем: он едет целиком, как противовес."],["tagSlack","Допуск тегов, человек","Насколько массы тегов могут отличаться, и это ещё норма."],["skipLead","Пауза при отрыве счёта","0 — не смотреть на счёт. Иначе при таком отрыве никого не трогаем."],["nearCap","Очков до конца матча","0 — не смотреть. Иначе у потолка счёта баланс замолкает."]],Q={count:"люди",tag:"тег",elo:"ELO",score:"очки",side:"сторона",return:"возврат",kick:"кик",blocked:"стоп"},pe=e=>{const t=new Date(e);return Number.isNaN(t.getTime())?"":t.toLocaleString("ru-RU",{timeZone:"Europe/Moscow",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})},U=e=>{const t=String(e||"").toLowerCase();return t.includes("valk")?{file:"vk",tone:"valk",label:"Valkyra"}:t.includes("mant")?{file:"mc",tone:"mant",label:"Manticore"}:t.includes("lone")||t.includes("star")?{file:"ls",tone:"lone",label:"Lonestar"}:{file:"",tone:"",label:String(e||"?").trim()||"?"}},z=e=>{const t=U(e);return t.file?`<span class="bal-side ${t.tone}"><img src="/brand/factions/${t.file}.webp" alt="" width="18" height="18" loading="lazy">${l(t.label)}</span>`:`<span class="bal-side">${l(t.label)}</span>`},Y=(e,t)=>`<span class="bal-path">${z(e)}<span class="bal-arrow" aria-hidden="true">→</span>${z(t)}</span>`,K=(e,t,n)=>{let i=String(e||"").replace(/\s+/g," ").trim();if(t&&n){const s=o=>o.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");i=i.replace(new RegExp(`^${s(t)}\\s*→\\s*${s(n)}[,:]?\\s*`,"i"),"")}return i=i.replace(/\s*·?\s*матч\s+[0-9a-f-]{8,}/i,"").trim(),i},be=e=>{const t=a.querySelector("#balance-enabled");t&&(t.checked=e.settings.enabled===!0);const n=a.querySelector("#balance-wait-death");n&&(n.checked=e.settings.waitDeath!==!1);const i=a.querySelector("#balance-whisper");i&&document.activeElement!==i&&(i.value=String(e.settings.whisper||""));const s=Array.isArray(e.settings.playable)?e.settings.playable.map(String):[];for(const p of a.querySelectorAll('input[name="balance-side"]'))p.checked=s.includes(p.value);for(const[p]of B){const u=a.querySelector(`#balance-${p}`);!u||document.activeElement===u||(u.value=String(e.settings[p]??""))}const o=e.live,d=a.querySelector("#balance-live");if(d){const p=o?.gaps,u=o?.held,v=(o?.sides||[]).map(b=>{const h=b.tags.map(S=>`[${l(S.tag)}] ${S.count}`).join(", ")||"тегов нет",E=U(b.name);return`<article class="balance-side">${E.file?`<b class="bal-side ${E.tone}"><img src="/brand/factions/${E.file}.webp" alt="" width="22" height="22" loading="lazy">${l(b.name)}</b>`:`<b>${l(b.name)}</b>`}<p>${b.count} людей · ELO ${b.avgElo}</p><p>${h}</p></article>`}).join(""),$=(o?.planned||[]).map(b=>{const h=K(b.detail,b.from,b.to);return`<article class="bal-log-row"><div class="bal-log-row__top"><span class="bal-log-who">${l(b.name)}${b.tag?` <b>[${l(b.tag)}]</b>`:""}</span>${Y(b.from,b.to)}<span class="desk-state">${l(Q[b.reason]||b.reason)}</span></div>${h?`<p class="bal-log-detail">${l(h)}</p>`:""}</article>`}).join("");d.innerHTML=`
          <h2>Сейчас на сервере</h2>
          <p class="note">${l(o?.canMoveNote||"Состав ещё не прочитан.")}${o?.matchId?` Матч <code title="${l(o.matchId)}">${l(o.matchId.slice(0,8))}</code>.`:" Матч ещё не размечен."}${o?.map?` Карта ${l(o.map)}.`:""}</p>
          <p class="note">${l(o?.note||"")}</p>
          ${p?`<p class="note">Разрыв: люди ${p.count}, теги ${p.tag}, ELO ${p.elo}, очки ${p.score??0}. Держится: люди ${u?.count??0} с, теги ${u?.tag??0} с, ELO ${u?.elo??0} с, очки ${u?.score??0} с.</p>`:""}
          <div class="balance-sides">${v||'<p class="note">Игроков на сторонах нет.</p>'}</div>
          ${$?`<h2>Ближайший перевод</h2><div class="bal-log">${$}</div>`:""}
        `}const m=a.querySelector("#balance-log");if(m){const p=new Map;for(const u of e.log){const v=String(u.match_id||"без матча"),$=p.get(v)??[];$.push(u),p.set(v,$)}m.innerHTML=[...p.entries()].map(([u,v])=>{const $=u.length>8&&u!=="без матча"?u.slice(0,8):u,b=v.map(h=>{const E=String(h.persona||h.steam_id||"сервер"),X=h.tag?` <b>[${l(String(h.tag))}]</b>`:"",S=String(h.from_faction||""),I=String(h.to_faction||""),ee=Number(h.ok)===0,te=K(String(h.detail||""),S,I),he=S||I?Y(S||"?",I||"?"):"";return`<article class="bal-log-row${ee?" is-fail":""}"><div class="bal-log-row__top"><time>${pe(String(h.created_at||""))}</time><span class="bal-log-who">${l(E)}${X}</span>${he}<span class="desk-state">${l(Q[String(h.reason)]||String(h.reason))}${ee?" · стоп":""}</span></div>${te?`<p class="bal-log-detail">${l(te)}</p>`:""}</article>`}).join("");return`<section class="bal-log-match"><header class="bal-log-match__h"><span>матч</span><code title="${l(u)}">${l($)}</code><span class="bal-log-match__n">${v.length}</span></header>${b}</section>`}).join("")||'<p class="note">Переводов ещё не было.</p>'}},J=async()=>{const e=a.querySelector("#balance-fields");e&&!e.childElementCount&&(e.innerHTML=B.map(([n,i,s])=>`<label>${i}<input id="balance-${n}" type="number" min="0" step="1" required><small>${s}</small></label>`).join(""));const t=await fetch("/api/admin/balance").then(n=>n.ok?n.json():null);if(!t){const n=a.querySelector("#balance-save-note");n&&(n.textContent="Панель баланса не открылась.");return}be(t)};a.querySelector("#balance-form")?.addEventListener("submit",async e=>{e.preventDefault();const t=a.querySelector("#balance-save-note"),n=[...a.querySelectorAll('input[name="balance-side"]:checked')].map(o=>o.value);if(n.length!==0&&n.length!==2){t&&(t.textContent="Отметь ровно две играбельные стороны — или сними все для авто.");return}const i={enabled:!!a.querySelector("#balance-enabled")?.checked,waitDeath:!!a.querySelector("#balance-wait-death")?.checked,whisper:a.querySelector("#balance-whisper")?.value||"",playable:n};for(const[o]of B)i[o]=Number(a.querySelector(`#balance-${o}`)?.value);const s=await fetch("/api/admin/balance",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify(i)});t&&(t.textContent=s.ok?"Сохранено.":"Не сохранились. Проверьте числа."),s.ok&&J()}),a.querySelector("#balance-refresh")?.addEventListener("click",()=>J())}
