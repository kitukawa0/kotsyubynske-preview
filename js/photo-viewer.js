(() => {
  'use strict';

  const viewer = document.getElementById('photoViewer');
  const viewerImage = document.getElementById('photoViewerImage');
  const caption = document.getElementById('photoViewerCaption');
  const closeButton = viewer.querySelector('.photo-viewer-close');
  const images = document.querySelectorAll(
    '.people-visual img, .people-stories img, .cooperation-editorial img, .v96-cooperation-gallery img'
  );

  function openImage(image) {
    viewerImage.src = image.currentSrc || image.src;
    viewerImage.alt = image.alt;
    caption.textContent = image.alt;
    viewer.showModal();
    closeButton.focus();
  }

  function closeViewer() {
    if (viewer.open) viewer.close();
  }

  images.forEach(image => {
    if (image.closest('a[href]')) return;
    image.tabIndex = 0;
    image.setAttribute('role', 'button');
    image.setAttribute('aria-label', 'Відкрити фотографію: ' + image.alt);
    image.addEventListener('click', () => openImage(image));
    image.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      openImage(image);
    });
  });

  document.addEventListener('click', event => {
    const image = event.target.closest('#publicationView .v81-publication-image img, #publicationView .strapi-publication-gallery img');
    if (image) openImage(image);
  });
  document.addEventListener('keydown', event => {
    const image = event.target.closest?.('#publicationView .v81-publication-image img, #publicationView .strapi-publication-gallery img');
    if (!image || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    openImage(image);
  });

  closeButton.addEventListener('click', closeViewer);
  viewer.addEventListener('click', event => {
    if (event.target === viewer) closeViewer();
  });
})();
