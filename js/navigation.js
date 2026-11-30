/* ==========================================
   NAVIGATION – МАРШРУТЫ, ПУБЛИКАЦИИ И ВЛАСТЬ
   Главная, страницы публикаций, архив проектов, меню и якоря.
========================================== */
 (async () => {
  'use strict';
  const localPublications=window.KOTSIUBYNSKE_PUBLICATIONS||[];
  const head=window.KOTSIUBYNSKE_LEADERSHIP?.head;
  const $=(selector,root=document)=>root.querySelector(selector);
  const $$=(selector,root=document)=>Array.from(root.querySelectorAll(selector));
  const params=new URLSearchParams(location.search);
  const requestedStory=params.get('story'); const requestedView=params.get('view');
  const home=$('#top'), publicationView=$('#publicationView'), archiveView=$('#projectsArchiveView'), governanceView=$('#governanceView');
  const header=$('#siteHeader'), menuToggle=$('#menuToggle'), shell=$('.nav-shell',header);
  const remotePublications = window.KOTSIUBYNSKE_PUBLICATIONS_READY
    ? await window.KOTSIUBYNSKE_PUBLICATIONS_READY
    : [];
  const seenTitles = new Set(localPublications.map(item => `${item.category}|${item.title.normalize('NFC').toLocaleLowerCase('uk-UA')}`));
  const seenSlugs = new Set(localPublications.map(item => item.slug).filter(Boolean));
  const seenIds = new Set(localPublications.map(item => item.id));
  const publications = [...localPublications];
  for (const item of remotePublications) {
    const titleKey = `${item.category}|${item.title.normalize('NFC').toLocaleLowerCase('uk-UA')}`;
    if (seenIds.has(item.id) || (item.slug && seenSlugs.has(item.slug)) || seenTitles.has(titleKey)) {
      console.error('Publication conflict. Skipped Strapi item without changing existing data:', item.slug, item.title);
      continue;
    }
    seenIds.add(item.id);
    if (item.slug) seenSlugs.add(item.slug);
    seenTitles.add(titleKey);
    publications.push(item);
  }
  const byId=new Map(publications.filter(item=>item.status==='published').map(item=>[item.id,item]));
  const search=window.KOTSearch.init(publications);
  const sectionForType={project:'projects',people:'people',event:'communityLife',cooperation:'cooperation'};
  const sectionIds=['projects','history','people','communityLife','cooperation'];
  const headingIds={projects:'projectsTitle',history:'historyTitle',people:'peopleTitle',communityLife:'lifeTitle',cooperation:'cooperationTitle'};
  const base='index.html';
  const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el;};
  const safeHttpUrl=value=>{
    if(typeof value!=='string'||!value.trim())return '';
    try{const url=new URL(value.trim());return url.protocol==='http:'||url.protocol==='https:'?url.href:'';}
    catch{return '';}
  };

  // Заголовки и описания реальных проектов берём только из каталога.
  function hydrateHomepage() {
    for (const card of $$('.project-story', home)) {
      const link = $('.story-route', card);
      const item = byId.get(new URL(link.href).searchParams.get('story'));
      if (!item) continue;
      link.textContent = item.title;
      $('.story-description', card).textContent = item.summary;
      $('.project-meta span', card).textContent = item.topic;
      const date = $('time', card);
      date.textContent = item.year;
      date.dateTime = item.date;
    }
  }

  const homeSlotLimits = { development: 3, people: 5, events: 5, cooperation: 5 };
  const toHomeDate = item => {
    const value = item.date || item.publishedAt || '';
    const time = Date.parse(value);
    return Number.isFinite(time) ? time : 0;
  };
  const compareDateAndId = (a,b) => (toHomeDate(b)-toHomeDate(a)) || String(a.id).localeCompare(String(b.id));
  const featuredFor = category => publications
    .filter(item => item.source === 'strapi' && item.featured === true && item.sourceCategory === category)
    .sort((a,b) => {
      const aOrder=Number.isInteger(a.homeOrder)&&a.homeOrder>0?a.homeOrder:null;
      const bOrder=Number.isInteger(b.homeOrder)&&b.homeOrder>0?b.homeOrder:null;
      if(aOrder!==null&&bOrder!==null&&aOrder!==bOrder)return aOrder-bOrder;
      if(aOrder!==null&&bOrder===null)return -1;
      if(aOrder===null&&bOrder!==null)return 1;
      return compareDateAndId(a,b);
    });
  const homePhoto = item => item.photo?.approved && item.photo.src
    ? item.photo
    : (item.gallery || []).find(photo => photo?.src) || null;
  const storyHref = item => base + '?story=' + encodeURIComponent(item.id);
  const setImage = (image,item) => {
    const photo = homePhoto(item);
    if (!photo) {
      image.hidden = true;
      image.removeAttribute('src');
      image.alt = '';
      return false;
    }
    image.hidden = false;
    image.src = photo.src;
    image.width = photo.width || 1200;
    image.height = photo.height || 800;
    image.alt = photo.alt || item.title;
    image.loading = 'lazy';
    image.decoding = 'async';
    return true;
  };
  const makeStoryLink = (item,label=item.title) => {
    const link=make('a','home-publication-link',label);
    link.href=storyHref(item);
    return link;
  };
  const setDescription = (node,item) => {
    if (!node) return;
    const text=item.summary || item.description || '';
    node.textContent=text;
    node.hidden=!text;
  };
  const setPhotoCredit = (container,item) => {
    if (!container) return;
    let credit=$('.home-photo-credit',container);
    const text=typeof item.photoCredit==='string' ? item.photoCredit.trim() : '';
    if (!text) { credit?.remove(); return; }
    if (!credit) { credit=make('small','home-photo-credit');container.append(credit); }
    credit.textContent='Фото: '+text;
  };
  const yearFor = item => {
    if (Number.isInteger(item.year)) return String(item.year);
    const date=Date.parse(item.publishedAt || '');
    return Number.isFinite(date) ? String(new Date(date).getFullYear()) : '';
  };
  function updateMetaTime(card,item) {
    const time=$('time',card);
    if (!time) return;
    time.textContent=yearFor(item);
    const date=item.date || item.publishedAt;
    if (date) time.dateTime=date;
    else time.removeAttribute('datetime');
  }
  function hydrateDevelopment(items) {
    const slots=$$('.project-story',home).slice(0,homeSlotLimits.development);
    items.slice(0,slots.length).forEach((item,index)=>{
      const slot=slots[index], oldLink=$('.story-route',slot);
      if(oldLink)oldLink.replaceWith(makeStoryLink(item));
      setDescription($('.story-description',slot),item);
      const topic=$('.project-meta span',slot);if(topic)topic.textContent=item.topic || item.category;
      updateMetaTime(slot,item);
    });
  }
  function hydratePeople(items) {
    const visual=$('.people-visual',home), heroImage=$('.people-photo img',visual), note=$('.people-feature-note',visual);
    const storySlots=$$('.people-stories > .people-story',home);
    let listItems=items.slice();
    const lead=items[0];
    if(lead && homePhoto(lead) && heroImage && note) {
      setImage(heroImage,lead);
      heroImage.alt=homePhoto(lead).alt || lead.title;
      const label=$('.index',note),copy=$('span:last-child',note);
      if(label)label.textContent='01 / '+String(lead.topic || lead.category).toLocaleUpperCase('uk-UA');
      if(copy)copy.replaceChildren(makeStoryLink(lead));
      const footnote=$('.people-footnote',home),localCredit=$('span:first-child',footnote);
      const remainingLocalPhotos=items.length-1 < storySlots.length;
      if(localCredit) {
        localCredit.hidden=!remainingLocalPhotos;
        localCredit.textContent='Інші світлини: публікації Сергія Даніша у Facebook.';
      }
      setPhotoCredit(footnote,lead);
      const figure=$('.people-photo',visual);
      if(figure)figure.setAttribute('aria-label','Фото до публікації: '+lead.title);
      listItems=items.slice(1);
    }
    listItems.slice(0,storySlots.length).forEach((item,index)=>{
      const slot=storySlots[index],wrap=$('.v96-people-story-wrap',slot),image=wrap ? $('img',wrap) : null;
      const textRoot=wrap ? $('div',wrap) : $('div',slot);
      const type=$('.people-story-type',slot),title=$('h4',slot),description=$('.people-story-description',slot);
      const photo=homePhoto(item);
      if(image) {
        const hasPhoto=setImage(image,item);
        if(wrap) wrap.style.gridTemplateColumns=hasPhoto ? '' : 'minmax(0,1fr)';
      }
      if(type)type.textContent=item.topic || item.category;
      if(title)title.replaceChildren(makeStoryLink(item));
      setDescription(description,item);
      if(photo)setPhotoCredit(textRoot || slot,item);
      slot.setAttribute('aria-label',item.title);
    });
  }
  function hydrateEvents(items) {
    const lead=items[0], feature=$('.life-feature',home), featureImage=$('.life-feature-figure img',feature),visual=$('.life-visual',feature);
    if(lead && feature && featureImage) {
      const hasPhoto=setImage(featureImage,lead);
      if(visual)visual.hidden=!hasPhoto;
      feature.style.gridTemplateColumns=hasPhoto ? '' : 'minmax(0,1fr)';
      const title=$('.life-feature-copy h3',feature),description=$('.life-feature-text p',feature);
      if(title)title.replaceChildren(makeStoryLink(lead));
      setDescription(description,lead);
      const figure=$('.life-feature-figure',feature);
      if(figure) {
        let credit=$('.home-photo-credit',visual);
        const photoCredit=typeof lead.photoCredit==='string'?lead.photoCredit.trim():'';
        if(photoCredit) {
          if(!credit){credit=make('figcaption','home-photo-credit');figure.after(credit);}
          credit.textContent='Фото: '+photoCredit;
        } else credit?.remove();
      }
      feature.setAttribute('aria-label',lead.title);
    }
    const noteItem=items[1], note=$('.life-note-sport',home);
    if(noteItem && note) {
      const image=$('.life-mini-image img',note),title=$('h4',note),description=$('.life-note-description',note),category=$('.life-category',note);
      const hasPhoto=image ? setImage(image,noteItem) : false;
      const photoFigure=$('.life-mini-image',note);
      if(photoFigure)photoFigure.hidden=!hasPhoto;
      note.style.gridTemplateColumns=hasPhoto ? '' : 'minmax(0,1fr)';
      if(title)title.replaceChildren(makeStoryLink(noteItem));
      setDescription(description,noteItem);
      if(category)category.textContent=noteItem.topic || noteItem.category;
      if(description&&hasPhoto)setPhotoCredit(description.parentElement,noteItem);
      note.setAttribute('aria-label',noteItem.title);
    }
    const gallery=$$('.v96-event-card',home);
    items.slice(2,5).forEach((item,index)=>{
      const card=gallery[index],link=$('a',card),image=$('img',card),caption=$('figcaption',card),description=$('p',link);
      if(!card||!link)return;
      link.href=storyHref(item);
      link.setAttribute('aria-label','Переглянути матеріал: '+item.title);
      if(image)setImage(image,item);
      if(caption) {
        caption.replaceChildren(makeStoryLink(item));
        const credit=homePhoto(item)&&typeof item.photoCredit==='string'?item.photoCredit.trim():'';
        if(credit)caption.append(document.createTextNode(' · Фото: '+credit));
      }
      setDescription(description,item);
    });
    if(items.length) {
      const localCredit=$('.life-footnote span:first-child',home);
      if(localCredit) {
        localCredit.hidden=items.length>=homeSlotLimits.events;
        localCredit.textContent='Інші світлини: публікації Сергія Даніша у Facebook.';
      }
    }
  }
  function hydrateCooperation(items) {
    const stories=$$('.cooperation-editorial > .cooperation-story',home);
    items.slice(0,2).forEach((item,index)=>{
      const story=stories[index];if(!story)return;
      const image=$('.v94-coop-side img',story),title=$('strong',story),description=$('p',story),label=$('.cooperation-story-num',story);
      if(image)setImage(image,item);
      if(title)title.replaceChildren(makeStoryLink(item));
      setDescription(description,item);
      if(image&&homePhoto(item))setPhotoCredit(image.parentElement,item);
      if(label)label.textContent=String(index+1).padStart(2,'0')+' / '+String(item.topic || item.category).toLocaleUpperCase('uk-UA');
    });
    const gallery=$$('.v96-cooperation-gallery figure',home);
    items.slice(2,5).forEach((item,index)=>{
      const figure=gallery[index];if(!figure)return;
      const image=$('img',figure),caption=$('figcaption',figure);
      if(image)setImage(image,item);
      if(caption) {
        caption.replaceChildren(makeStoryLink(item));
        const credit=homePhoto(item)&&typeof item.photoCredit==='string' ? item.photoCredit.trim() : '';
        if(credit)caption.append(document.createTextNode(' · Фото: '+credit));
      }
    });
    if(items.length) {
      const localCredit=$('.cooperation-disclaimer',home);
      if(localCredit) {
        localCredit.hidden=items.length>=homeSlotLimits.cooperation;
        localCredit.textContent='Інші світлини: публікації Сергія Даніша у Facebook.';
      }
    }
  }
  function hydrateFeaturedHomepage() {
    hydrateDevelopment(featuredFor('development').slice(0,homeSlotLimits.development));
    hydratePeople(featuredFor('people').slice(0,homeSlotLimits.people));
    hydrateEvents(featuredFor('events').slice(0,homeSlotLimits.events));
    hydrateCooperation(featuredFor('cooperation').slice(0,homeSlotLimits.cooperation));
  }

  function routeToHomeFromPage() {
    $$('a[href^="#"]',header).forEach(link=>link.href=base+link.getAttribute('href'));
    const brand=$('.brand',header);if (brand) brand.href=base+'#top';
    header.classList.add('is-light');
  }
  function showPhoto(item) {
    const holder=$('.publication-placeholder',publicationView);
    if (!holder) return;
    const galleryHolder = (() => {
      let element = $('.strapi-publication-gallery', publicationView);
      if (!element) {
        element = make('div');
        element.className = 'strapi-publication-gallery';
        holder.after(element);
      }
      return element;
    })();
    const makeFigure = (photo, isCover = false) => {
      const figure=make('figure');
      const img=make('img');img.src=photo.src;img.width=photo.width||1200;img.height=photo.height||800;
      img.alt=photo.alt||item.title;img.loading='lazy';img.decoding='async';
      img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label','Відкрити фотографію: '+img.alt);
      img.sizes=isCover
        ? '(max-width:760px) calc(100vw - 46px), (max-width:1190px) 88vw, 1120px'
        : '(max-width:540px) calc(100vw - 46px), (max-width:800px) 44vw, (max-width:1190px) 28vw, 350px';
      figure.append(img);
      if(photo.caption)figure.append(make('figcaption',null,photo.caption));
      return figure;
    };
    const cover = item.photo?.approved ? item.photo : null;
    const photos = (item.gallery || []).filter(photo => photo?.src && photo.src !== cover?.src);
    holder.hidden = !cover;
    holder.classList.add('v81-publication-image');holder.removeAttribute('role');holder.removeAttribute('aria-label');
    holder.replaceChildren(...(cover ? [makeFigure(cover, true)] : []));
    galleryHolder.hidden = !photos.length;
    galleryHolder.replaceChildren(...photos.map(photo => makeFigure(photo)));
  }
  function showPublication(item) {
    document.documentElement.classList.add('publication-mode');
    home.hidden=true;archiveView.hidden=true;governanceView.hidden=true;publicationView.hidden=false;
    routeToHomeFromPage();
    const exists=Boolean(item);
    $('#pubTitle').textContent=exists?item.title:'Матеріал не знайдено';
    $('#pubCategory').textContent=exists?item.category:'Помилка';
    $('#pubTag').textContent=exists?[item.category,item.year].filter(Boolean).join(' / '):'Невідоме посилання';
    $('.publication-lede',publicationView).textContent=exists?item.description:'Матеріалу немає в каталозі.';
    $('.publication-notice',publicationView).hidden=exists;
    if (!exists) $('.publication-notice',publicationView).textContent='Спробуйте повернутися до архіву матеріалів.';
    const anchor=exists?(sectionForType[item.type]||'projects'):'projects';
    $('#pubHome').href = base + '#top';
    $('#pubBack').href = base + '#' + anchor;
    const projectsLink = $('#pubAll');
    projectsLink.hidden = exists && item.type !== 'project';
    projectsLink.href = base + '?view=projects';
    const body=$('#pubArticleBody'),sources=$('#pubSourceList');
    body.replaceChildren();sources.replaceChildren();
    body.hidden=!exists||!item.body?.length;
    const sourceLinks=exists?(item.sources||[]).map(source=>({title:source.title,url:safeHttpUrl(source.url)})).filter(source=>source.url):[];
    const sourceUrl=exists?safeHttpUrl(item.sourceUrl):'';
    if(sourceUrl&&!sourceLinks.some(source=>source.url===sourceUrl))sourceLinks.push({title:'Джерело',url:sourceUrl});
    const photoCredit=exists&&typeof item.photoCredit==='string'?item.photoCredit.trim():'';
    sources.hidden=!exists||(!sourceLinks.length&&!photoCredit);
    if(exists) {
      // Відсутність зображення не замінюємо великим порожнім блоком.
      showPhoto(item);
      (item.body||[]).forEach(p=>body.append(make('p',null,p)));
      if(sourceLinks.length) {
        sources.append(make('h2',null,'Джерела інформації'));
        sourceLinks.forEach(src=>{const a=make('a',null,src.title||'Джерело');a.href=src.url;a.target='_blank';a.rel='noopener noreferrer';sources.append(a);});

      }
      if(photoCredit)sources.append(make('p','publication-photo-credit','Фото: '+photoCredit));
    }
    document.title=(exists?item.title:'Матеріал не знайдено')+' – Коцюбинська громада';
    window.scrollTo(0,0);
  }
  function showArchive() {
    document.documentElement.classList.add('publication-mode');
    home.hidden=true;publicationView.hidden=true;governanceView.hidden=true;archiveView.hidden=false;
    routeToHomeFromPage();document.title='Усі проєкти – Коцюбинська громада';window.scrollTo(0,0);
  }
  function showGovernance() {
    document.documentElement.classList.add('publication-mode');
    home.hidden=true;publicationView.hidden=true;archiveView.hidden=true;governanceView.hidden=false;
    routeToHomeFromPage();
    if (head) {
      $('#authorityHeadName').textContent=head.name;
      $('#authorityHeadRole').textContent=head.role;
      $('#authorityHeadLink').href=head.url;
      const portrait=$('#authorityHeadPhoto'),credit=$('#authorityPhotoCredit');
      portrait.alt=`${head.name}, ${head.role}. Портрет зі сторінки у Facebook`;
      // Скрытый img с loading=lazy может никогда не начать загрузку.
      // Показываем его до назначения src; при ошибке вернётся fallback.
      portrait.loading='eager';
      portrait.hidden=false;
      portrait.addEventListener('load',()=>{portrait.hidden=false;credit.hidden=false;},{once:true});
      portrait.addEventListener('error',()=>{portrait.hidden=true;credit.hidden=true;},{once:true});
      portrait.src=head.localPhoto;
      credit.textContent=head.photoCredit+' ';
      const a=make('a',null,'Джерело ↗');a.href=head.photoSource;a.target='_blank';a.rel='noopener noreferrer';credit.append(a);
    }
    document.title='Влада – Коцюбинська громада';window.scrollTo(0,0);
  }

  if(params.has('story')) showPublication(byId.get(requestedStory));
  else if(requestedView==='projects')showArchive();
  else if(requestedView==='governance')showGovernance();
  else {
    hydrateHomepage();
    hydrateFeaturedHomepage();
    document.documentElement.classList.remove('publication-mode');
    home.hidden=false;publicationView.hidden=true;archiveView.hidden=true;governanceView.hidden=true;
    const menuLinks=$$('a[href^="#"]',header);
    // Подсвечиваем пункт только когда страница действительно прокручена к секции.
    const updateSection=()=>{
      if(search.isOpen())return;
      let activeId='';
      const guide=shell.getBoundingClientRect().bottom+Math.min(innerHeight*.28,180);
      for(const id of sectionIds){const section=document.getElementById(id);if(section&&section.getBoundingClientRect().top<=guide)activeId=id;}
      if(scrollY+innerHeight>=document.documentElement.scrollHeight-12)activeId='cooperation';
      menuLinks.forEach(link=>{
        if(link.getAttribute('href')==='#'+activeId && activeId)link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
      });
    };
    addEventListener('scroll',updateSection,{passive:true});updateSection();
  }

  // Корректируем отступ якоря с учётом высоты фиксированной шапки.
  function setAnchorOffset(){document.documentElement.style.setProperty('--anchor-offset',Math.ceil(shell.getBoundingClientRect().bottom+24)+'px');}
  setAnchorOffset();addEventListener('resize',setAnchorOffset,{passive:true});
  if('ResizeObserver' in window)new ResizeObserver(setAnchorOffset).observe(shell);
  const focusDestination=()=>{
    const id=decodeURIComponent(location.hash.slice(1)); const target=document.getElementById(headingIds[id]);
    if(target){target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}
  };
  addEventListener('hashchange',()=>requestAnimationFrame(focusDestination));
  if(location.hash&&!requestedStory&&!requestedView)requestAnimationFrame(()=>setTimeout(focusDestination,80));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&header.classList.contains('menu-visible')&&!search.isOpen())
      requestAnimationFrame(()=>menuToggle.focus({preventScroll:true}));
  },true);
})();
