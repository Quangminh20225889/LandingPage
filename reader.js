(() => {
  const PAGE_COUNT = 15;

  function loadPageFlip() {
    if (window.St?.PageFlip) return Promise.resolve();

    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'page-flip.browser.min.js';
      script.onload = resolve;
      script.onerror = () => reject(new Error('Không thể tải StPageFlip.'));
      document.head.append(script);
    });
  }

  function startReader() {
    const book = document.querySelector('.book');
    const viewport = document.querySelector('.viewport');
    const source = document.querySelector('.print-book');
    const pages = [...source.querySelectorAll(':scope > .page')];
    const prev = document.querySelector('#prev');
    const next = document.querySelector('#next');
    const range = document.querySelector('#range');
    const counter = document.querySelector('.counter');
    const design = getComputedStyle(book);
    const pageWidth = parseFloat(design.getPropertyValue('--w'));
    const pageHeight = parseFloat(design.getPropertyValue('--h'));

    if (pages.length !== PAGE_COUNT) {
      throw new Error(`Cần ${PAGE_COUNT} trang, nhưng tìm thấy ${pages.length}.`);
    }

    const sheets = pages.map((page) => {
      const sheet = document.createElement('div');
      sheet.className = 'flip-page';
      if (page.dataset.density) sheet.dataset.density = page.dataset.density;
      sheet.append(page);
      book.append(sheet);
      return sheet;
    });
    source.remove();

    // Size the viewport before PageFlip measures it, including on window resize.
    resizeViewport();
    window.addEventListener('resize', resizeViewport);

    const pageFlip = new St.PageFlip(book, {
      width: pageWidth,
      height: pageHeight,
      size: 'stretch',
      minWidth: 280,
      maxWidth: pageWidth,
      minHeight: 397,
      maxHeight: pageHeight,
      startPage: 0,
      autoSize: true,
      showCover: true,
      usePortrait: true,
      drawShadow: true,
      maxShadowOpacity: 0.35,
      flippingTime: 1000,
      useMouseEvents: true,
      showPageCorners: false,
      disableFlipByClick: true,
      mobileScrollSupport: true,
      swipeDistance: 24,
      startZIndex: 10
    });

    pageFlip.loadFromHTML(sheets);
    syncPageScale();
    pageFlip.on('init', syncPageScale);
    window.addEventListener('resize', syncPageScale);

    let locked = false;
    let pointerStart = null;

    function resizeViewport() {
      const portrait = window.innerWidth < 760;
      const availableWidth = Math.max(280, window.innerWidth - (portrait ? 16 : 32));
      const availableHeight = Math.max(397, window.innerHeight - (portrait ? 108 : 126));
      const maxWidth = portrait ? pageWidth : pageWidth * 2;
      const ratio = maxWidth / pageHeight;
      const width = Math.min(availableWidth, availableHeight * ratio, maxWidth);
      const height = width / ratio;

      viewport.style.width = `${Math.round(width)}px`;
      viewport.style.height = `${Math.round(height)}px`;
    }

    function syncPageScale() {
      const bounds = pageFlip.getBoundsRect();
      const scale = Math.min(bounds.pageWidth / pageWidth, bounds.height / pageHeight);
      // Inherit one scale on every sheet, including PageFlip's temporary faces.
      book.style.setProperty('--page-scale', scale);
    }

    function visiblePages(index = pageFlip.getCurrentPageIndex()) {
      const orientation = pageFlip.getOrientation();
      if (index === 0 || orientation === 'portrait') return [index + 1];

      const first = index % 2 === 0 ? index : index + 1;
      return first < PAGE_COUNT ? [first, first + 1] : [PAGE_COUNT];
    }

    function updateControls(index = pageFlip.getCurrentPageIndex()) {
      const shown = visiblePages(index);
      const animating = locked && pageFlip.getState() === 'flipping';
      const atEnd = shown[shown.length - 1] >= PAGE_COUNT;
      viewport.classList.toggle('is-closed', index === 0);
      counter.textContent = `${shown.join('–')} / ${PAGE_COUNT}`;
      range.value = shown[0];
      prev.disabled = animating || index <= 0;
      next.disabled = animating || atEnd;
    }

    function navigate(direction) {
      if (locked && pageFlip.getState() === 'flipping') return;
      locked = false;
      const index = pageFlip.getCurrentPageIndex();
      const atEnd = visiblePages(index).at(-1) >= PAGE_COUNT;
      if ((direction > 0 && atEnd) || (direction < 0 && index <= 0)) return;

      locked = true;
      updateControls(index);
      if (direction > 0 && index === 0) viewport.classList.remove('is-closed');
      if (direction > 0) pageFlip.flipNext('top');
      else pageFlip.flipPrev('top');
    }

    pageFlip.on('changeState', (event) => {
      if (event.data === 'flipping') locked = true;
      if (event.data === 'read') locked = false;
      updateControls();
    });

    pageFlip.on('flip', (event) => {
      // A closed hard cover should only move on an intentional click or drag.
      pageFlip.getSettings().showPageCorners = event.data !== 0;
      locked = false;
      updateControls(event.data);
    });
    pageFlip.on('changeOrientation', () => {
      syncPageScale();
      updateControls();
    });

    prev.addEventListener('click', () => navigate(-1));
    next.addEventListener('click', () => navigate(1));

    range.addEventListener('change', () => {
      if (locked && pageFlip.getState() === 'flipping') return;
      locked = false;
      const target = Number(range.value) - 1;
      if (target === pageFlip.getCurrentPageIndex()) return;
      locked = true;
      pageFlip.flip(target, 'top');
    });

    book.addEventListener('pointerdown', (event) => {
      pointerStart = { x: event.clientX, y: event.clientY, time: performance.now() };
    });

    book.addEventListener('pointerup', (event) => {
      if (!pointerStart || event.pointerType === 'touch') {
        pointerStart = null;
        return;
      }

      const distance = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
      const elapsed = performance.now() - pointerStart.time;
      pointerStart = null;
      if (distance > 8 || elapsed > 500 || locked) return;

      const index = pageFlip.getCurrentPageIndex();
      if (index === 0) {
        navigate(1);
        return;
      }

      const rect = book.getBoundingClientRect();
      navigate(event.clientX < rect.left + rect.width / 2 ? -1 : 1);
    });

    book.addEventListener('pointercancel', () => { pointerStart = null; });

    document.addEventListener('keydown', (event) => {
      if (event.target.matches('input, button')) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        navigate(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        navigate(-1);
      }
    });

    document.querySelector('#print').addEventListener('click', () => {
      const printBook = document.createElement('section');
      printBook.className = 'print-book is-print-copy';
      pages.forEach((page) => printBook.append(page.cloneNode(true)));
      document.body.append(printBook);
      window.addEventListener('afterprint', () => printBook.remove(), { once: true });
      window.print();
    });
    updateControls(0);
  }

  loadPageFlip().then(startReader).catch((error) => {
    console.error(error);
    document.querySelector('.counter').textContent = 'Lỗi tải sách';
  });
})();
