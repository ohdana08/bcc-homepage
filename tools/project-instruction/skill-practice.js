(() => {
  const root = document.querySelector('#skill-practice');
  const pages = [...root.querySelectorAll('[data-skill-page]')];
  const menu = root.querySelector('select');
  const previous = root.querySelector('#skill-prev');
  const next = root.querySelector('#skill-next');
  const status = root.querySelector('#skill-status');

  function show(index) {
    menu.selectedIndex = index;
    pages.forEach((page, position) => { page.hidden = position !== index; });
    previous.disabled = index === 0;
    next.hidden = index === pages.length - 1;
    status.textContent = '';
  }

  menu.onchange = () => show(menu.selectedIndex);
  previous.onclick = () => show(menu.selectedIndex - 1);
  next.onclick = () => show(menu.selectedIndex + 1);
  for (const page of pages) {
    page.querySelector('[data-copy-skill]').onclick = async () => {
      const prompt = page.querySelector('[data-prompt]');
      try {
        await navigator.clipboard.writeText(prompt.textContent);
        status.textContent = '복사했어요. Claude Code 대화에 붙여 넣으세요.';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(prompt);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        status.textContent = '문장을 선택했어요. 복사해서 사용하세요.';
      }
    };
  }
})();
