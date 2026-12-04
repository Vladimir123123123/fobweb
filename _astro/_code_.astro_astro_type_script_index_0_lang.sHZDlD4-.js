const a=document.querySelector("#gate"),R=new URLSearchParams(location.search).get("invite");let j;try{j=await fetch("/api/admin/session")}catch{j=new Response(null,{status:404})}j.status===404&&R&&(a.innerHTML=`<h1>Подтверждение Steam</h1><p>Ссылка одноразовая. После входа через Steam она погаснет, а доступ останется на вашем SteamID.</p><a class="btn" href="/auth/steam?next=${encodeURIComponent(location.pathname+location.search)}">Подтвердить Steam</a>`,(await fetch("/api/me").then(q=>q.json()).catch(()=>null))?.user&&((await fetch("/api/admin/invites/redeem",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token:R})})).ok?location.href=location.pathname:a.innerHTML="<h1>Такой страницы нет</h1><p>Проверьте адрес.</p>"));if(j.ok){const u=await fetch("/api/admin/overview").then(e=>e.json()),q=e=>u.sync.find(t=>t.status===e)?.count??0,i=e=>e.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]??t),D=(u.assets??[]).length+(u.reports??[]).length+u.squads.filter(e=>e.status!=="approved"&&e.status!=="rejected").length,Z=e=>`<div class="desk-meter">${e.map(t=>`<p><span>${i(t.label)}</span><b>${t.count}</b></p>`).join("")||"<p><span>Пока пусто</span><b>0</b></p>"}</div>`,S=e=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${e}</svg>`,x={users:S('<circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.2 2.7-5.500 6-5.500s6 2.300 6 5.500"/><circle cx="17" cy="9" r="2.400"/><path d="M17 14c2.400 0 4 1.700 4 4.500"/>'),eye:S('<path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'),chat:S('<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8.500 10h7"/>'),link:S('<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>')},Q=e=>{if(!e.length)return'<p class="note">Просмотров за две недели пока нет.</p>';const t=Math.max(...e.map(s=>s.count),1),n=e.map((s,d)=>{const r=e.length===1?50:d/(e.length-1)*100,c=100-Math.max(4,Math.round(s.count/t*92));return`${r},${c}`});return`<div class="activity-chart area-chart">
        <svg class="area-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffc107" stop-opacity="0.45"/><stop offset="100%" stop-color="#ffc107" stop-opacity="0"/></linearGradient></defs>
          <polygon points="${`0,100 ${n.join(" ")} 100,100`}" fill="url(#areaFill)"/>
          <polyline points="${n.join(" ")}" fill="none" stroke="#ffc107" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
        </svg>
        <div class="bars" role="img" aria-label="Просмотры по дням">${e.map(s=>`<div class="bar" title="${i(s.day)}: ${s.count}"><span class="bar-value">${s.count}</span><div class="bar-track"><div class="bar-fill" style="height:${Math.max(3,Math.round(s.count/t*100))}%"></div></div><span class="bar-day">${i(s.day.slice(5).split("-").reverse().join("."))}</span></div>`).join("")}</div>
      </div>`},U=(e,t)=>{const n=Math.max(...e.map(d=>d.count),1),o=e.map(d=>`<span style="--w:${1+Math.round(d.count/n*4)}">${i(`${d.query||"без текста"}`)}<sup>${d.count}</sup></span>`),s=t.map(d=>`<span style="--w:0;opacity:.7">${i(d)}</span>`);return`<div class="tag-cloud">${[...o,...s].join("")||"<span>Пока пусто</span>"}</div>`};a.innerHTML=`
      <h1>Сводка</h1>
      <nav class="desk-nav" id="desk-nav">
        <button type="button" data-desk="home" class="on">Сводка</button>
        <button type="button" data-desk="clanvip">VIP слоты</button>
        <button type="button" data-desk="guides">Гайды</button>
        <button type="button" data-desk="players">Игроки</button>
        <button type="button" data-desk="squads">Сквады${D?` ${D}`:""}</button>
        <button type="button" data-desk="builds">Сборки</button>
        <button type="button" data-desk="quests">Квесты</button>
        <button type="button" data-desk="shop">Магазин</button>
        <button type="button" data-desk="balance">Баланс</button>
        <button type="button" data-desk="access">Доступ</button>
      </nav>
      <section class="desk" data-desk="home">
        <div class="stats">
          <div class="stat"><span class="stat-icon">${x.users}</span><b>${u.liveCis}</b><span>Живые профили СНГ, 7 дней</span></div>
          <div class="stat"><span class="stat-icon">${x.eye}</span><b>${u.views7d}</b><span>Просмотры, 7 дней</span></div>
          <div class="stat"><span class="stat-icon">${x.chat}</span><b>${u.discordClicks7d}</b><span>Клики в Discord, 7 дней</span></div>
          <div class="stat"><span class="stat-icon">${x.link}</span><b>${u.shares7d}</b><span>Ссылки сборок, 7 дней</span></div>
        </div>
        <p class="note">Входы за 7 дней: ${u.logins7d}. Клики по баннерам сквадов: ${u.squadBannerClicks7d??0}. Сессии синка: живые ${q("active")}, погасшие ${q("expired")}.</p>
        <h2>Откуда пришли</h2>
        ${Z(u.sources.map(e=>({label:e.source,count:e.count})))}
        <h2>По дням</h2>
        ${Q(u.days)}
        <h2>Поисковые запросы</h2>
        <p class="note">Крупнее — чаще. Серые — формулировки, под которые подписаны страницы. Яркие — слова, которые поисковик передал вместе с переходом. Google часто их не отдаёт.</p>
        ${U(u.searchHits??[],u.searchTags??[])}
      </section>
      <section class="desk" data-desk="clanvip" hidden>
        <h2>Квота VIP-слотов клану</h2>
        <p class="note">Выдаёте свободные слоты на N дней. Лидер и зам сами назначают, кому выдать. За рубли: 300 ₽/слот, первая покупка от 10, докупка от 1 — через Discord.</p>
        <form id="clan-slot-form" class="guide-form">
          <div class="desk-split">
            <label>Тег сквада
              <select id="clan-slot-tag" required>
                <option value="">Выберите</option>
                ${u.squads.filter(e=>e.status==="approved").map(e=>`<option value="${i(e.tag)}">[${i(e.tag)}] ${i(e.name)}</option>`).join("")}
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
          ${u.players.map(e=>{const t=!!e.hide_leaderboard||e.cis_opt_in===!1;return`<div class="desk-row"><a class="grow" href="/p?id=${e.steam_id}">${e.persona??e.steam_id}</a><span class="desk-state">${t?"скрыт":"в топе"}</span><button class="btn ghost small" data-hide="${e.steam_id}" data-on="${t?"1":"0"}" type="button">${t?"Показать в топе":"Скрыть из топа"}</button></div>`}).join("")}
        </div>
      </section>
      <section class="desk" data-desk="squads" hidden>
        <h2>Картинки сквадов</h2>
        <div class="desk-cards" id="assets">${(u.assets??[]).map(e=>`<article class="panel"><img class="${e.kind==="logo"?"asset-preview logo":"asset-preview"}" src="/api/media/${i(e.path)}" alt="" /><p>[${i(e.tag)}] ${i(e.name)} · ${e.kind==="logo"?"логотип":"баннер"}</p>${e.discord_url?`<p>${i(e.discord_url)}</p>`:""}<button class="btn small" data-asset="${e.id}" data-accept="1" type="button">Одобрить</button> <button class="btn ghost small" data-asset="${e.id}" data-accept="0" type="button">Отклонить</button></article>`).join("")||"<p>Новых картинок нет.</p>"}</div>
        <h2>Жалобы на участников</h2>
        <div class="desk-list" id="reports">${(u.reports??[]).map(e=>`<div class="desk-row"><p class="grow">[${i(e.tag)}] ${i(e.name)} · на <a href="/p?id=${e.target_steam_id}">${i(e.target_name??e.target_steam_id)}</a> · от ${i(e.reporter_name??"игрока")}<br>${i(e.note)}</p><button class="btn ghost small" data-report="${e.id}" type="button">Закрыть</button></div>`).join("")||"<p>Открытых жалоб нет.</p>"}</div>
        <h2>Сквады</h2>
        <div class="desk-list" id="squads">${u.squads.map(e=>`<div class="desk-row"><p class="grow">[${i(e.tag)}] ${i(e.name)} · ${i(e.persona??"")}</p><span class="desk-state">${e.status==="approved"?"в списке":e.status==="rejected"?"отклонён":"ждёт проверки"}</span>${e.status==="approved"?`<button class="btn ghost small" data-review="${e.id}" data-accept="0" type="button">Убрать из списка</button>`:`<button class="btn small" data-review="${e.id}" data-accept="1" type="button">Одобрить сквад</button>`}${e.closed?'<span class="desk-state">набор закрыт</span>':`<button class="btn ghost small" data-close="${e.id}" type="button">Закрыть набор</button>`}${e.has_banner?`<button class="btn ghost small" data-clear="${e.id}" data-kind="banner" type="button">Снять баннер</button>`:""}${e.has_logo?`<button class="btn ghost small" data-clear="${e.id}" data-kind="logo" type="button">Скрыть логотип</button>`:""}</div>`).join("")}</div>
      </section>
      <section class="desk" data-desk="builds" hidden>
        <h2>Сборки</h2>
        <div class="desk-list" id="builds">${(u.builds??[]).map(e=>`<div class="desk-row"><p class="grow"><a href="/b?id=${e.id}">${i(e.title)}</a> · сезон ${i(String(e.season))} · ${i(e.persona??"")}</p>${e.hidden?`<button class="btn ghost small" data-build="${e.id}" data-on="1" type="button">Вернуть</button>`:`<button class="btn ghost small" data-build="${e.id}" data-on="0" type="button">Скрыть</button>`}</div>`).join("")||"<p>Сборок нет.</p>"}</div>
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
          <fieldset class="balance-playable">
            <legend>Играбельные стороны (ровно 2)</legend>
            <label class="check"><input type="checkbox" name="balance-side" value="lonestar"> Lonestar</label>
            <label class="check"><input type="checkbox" name="balance-side" value="valkyra"> Valkyra</label>
            <label class="check"><input type="checkbox" name="balance-side" value="manticore"> Manticore</label>
          </fieldset>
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
        <h2>Топ сезона ${i(String(u.season??""))}</h2>
        <p class="note">В этом сезоне снимков: ${u.seasonPlayers??0}. Кнопка стирает только текущий сезон. Сезон 2 остаётся.</p>
        <button class="btn" id="reset-season" type="button">Обнулить топ сезона</button>
        <p id="reset-note" class="note"></p>
        <h2>Ссылка доступа</h2>
        <button class="btn" id="invite" type="button">Выдать ссылку на 48 часов</button>
        <p id="invite-url"></p>
      </section>
    `;const W=[...a.querySelectorAll(".desk")],Y=e=>{for(const t of W)t.hidden=t.dataset.desk!==e;a.querySelectorAll("#desk-nav button").forEach(t=>t.classList.toggle("on",t.dataset.desk===e)),e==="quests"&&A(),e==="shop"&&L(),e==="balance"&&_()};a.querySelector("#clan-slot-form")?.addEventListener("submit",async e=>{e.preventDefault();const t=a.querySelector("#clan-slot-note"),n=a.querySelector("#clan-slot-tag")?.value||"",o=Number(a.querySelector("#clan-slot-count")?.value||0),s=Number(a.querySelector("#clan-slot-days")?.value||0);if(!n){t&&(t.textContent="Выберите тег сквада.");return}if(!window.confirm(`Выдать скваду [${n}] ${o} VIP-слот(ов) на ${s} дн.?`))return;const d=await fetch("/api/admin/clan-slots",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({tag:n,count:o,days:s})}),r=await d.json().catch(()=>({}));t&&(t.textContent=d.ok?`Готово: ${r.count||o} слотов до ${String(r.until||"").slice(0,10)}. Лидер выдаст носителей на странице сквада.`:"Не вышло. Проверьте тег, число слотов и дни.")}),a.querySelector("#desk-nav")?.addEventListener("click",e=>{const t=e.target.closest("button");t?.dataset.desk&&Y(t.dataset.desk)});const H=u.guides??[],M=a.querySelector("#guide-form"),N=a.querySelector("#guide-list"),I=a.querySelector("#guide-note"),T=a.querySelector("#guide-cancel"),w=a.querySelector("#guide-save");let k=0;const h=e=>a.querySelector(e),z=()=>{N&&(N.innerHTML=H.map(e=>`<div class="desk-row"><p class="grow"><b>${i(e.title)}</b> · ${i(e.rubric||"без рубрики")}</p><span class="desk-state">${e.hidden?"скрыт":"на сайте"}</span><button class="btn ghost small" data-guide-edit="${e.id}" type="button">Править</button><button class="btn ghost small" data-guide-hide="${e.id}" type="button">${e.hidden?"Показать":"Скрыть"}</button><button class="btn ghost small" data-guide-delete="${e.id}" type="button">Удалить</button></div>`).join("")||"<p>Пока пусто.</p>")},K=()=>{k=0,M?.reset(),w&&(w.textContent="Добавить"),T?.setAttribute("hidden","")};z(),M?.addEventListener("submit",async e=>{e.preventDefault();const t={rubric:h("#guide-rubric")?.value??"",title:h("#guide-title")?.value??"",body:h("#guide-body")?.value??"",href:h("#guide-href")?.value??"",sort:Number(h("#guide-sort")?.value||0),hidden:a.querySelector("#guide-hidden")?.checked===!0};if(!(await fetch(k?`/api/admin/guides/${k}`:"/api/admin/guides",{method:k?"PATCH":"POST",headers:{"content-type":"application/json"},body:JSON.stringify(t)})).ok){I&&(I.textContent="Не сохранилось. Нужны заголовок и текст.");return}location.reload()}),T?.addEventListener("click",K),N?.addEventListener("click",async e=>{const t=e.target.closest("button");if(!t)return;const n=Number(t.dataset.guideEdit||t.dataset.guideHide||t.dataset.guideDelete),o=H.find(s=>s.id===n);if(o){if(t.dataset.guideEdit){k=o.id;const s=h("#guide-rubric"),d=h("#guide-title"),r=h("#guide-body"),c=h("#guide-href"),p=h("#guide-sort"),y=a.querySelector("#guide-hidden");s&&(s.value=o.rubric||""),d&&(d.value=o.title),r&&(r.value=o.body),c&&(c.value=o.href||""),p&&(p.value=String(o.sort_order||0)),y&&(y.checked=!!o.hidden),w&&(w.textContent="Сохранить"),T?.removeAttribute("hidden"),M?.scrollIntoView({block:"center"});return}if(t.dataset.guideHide){await fetch(`/api/admin/guides/${o.id}`,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({...o,sort:o.sort_order,hidden:!o.hidden})}),location.reload();return}t.dataset.guideDelete&&confirm(`Удалить «${o.title}»?`)&&(await fetch(`/api/admin/guides/${o.id}`,{method:"DELETE"}),location.reload())}}),a.querySelector("#reset-season")?.addEventListener("click",async()=>{if(!confirm(`Обнулить топ сезона ${u.season}? Снимки сезона 2 не удаляются.`)||prompt("Для подтверждения напишите ОБНУЛИТЬ")!=="ОБНУЛИТЬ")return;const t=await fetch("/api/admin/season/reset",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({confirm:"ОБНУЛИТЬ"})}),n=await t.json().catch(()=>({})),o=a.querySelector("#reset-note");if(!t.ok){o&&(o.textContent=n.error==="season_locked"?"Сезон 2 не обнуляется. На сервере API в GAME_SEASON должен быть 03, затем перезапуск Node.":"Не вышло.");return}o&&(o.textContent=`Снято снимков: ${n.removed}. Сезон ${n.season}.`),location.reload()}),a.querySelector("#invite")?.addEventListener("click",async()=>{const t=await(await fetch("/api/admin/invites",{method:"POST"})).json(),n=a.querySelector("#invite-url");n&&(n.textContent=t.url??"")}),a.querySelectorAll("[data-hide]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/players/${e.dataset.hide}/hide`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({hide:e.dataset.on!=="1"})}),location.reload()})}),a.querySelectorAll("[data-close]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/squads/${e.dataset.close}/close`,{method:"POST"}),location.reload()})}),a.querySelectorAll("[data-review]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/squads/${e.dataset.review}/review`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({accept:e.dataset.accept==="1"})}),location.reload()})}),a.querySelectorAll("[data-clear]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/squads/${e.dataset.clear}/clear`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({kind:e.dataset.kind})}),location.reload()})}),a.querySelectorAll("[data-asset]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/assets/${e.dataset.asset}/review`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({accept:e.dataset.accept==="1"})}),location.reload()})}),a.querySelectorAll("[data-report]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/reports/${e.dataset.report}/close`,{method:"POST"}),location.reload()})}),a.querySelectorAll("[data-build]").forEach(e=>{e.addEventListener("click",async()=>{await fetch(`/api/admin/builds/${e.dataset.build}/hide`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({hide:e.dataset.on!=="1"})}),location.reload()})});let m=0,O=[];const l=e=>a.querySelector(e),v=a.querySelector("#quest-form"),f=a.querySelector("#quest-template-list"),B=e=>{if(!e)return"";const t=new Date(String(e).replace(" ","T")+(String(e).endsWith("Z")?"":"Z"));if(Number.isNaN(t.getTime()))return"";const n=o=>String(o).padStart(2,"0");return`${t.getFullYear()}-${n(t.getMonth()+1)}-${n(t.getDate())}T${n(t.getHours())}:${n(t.getMinutes())}`},J=e=>{v?.removeAttribute("hidden"),l("#quest-title")&&(l("#quest-title").value=e.title),l("#quest-body")&&(l("#quest-body").value=e.body),l("#quest-kills")&&(l("#quest-kills").value=String(e.kills)),l("#quest-difficulty")&&(l("#quest-difficulty").value=e.difficulty),l("#quest-repeat")&&(l("#quest-repeat").value=e.repeat),l("#quest-xp")&&(l("#quest-xp").value=String(e.xp)),l("#quest-coins")&&(l("#quest-coins").value=String(e.coins)),l("#quest-min")&&(l("#quest-min").value=String(e.minMeters||0)),l("#quest-max")&&(l("#quest-max").value=String(e.maxMeters||0)),l("#quest-weapon")&&(l("#quest-weapon").value=e.weapon||"");const t=a.querySelector("#quest-head");t&&(t.checked=!!e.headshot),l("#quest-start")&&(l("#quest-start").value=B(e.startsAt)),l("#quest-end")&&(l("#quest-end").value=B(e.endsAt))},X=e=>({title:l("#quest-title")?.value??"",body:l("#quest-body")?.value??"",kills:Number(l("#quest-kills")?.value||0),difficulty:l("#quest-difficulty")?.value||"mid",repeat:l("#quest-repeat")?.value||"once",xp:Number(l("#quest-xp")?.value||0),coins:Number(l("#quest-coins")?.value||0),minMeters:Number(l("#quest-min")?.value||0),maxMeters:Number(l("#quest-max")?.value||0),weapon:l("#quest-weapon")?.value??"",headshot:a.querySelector("#quest-head")?.checked===!0,startsAt:l("#quest-start")?.value?new Date(l("#quest-start").value).toISOString():null,endsAt:l("#quest-end")?.value?new Date(l("#quest-end").value).toISOString():null,status:e}),V=async e=>{const t=a.querySelector("#quest-note"),n=X(e);if(!(await fetch(m?`/api/admin/quests/${m}`:"/api/admin/quests",{method:m?"PATCH":"POST",headers:{"content-type":"application/json"},body:JSON.stringify(n)})).ok){t&&(t.textContent="Проверь заголовок, описание и число убийств.");return}m=0,v?.reset(),v?.setAttribute("hidden",""),A()},A=async()=>{const e=await fetch("/api/admin/quests").then(s=>s.ok?s.json():null),t=a.querySelector("#quest-admin");if(!e||!t||!f)return;O=e.templates??[];const n={easy:"Легкая",mid:"Средняя",hard:"Сложная"},o={once:"Раз в 24 ч",weekly:"Еженедельно",monthly:"Ежемесячно"};f.innerHTML=O.map((s,d)=>`<article class="panel"><p class="eyebrow">${n[s.difficulty]||"Средняя"}</p><h3>${i(s.title)}</h3><p>${i(s.body)}</p><p class="note">${s.kills} убийств · ${s.xp} опыта · ${s.coins} очков</p><button class="btn small" data-template="${d}" type="button">Использовать как черновик</button></article>`).join(""),t.innerHTML=e.quests.map(s=>`<article class="quest-line"><div><b>${i(s.title)}</b><p>${i(s.body)}</p></div><p><span class="pill">${s.status==="live"?"Идёт":"Черновик"}</span> <span class="pill">${n[s.difficulty]||""}</span> <span class="pill">${o[s.repeat]||""}</span></p><p class="note">${s.kills} убийств${s.headshot?" · в голову":""}${s.minMeters?` · от ${s.minMeters} м`:""}${s.maxMeters?` · до ${s.maxMeters} м`:""}${s.weapon?` · ${i(s.weapon)}`:""}</p><p>Начато ${s.started||0}<br>Завершено ${s.finished||0}</p><p>${s.xp} опыта<br>${s.coins} очков</p><p><button class="btn ghost small" data-quest-edit="${s.id}" type="button">Изменить</button> <button class="btn ghost small" data-quest-delete="${s.id}" type="button">Удалить</button></p></article>`).join("")||"<p>Квестов пока нет. Шаблон можно запустить как есть.</p>",t.querySelectorAll("[data-quest-edit]").forEach(s=>{s.addEventListener("click",()=>{const d=e.quests.find(r=>r.id===Number(s.dataset.questEdit));d&&(m=Number(d.id),J(d))})}),t.querySelectorAll("[data-quest-delete]").forEach(s=>{s.addEventListener("click",async()=>{await fetch(`/api/admin/quests/${s.dataset.questDelete}`,{method:"DELETE"}),A()})})};a.querySelector("#quest-templates")?.addEventListener("click",()=>{f&&(f.hidden=!f.hidden)}),f?.addEventListener("click",e=>{const t=e.target.closest("[data-template]");if(!t)return;const n=O[Number(t.dataset.template)];n&&(m=0,J(n))}),a.querySelector("#quest-new")?.addEventListener("click",()=>{m=0,v?.reset(),v?.removeAttribute("hidden")}),a.querySelector("#quest-cancel")?.addEventListener("click",()=>{m=0,v?.reset(),v?.setAttribute("hidden","")}),v?.addEventListener("submit",e=>{e.preventDefault(),V("live")}),a.querySelector("#quest-draft")?.addEventListener("click",()=>V("draft"));let g=0,P=[];const ee={vip:"VIP",clanvip:"Клановый слот",note:"Запись"},E=a.querySelector("#shop-form"),L=async()=>{const e=await fetch("/api/admin/shop").then(r=>r.ok?r.json():null);if(!e)return;const t=a.querySelector("#seed-coins"),n=a.querySelector("#seed-cap"),o=a.querySelector("#seed-below");t&&(t.value=String(e.seedCoins??1)),n&&(n.value=String(e.seedCap??60)),o&&(o.value=String(e.seedBelow??20)),P=e.products??[];const s=a.querySelector("#shop-admin");s&&(s.innerHTML=P.map(r=>`<article class="quest-line"><div><b>${i(r.title)}</b><p>${i(r.body)}</p></div><p>${r.price} очков<br>${r.days||0} дней</p><p><span class="pill">${ee[r.kind]||"VIP"}</span>${r.hidden?' <span class="pill">Скрыт</span>':""}</p><p><button class="btn ghost small" data-shop-edit="${r.id}" type="button">Изменить</button> <button class="btn ghost small" data-shop-delete="${r.id}" type="button">Удалить</button></p></article>`).join("")||"<p>Товаров нет.</p>");const d=a.querySelector("#shop-orders");d&&(d.innerHTML=(e.orders??[]).map(r=>`<div class="desk-row"><p class="grow">${i(r.name)} · ${i(r.title)} · ${r.price} очков${r.days?` · ${r.days} дней`:""}</p></div>`).join("")||"<p>Покупок ещё нет.</p>")};a.querySelector("#shop-settings")?.addEventListener("submit",async e=>{e.preventDefault();const t=a.querySelector("#shop-settings-note"),n=await fetch("/api/admin/shop",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({seedCoins:Number(a.querySelector("#seed-coins")?.value),seedCap:Number(a.querySelector("#seed-cap")?.value),seedBelow:Number(a.querySelector("#seed-below")?.value)})});t&&(t.textContent=n.ok?"Сид сохранён.":"Проверь числа."),n.ok&&L()}),E?.addEventListener("submit",async e=>{e.preventDefault();const t=a.querySelector("#shop-form-note"),n={title:a.querySelector("#shop-title")?.value??"",body:a.querySelector("#shop-body")?.value??"",price:Number(a.querySelector("#shop-price")?.value),days:Number(a.querySelector("#shop-days")?.value),kind:a.querySelector("#shop-kind")?.value??"vip",hidden:!!a.querySelector("#shop-hidden")?.checked};if(!(await fetch(g?`/api/admin/shop/${g}`:"/api/admin/shop",{method:g?"PATCH":"POST",headers:{"content-type":"application/json"},body:JSON.stringify(n)})).ok){t&&(t.textContent="Проверь название и цену. Для VIP нужны дни.");return}g=0,E.reset(),a.querySelector("#shop-cancel")?.setAttribute("hidden",""),t&&(t.textContent="Товар сохранён."),L()}),a.querySelector("#shop-cancel")?.addEventListener("click",()=>{g=0,E?.reset(),a.querySelector("#shop-cancel")?.setAttribute("hidden","")}),a.querySelector("#shop-admin")?.addEventListener("click",async e=>{const t=e.target.closest("[data-shop-edit]"),n=e.target.closest("[data-shop-delete]");if(t){const o=P.find($=>$.id===Number(t.dataset.shopEdit));if(!o||!E)return;g=o.id;const s=a.querySelector("#shop-title"),d=a.querySelector("#shop-body"),r=a.querySelector("#shop-price"),c=a.querySelector("#shop-days"),p=a.querySelector("#shop-kind"),y=a.querySelector("#shop-hidden");s&&(s.value=o.title),d&&(d.value=o.body),r&&(r.value=String(o.price)),c&&(c.value=String(o.days)),p&&(p.value=o.kind),y&&(y.checked=o.hidden),a.querySelector("#shop-cancel")?.removeAttribute("hidden")}n&&(await fetch(`/api/admin/shop/${n.dataset.shopDelete}`,{method:"DELETE"}),L())});const C=[["minPlayers","Минимум людей","Ниже этого баланс молчит."],["countGap","Допуск людей ±","Нормальный перепад между играбельными сторонами. Больше — выравниваем."],["sideCap","Потолок стороны","На одну играбельную сторону не больше стольких людей (обычно 50)."],["scoreGap","Допуск очков ±","Отрыв счёта. Больше — одна пара опытных за проход; повтор только на новую ступень отрыва."],["startGraceMin","Пауза после старта, мин","В начале матча никого не переводим — успевают загрузиться и закупиться."],["sustainSec","Держать, секунд","Небольшой разрыв должен продержаться. Крупный (≥ severe) ждёт не будет."],["eloGap","Разрыв среднего ELO","Стороны сводятся, когда средний рейтинг разошёлся сильнее."],["newGraceMin","Новичок матча, минут","Для ELO/тега. Выравнивание по людям новичка не щадит."],["severeCount","Крупный разрыв по людям","С такого перепада выравнивание людей стартует сразу, без ожидания."],["severeElo","Крупный разрыв ELO","При таком разрыве рейтинга новичка можно менять."],["cooldownMin","Пауза игрока, минут","Кого уже перевели (в т.ч. по очкам), снова не трогаем — чтобы не сгорел закуп. Людей/3-я сторона паузу обходят."],["maxMovesPerPass","За проход, человек","Сколько людей трогаем за один заход. Меньше — мягче, дольше сходится."],["maxMovesPerMatch","За матч (ELO/тег)","Лимит для ELO/тегов. Люди и увод с 3-й стороны этим лимитом не режутся."],["tagSplitAt","Делить тег от, человек","Тег меньше этого уходит только целиком."],["smallTagMax","Мелкий тег до, человек","Такой тег не режем: он едет целиком, как противовес."],["tagSlack","Допуск тегов, человек","Насколько массы тегов могут отличаться, и это ещё норма."],["skipLead","Пауза при отрыве счёта","0 — не смотреть на счёт. Иначе при таком отрыве никого не трогаем."],["nearCap","Очков до конца матча","0 — не смотреть. Иначе у потолка счёта баланс замолкает."]],G={count:"люди",tag:"тег",elo:"ELO",score:"очки",side:"сторона",blocked:"стоп"},te=e=>{const t=new Date(e);return Number.isNaN(t.getTime())?"":t.toLocaleString("ru-RU",{timeZone:"Europe/Moscow",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})},ae=e=>{const t=a.querySelector("#balance-enabled");t&&(t.checked=e.settings.enabled===!0);const n=a.querySelector("#balance-whisper");n&&document.activeElement!==n&&(n.value=String(e.settings.whisper||""));const o=Array.isArray(e.settings.playable)?e.settings.playable.map(String):[];for(const c of a.querySelectorAll('input[name="balance-side"]'))c.checked=o.includes(c.value);for(const[c]of C){const p=a.querySelector(`#balance-${c}`);!p||document.activeElement===p||(p.value=String(e.settings[c]??""))}const s=e.live,d=a.querySelector("#balance-live");if(d){const c=s?.gaps,p=s?.held,y=(s?.sides||[]).map(b=>{const se=b.tags.map(F=>`[${i(F.tag)}] ${F.count}`).join(", ")||"тегов нет";return`<article class="balance-side"><b>${i(b.name)}</b><p>${b.count} людей · ELO ${b.avgElo}</p><p>${se}</p></article>`}).join(""),$=(s?.planned||[]).map(b=>`<div class="desk-row"><p class="grow">${i(b.name)}${b.tag?` [${i(b.tag)}]`:""} · ${i(b.from)} → ${i(b.to)}</p><span class="desk-state">${i(G[b.reason]||b.reason)}</span><p>${i(b.detail)}</p></div>`).join("");d.innerHTML=`
          <h2>Сейчас на сервере</h2>
          <p class="note">${i(s?.canMoveNote||"Состав ещё не прочитан.")}${s?.matchId?` Матч ${i(s.matchId)}.`:" Матч ещё не размечен."}${s?.map?` Карта ${i(s.map)}.`:""}</p>
          <p class="note">${i(s?.note||"")}</p>
          ${c?`<p class="note">Разрыв: люди ${c.count}, теги ${c.tag}, ELO ${c.elo}, очки ${c.score??0}. Держится: люди ${p?.count??0} с, теги ${p?.tag??0} с, ELO ${p?.elo??0} с, очки ${p?.score??0} с.</p>`:""}
          <div class="balance-sides">${y||'<p class="note">Игроков на сторонах нет.</p>'}</div>
          ${$?`<h2>Ближайший перевод</h2><div class="desk-list">${$}</div>`:""}
        `}const r=a.querySelector("#balance-log");r&&(r.innerHTML=e.log.map(c=>{const p=String(c.persona||c.steam_id||"сервер"),y=c.tag?` [${i(String(c.tag))}]`:"",$=c.from_faction?`${i(String(c.from_faction))} → ${i(String(c.to_faction))}`:"",b=Number(c.ok)===0?" · не вышло":"";return`<div class="desk-row"><p class="grow">${te(String(c.created_at||""))} · ${i(p)}${y} ${$}</p><span class="desk-state">${i(G[String(c.reason)]||String(c.reason))}${b}</span><p>${i(String(c.detail||""))}${c.match_id?` · матч ${i(String(c.match_id))}`:""}</p></div>`}).join("")||'<p class="note">Переводов ещё не было.</p>')},_=async()=>{const e=a.querySelector("#balance-fields");e&&!e.childElementCount&&(e.innerHTML=C.map(([n,o,s])=>`<label>${o}<input id="balance-${n}" type="number" min="0" step="1" required><small>${s}</small></label>`).join(""));const t=await fetch("/api/admin/balance").then(n=>n.ok?n.json():null);if(!t){const n=a.querySelector("#balance-save-note");n&&(n.textContent="Панель баланса не открылась.");return}ae(t)};a.querySelector("#balance-form")?.addEventListener("submit",async e=>{e.preventDefault();const t=a.querySelector("#balance-save-note"),n=[...a.querySelectorAll('input[name="balance-side"]:checked')].map(d=>d.value);if(n.length!==0&&n.length!==2){t&&(t.textContent="Отметь ровно две играбельные стороны — или сними все для авто.");return}const o={enabled:!!a.querySelector("#balance-enabled")?.checked,whisper:a.querySelector("#balance-whisper")?.value||"",playable:n};for(const[d]of C)o[d]=Number(a.querySelector(`#balance-${d}`)?.value);const s=await fetch("/api/admin/balance",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify(o)});t&&(t.textContent=s.ok?"Сохранено.":"Не сохранились. Проверьте числа."),s.ok&&_()}),a.querySelector("#balance-refresh")?.addEventListener("click",()=>_())}
