'use strict';

(() => {
  const symbols = [
    { face: '📚', label: '课本' }, { face: '✏️', label: '铅笔' },
    { face: '🎧', label: '耳机' }, { face: '🎒', label: '书包' },
    { face: '☕', label: '咖啡' }, { face: '🍀', label: '四叶草' }
  ];
  const memoryKey = 'xijian-memory-best-v1';
  const reactionKey = 'xijian-reaction-best-v1';
  const board = document.getElementById('memory-board');
  const memoryStatus = document.getElementById('memory-status');
  const pairScore = document.getElementById('memory-pairs');
  const moveScore = document.getElementById('memory-moves');
  const memoryBest = document.getElementById('memory-best');
  const reactionPad = document.getElementById('reaction-pad');
  const reactionTitle = document.getElementById('reaction-title-text');
  const reactionAction = document.getElementById('reaction-action');
  const reactionStatus = document.getElementById('reaction-status');
  const reactionBest = document.getElementById('reaction-best');
  const temporaryBest = new Map();

  function bestScore(key) {
    try {
      const value = Number(localStorage.getItem(key));
      if (value > 0 && Number.isInteger(value)) return Math.min(value, temporaryBest.get(key) ?? value);
    } catch {
      // In-memory scores still work when storage is blocked.
    }
    return temporaryBest.get(key) ?? null;
  }

  function saveBest(key, score) {
    const best = bestScore(key);
    if (best !== null && best <= score) return false;
    temporaryBest.set(key, score);
    try { localStorage.setItem(key, String(score)); } catch { /* Keep the current page's record. */ }
    renderBestScores();
    return true;
  }

  function renderBestScores() {
    const moves = bestScore(memoryKey);
    const milliseconds = bestScore(reactionKey);
    memoryBest.textContent = moves === null ? '最佳 · 暂无' : `最佳 · ${moves} 步`;
    reactionBest.textContent = milliseconds === null ? '最快 · 暂无' : `最快 · ${milliseconds} 毫秒`;
  }

  let first;
  let pairs;
  let moves;
  let flipBack = null;

  function setTile(tile, status) {
    tile.button.dataset.status = status;
    tile.button.textContent = status === 'closed' ? '?' : tile.symbol.face;
    const detail = { closed: '未翻开', open: tile.symbol.label, matched: `${tile.symbol.label}，已配对` };
    tile.button.setAttribute('aria-label', `第 ${tile.position} 张，${detail[status]}`);
    tile.button.setAttribute('aria-disabled', String(status !== 'closed'));
  }

  function updateMemoryScore() {
    pairScore.textContent = `${pairs} / ${symbols.length}`;
    moveScore.textContent = moves;
  }

  function flipTile(tile) {
    if (flipBack !== null || tile.button.dataset.status !== 'closed') return;
    setTile(tile, 'open');
    if (!first) {
      first = tile;
      memoryStatus.textContent = `翻到${tile.symbol.label}，再选一张牌。`;
      return;
    }

    const previous = first;
    first = null;
    moves += 1;
    if (previous.symbol === tile.symbol) {
      setTile(previous, 'matched');
      setTile(tile, 'matched');
      pairs += 1;
      memoryStatus.textContent = '配对成功，继续找下一对。';
      if (pairs === symbols.length) {
        const record = saveBest(memoryKey, moves);
        memoryStatus.textContent = `${moves} 步找齐了全部搭档！${record ? ' 创下新纪录。' : ''}`;
      }
    } else {
      memoryStatus.textContent = '这两张不一样，记住它们的位置。';
      flipBack = setTimeout(() => {
        setTile(previous, 'closed');
        setTile(tile, 'closed');
        flipBack = null;
        memoryStatus.textContent = '再翻两张试试。';
      }, 800);
    }
    updateMemoryScore();
  }

  function resetMemory() {
    clearTimeout(flipBack);
    flipBack = null;
    first = null;
    pairs = 0;
    moves = 0;
    const deck = [...symbols, ...symbols];
    for (let index = deck.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [deck[index], deck[swap]] = [deck[swap], deck[index]];
    }
    board.replaceChildren(...deck.map((symbol, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'memory-tile';
      const tile = { button, symbol, position: index + 1 };
      setTile(tile, 'closed');
      button.addEventListener('click', () => flipTile(tile));
      return button;
    }));
    memoryStatus.textContent = '任选两张牌开始。';
    updateMemoryScore();
  }

  let reactionTimer = null;
  let readyAt = 0;

  function showReaction(phase, title, action, status) {
    reactionPad.dataset.phase = phase;
    reactionTitle.textContent = title;
    reactionAction.textContent = action;
    reactionStatus.textContent = status;
  }

  function playReaction() {
    const phase = reactionPad.dataset.phase;
    if (phase === 'waiting') {
      clearTimeout(reactionTimer);
      reactionTimer = null;
      showReaction('early', '抢跑啦！', '再试一次', '这一轮没有计分，等按钮变绿再按。');
      return;
    }
    if (phase === 'ready') {
      const elapsed = Math.max(1, Math.round(performance.now() - readyAt));
      const record = saveBest(reactionKey, elapsed);
      showReaction('done', `${elapsed} 毫秒`, '再玩一轮', record ? `新纪录，${elapsed} 毫秒！` : `本轮用时 ${elapsed} 毫秒。`);
      return;
    }

    showReaction('waiting', '等灯变绿', '先别按', '准备中，等到绿灯再按。');
    reactionTimer = setTimeout(() => {
      reactionTimer = null;
      readyAt = performance.now();
      showReaction('ready', '绿灯亮了！', '现在按', '现在按！');
    }, 1400 + Math.random() * 2500);
  }

  document.getElementById('memory-reset').addEventListener('click', resetMemory);
  reactionPad.addEventListener('click', playReaction);
  reactionPad.addEventListener('keydown', event => {
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !['waiting', 'ready'].includes(reactionPad.dataset.phase)) return;
    clearTimeout(reactionTimer);
    reactionTimer = null;
    showReaction('idle', '准备好了吗？', '点击开始', '离开过页面，请重新开始这一轮。');
  });
  window.addEventListener('storage', event => {
    if (event.key === memoryKey || event.key === reactionKey) renderBestScores();
  });

  renderBestScores();
  resetMemory();
})();
