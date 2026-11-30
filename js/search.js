/* ==========================================
   SEARCH — ПОИСК И АРХИВ ПУБЛИКАЦИЙ
   Один каталог из js/publications.js. Списки строятся порциями по 24 записи.
========================================== */
(() => {
  'use strict';
  const $ = (query, root = document) => root.querySelector(query);
  const $$ = (query, root = document) => Array.from(root.querySelectorAll(query));
  const PAGE_SIZE = 24;

  // Удаляем различия регистра, апострофов и лишних пробелов.
  const normalize = (value) => String(value ?? '').normalize('NFC')
    .toLocaleLowerCase('uk-UA').replace(/[’ʼ`´‘']/g, '').replace(/\s+/g, ' ').trim();
  const tokensFor = value => normalize(value).split(' ').filter(Boolean);
  const yearLabel = item => Number.isInteger(item.year) ? String(item.year) : 'Рік не вказано';
  const routeFor = item => `index.html?story=${encodeURIComponent(item.id)}`;

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function addThumbnail(parent, item) {
    const thumbnail = make('span', 'result-thumbnail');
    if (item.photo?.approved && item.photo.src) {
      const image = make('img');
      image.src = item.photo.src;
      image.alt = '';
      image.width = 120;
      image.height = 90;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', () => {
        thumbnail.classList.add('result-thumbnail-empty');
        image.remove();
      }, { once: true });
      thumbnail.append(image);
    } else {
      thumbnail.classList.add('result-thumbnail-empty');
      thumbnail.setAttribute('aria-hidden', 'true');
    }
    parent.append(thumbnail);
  }

  function init(publications) {
    // В публичном каталоге только записи со статусом «published».
    const records = publications.filter(item => item.status === 'published');
    const indexed = records.map(item => ({
      item, text: normalize([item.title,item.summary,item.description,item.category,
        item.topic,item.year ?? '',item.date ?? '',...(item.body||[])].join(' '))
    }));
    const projects = indexed.filter(record => record.item.type === 'project' || record.item.source === 'strapi');
    const overlay = $('#siteSearch');
    const toggle = $('#searchToggle');
    const close = $('#searchClose');
    const backdrop = $('#searchBackdrop');
    const field = $('#searchInput');
    const category = $('#searchCategory');
    const year = $('#searchYear');
    const results = $('#searchResults');
    const count = $('#searchCount');
    const more = $('#searchMore');
    const archiveField = $('#archiveQuery');
    const archiveCategory = $('#archiveCategory');
    const archiveYear = $('#archiveYear');
    const archiveResults = $('#archiveResults');
    const archiveCount = $('#archiveCount');
    const archiveMore = $('#archiveMore');
    const header = $('#siteHeader');
    const menuToggle = $('#menuToggle');
    const background = [header,$('#top'),$('#publicationView'),$('#projectsArchiveView'),
      $('#governanceView'),$('#siteFooter')].filter(Boolean);
    let searchMatches = [], archiveMatches = [], searchShown = 0, archiveShown = 0;
    let previousFocus = null;

    const fillOptions = (select, values) => {
      for (const value of values) select.append(new Option(String(value), String(value)));
    };
    fillOptions(category, [...new Set(records.map(item=>item.category))].sort((a,b)=>a.localeCompare(b,'uk')));
    const yearsFor = items => [...new Set(items.map(item=>item.year).filter(Number.isInteger))].sort((a,b)=>b-a);
    fillOptions(year, yearsFor(records));
    fillOptions(archiveCategory, [...new Set(projects.map(row=>row.item.topic))].sort((a,b)=>a.localeCompare(b,'uk')));
    fillOptions(archiveYear, yearsFor(projects.map(row=>row.item)));

    const matches = (record, tokens, cat, targetYear, facet='category') => {
      if (tokens.length && !tokens.every(token=>record.text.includes(token))) return false;
      if (cat && record.item[facet] !== cat) return false;
      if (targetYear && String(record.item.year??'') !== targetYear) return false;
      return true;
    };

    function resultRow(item) {
      const a = make('a','result-link'); a.href = routeFor(item);
      addThumbnail(a, item);
      const body = make('span','result-body');
      body.append(make('span','result-category',`${item.category} / ${item.topic}`));
      body.append(make('span','result-title',item.title));
      body.append(make('span','result-description',item.summary));
      const side = make('span','result-side');
      if (Number.isInteger(item.year)) side.append(make('span','result-year',yearLabel(item)));
      side.append(make('span','result-arrow','↗'));
      a.append(body,side); return a;
    }
    function drawSearch(reset=false) {
      if (reset) { searchShown=0; results.replaceChildren(); }
      if (reset && !searchMatches.length) results.append(make('p','no-results','За запитом нічого не знайдено. Спробуйте інші слова.'));
      const next = searchMatches.slice(searchShown,searchShown+PAGE_SIZE);
      const fragment = document.createDocumentFragment();
      next.forEach(row=>fragment.append(resultRow(row.item)));
      results.append(fragment); searchShown+=next.length;
      more.hidden = searchShown >= searchMatches.length;
      if (!more.hidden) more.textContent=`Показати ще ${Math.min(PAGE_SIZE,searchMatches.length-searchShown)} · ${searchShown} з ${searchMatches.length}`;
    }
    function renderSearch() {
      const tokens=tokensFor(field.value);
      searchMatches=indexed.filter(row=>matches(row,tokens,category.value,year.value));
      count.textContent=`Знайдено: ${searchMatches.length}`;
      drawSearch(true);
    }
    function archiveRow(item,index) {
      const row=make('article','archive-item');
      const indexLabel = make('span','archive-index',String(index+1).padStart(2,'0'));
      const text=make('div','archive-entry');
      text.append(make('span','archive-category',item.topic));
      const title=make('h2'); const a=make('a',null,item.title); a.href=routeFor(item);
      title.append(a); text.append(title,make('p',null,item.summary));
      const aside=make('div','archive-side'); aside.append(make('span',null,yearLabel(item)));
      const action=make('a',null,'↗'); action.href=a.href;action.setAttribute('aria-label',`Відкрити ${item.title}`);
      aside.append(action);
      addThumbnail(row, item);
      row.append(indexLabel,text,aside); return row;
    }
    function drawArchive(reset=false) {
      if (reset) {archiveShown=0;archiveResults.replaceChildren();}
      if (reset && !archiveMatches.length) archiveResults.append(make('p','no-results','Матеріалів за обраними фільтрами немає.'));
      const next=archiveMatches.slice(archiveShown,archiveShown+PAGE_SIZE);
      const fragment=document.createDocumentFragment();
      next.forEach((r,i)=>fragment.append(archiveRow(r.item,archiveShown+i)));
      archiveResults.append(fragment);archiveShown+=next.length;
      archiveMore.hidden=archiveShown>=archiveMatches.length;
      if (!archiveMore.hidden) archiveMore.textContent=`Показати ще ${Math.min(PAGE_SIZE,archiveMatches.length-archiveShown)} · ${archiveShown} з ${archiveMatches.length}`;
    }
    function renderArchive() {
      const tokens=tokensFor(archiveField.value);
      archiveMatches=projects.filter(row=>matches(row,tokens,archiveCategory.value,archiveYear.value,'topic'));
      archiveCount.textContent=`Знайдено проєктів: ${archiveMatches.length}`;
      drawArchive(true);
    }
    [field,category,year].forEach(input=>input.addEventListener(input.tagName==='INPUT'?'input':'change',renderSearch));
    [archiveField,archiveCategory,archiveYear].forEach(input=>input.addEventListener(input.tagName==='INPUT'?'input':'change',renderArchive));
    more.addEventListener('click',()=>drawSearch());
    archiveMore.addEventListener('click',()=>drawArchive());
    if (new URLSearchParams(location.search).get('view') === 'projects') renderArchive();

    function openSearch() {
      if (!overlay.hidden) return;
      previousFocus=document.activeElement;
      if (header.classList.contains('menu-visible')) menuToggle.click();
      const scrollbarWidth=Math.max(0,innerWidth-document.documentElement.clientWidth);
      document.body.style.setProperty('--search-scrollbar-width',`${scrollbarWidth}px`);
      overlay.hidden=false;
      background.forEach(node=>{node.inert=true;});
      document.body.classList.add('search-open');
      toggle.setAttribute('aria-expanded','true');
      renderSearch();
      requestAnimationFrame(()=>field.focus({preventScroll:true}));
    }
    function closeSearch() {
      if (overlay.hidden) return;
      overlay.hidden=true;
      document.body.classList.remove('search-open');
      document.body.style.removeProperty('--search-scrollbar-width');
      background.forEach(node=>{node.inert=false;});
      toggle.setAttribute('aria-expanded','false');
      window.dispatchEvent(new Event('scroll'));
      const target=previousFocus?.isConnected ? previousFocus : toggle;
      target.focus({preventScroll:true});
    }
    toggle.addEventListener('click',()=>overlay.hidden?openSearch():closeSearch());
    close.addEventListener('click',closeSearch);
    backdrop.addEventListener('click',closeSearch);
    document.addEventListener('keydown',event=>{
      if (overlay.hidden) return;
      if (event.key==='Escape') {event.preventDefault();closeSearch();return;}
      if (event.key==='Tab') {
        const nodes=$$('button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href]',overlay)
          .filter(el=>el.getClientRects().length);
        if (!nodes.length) return;
        if (event.shiftKey && document.activeElement===nodes[0]) {event.preventDefault();nodes.at(-1).focus();}
        else if (!event.shiftKey && document.activeElement===nodes.at(-1)) {event.preventDefault();nodes[0].focus();}
      }
    });
    return { isOpen:()=>!overlay.hidden, close:closeSearch, renderArchive };
  }
  window.KOTSearch={init,normalize};
})();
