// Раннее определение страницы для предотвращения мигания главной при загрузке.
if((p=>p.has('story')||['projects','governance'].includes(p.get('view')))(new URLSearchParams(location.search)))document.documentElement.classList.add('publication-mode');
