(() => {
  const filterButtons = document.querySelectorAll('.filter-btn');
  const cards = document.querySelectorAll('.project-card');

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-filter') || 'all';
      filterButtons.forEach((b) => {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      cards.forEach((card) => {
        const cat = card.getAttribute('data-category');
        card.hidden = target !== 'all' && cat !== target;
      });
    });
  });

  const copyBtn = document.getElementById('copy-email-btn');
  const statusEl = document.getElementById('copy-status');

  if (copyBtn && statusEl) {
    copyBtn.addEventListener('click', async () => {
      const email = copyBtn.getAttribute('data-email') || '';
      try {
        await navigator.clipboard.writeText(email);
        statusEl.textContent = `Copied ${email} to clipboard.`;
      } catch {
        statusEl.textContent = `Direct email: ${email}`;
      }
    });
  }
})();
