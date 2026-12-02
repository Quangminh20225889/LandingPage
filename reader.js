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
    const hint = document.querySelector('.hint');
    const desktopHint = hint.textContent;
    const mobile = window.matchMedia('(max-width: 759px)');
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
    let flipSettings;
    resizeViewport();
    window.addEventListener('resize', resizeViewport);

    const pageFlip = new St.PageFlip(book, {
      width: pageWidth,
      height: pageHeight,
      size: 'stretch',
      minWidth: mobile.matches ? 380 : 280,
      maxWidth: pageWidth,
      minHeight: 397,
      maxHeight: pageHeight,
      startPage: 0,
      autoSize: true,
      showCover: true,
      usePortrait: true,
      drawShadow: !mobile.matches,
      maxShadowOpacity: 0.35,
      flippingTime: mobile.matches ? 480 : 1000,
      useMouseEvents: true,
      showPageCorners: false,
      disableFlipByClick: !mobile.matches,
      mobileScrollSupport: true,
      swipeDistance: 24,
      startZIndex: 10
    });

    flipSettings = pageFlip.getSettings();
    pageFlip.loadFromHTML(sheets);
    syncPageScale();
    pageFlip.on('init', syncPageScale);
    window.addEventListener('resize', syncPageScale);

    let locked = false;
    let pointerStart = null;
    let mobileBackFrom = null;

    function resizeViewport() {
      const portrait = mobile.matches;
      if (flipSettings) flipSettings.minWidth = portrait ? 380 : 280;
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
      const settings = pageFlip.getSettings();
      settings.drawShadow = !mobile.matches;
      settings.flippingTime = mobile.matches ? 480 : 1000;
      settings.showPageCorners = !mobile.matches && pageFlip.getCurrentPageIndex() !== 0;
      // Portrait's programmatic flipPrev starts outside the engine's corner hit area.
      settings.disableFlipByClick = !mobile.matches;
      hint.textContent = mobile.matches ? 'Chạm nửa trái để lùi · Chạm nửa phải để tiến' : desktopHint;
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

    function updateControls(index = pageFlip.getCurrentPageIndex(), state = pageFlip.getState()) {
      index = mobileBackFrom ?? index;
      const shown = visiblePages(index);
      const animating = state === 'flipping';
      const atEnd = shown[shown.length - 1] >= PAGE_COUNT;
      viewport.classList.toggle('is-closed', index === 0);
      counter.textContent = `${shown.join('–')} / ${PAGE_COUNT}`;
      range.value = shown[0];
      range.disabled = mobile.matches && animating;
      prev.disabled = animating || index <= 0;
      next.disabled = animating || atEnd;
    }

    function animateMobileBack(index) {
      // In portrait, flipPrev draws the incoming sheet with different geometry.
      // Replay the previous sheet's forward fold in reverse instead.
      mobileBackFrom = index;
      pageFlip.turnToPage(index - 1);

      const controller = pageFlip.getFlipController();
      const { left, top, pageWidth, height } = pageFlip.getBoundsRect();
      const corner = { x: left + 2 * pageWidth - 10, y: top + 1 };
      if (!controller.start(corner)) {
        mobileBackFrom = null;
        updateControls();
        return;
      }

      const inset = height / 10;
      const open = { x: pageWidth - inset, y: inset };
      // Start one pixel inside the forward path. The fully flat endpoint
      // produces a degenerate clip polygon in StPageFlip.
      const folded = { x: 1 - pageWidth, y: inset / (open.x + pageWidth) };
      controller.setState('flipping');
      controller.do(folded);
      controller.animateFlippingTo(folded, open, false);
    }

    function navigate(direction) {
      const index = pageFlip.getCurrentPageIndex();
      if (mobile.matches) {
        const target = index + direction;
        if (pageFlip.getState() !== 'read' || target < 0 || target >= PAGE_COUNT) return;
        if (direction < 0) {
          animateMobileBack(index);
          return;
        }

        pageFlip.flipNext('top');

        // If the engine declines the animation, still honor the tap.
        if (pageFlip.getState() === 'read' && pageFlip.getCurrentPageIndex() === index) {
          pageFlip.turnToPage(target);
        }
        return;
      }

      if (locked && pageFlip.getState() === 'flipping') return;
      locked = false;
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
      if (event.data === 'read') {
        locked = false;
        mobileBackFrom = null;
      }
      // StPageFlip emits this event before assigning its new state.
      updateControls(undefined, event.data);
    });

    pageFlip.on('flip', (event) => {
      // A closed hard cover should only move on an intentional click or drag.
      pageFlip.getSettings().showPageCorners = !mobile.matches && event.data !== 0;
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
      const target = Number(range.value) - 1;
      if (mobile.matches) {
        pageFlip.turnToPage(target);
        return;
      }

      if (locked && pageFlip.getState() === 'flipping') return;
      locked = false;
      if (target === pageFlip.getCurrentPageIndex()) return;
      locked = true;
      pageFlip.flip(target, 'top');
    });

    // Mobile uses taps exclusively. Keep engine gestures active on desktop.
    for (const type of ['touchstart', 'mousedown']) {
      book.addEventListener(type, (event) => {
        if (mobile.matches) event.stopPropagation();
      }, { capture: true, passive: true });
    }

    book.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      pointerStart = { x: event.clientX, y: event.clientY, time: performance.now() };
    });

    book.addEventListener('pointerup', (event) => {
      if (!pointerStart || !event.isPrimary) return;

      const dx = event.clientX - pointerStart.x;
      const dy = event.clientY - pointerStart.y;
      const distance = Math.hypot(dx, dy);
      const elapsed = performance.now() - pointerStart.time;
      pointerStart = null;
      if (distance > 8 || elapsed > 500) return;
      const rect = book.getBoundingClientRect();
      const direction = event.clientX < rect.left + rect.width / 2 ? -1 : 1;
      if (mobile.matches) {
        navigate(direction);
        return;
      }
      if (event.pointerType === 'touch' || locked) return;
      navigate(pageFlip.getCurrentPageIndex() === 0 ? 1 : direction);
    });

    book.addEventListener('pointercancel', (event) => {
      if (event.isPrimary) pointerStart = null;
    });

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
