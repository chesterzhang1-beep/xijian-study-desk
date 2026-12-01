'use strict';

const icons = {
  book: '<path d="M3 5.5c3-1.5 6-1 9 1v14c-3-2-6-2.5-9-1V5.5Zm18 0c-3-1.5-6-1-9 1v14c3-2 6-2.5 9-1V5.5Z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  list: '<path d="m3 7 1.5 1.5L7 6m-4 7 1.5 1.5L7 12m-4 7 1.5 1.5L7 18M10 7h11m-11 6h11m-11 6h11"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  spark: '<path d="M12 2c0 6-4 10-10 10 6 0 10 4 10 10 0-6 4-10 10-10-6 0-10-4-10-10Z"/>',
  device: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M3 10h18"/>',
  game: '<path d="M7.5 7h9a4 4 0 0 1 3.8 3l1.4 5a2.4 2.4 0 0 1-4 2.3L15 15H9l-2.7 2.3a2.4 2.4 0 0 1-4-2.3l1.4-5a4 4 0 0 1 3.8-3Z"/><path d="M8 9.5v4m-2-2h4m5.5 0h.1m2.4-1.5h.1"/>',
  cards: '<rect x="7" y="4" width="12" height="16" rx="2"/><path d="M7 6H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h9m-2-12 2 3-2 3-2-3 2-3Z"/>',
  bolt: '<path d="m13 2-8 12h6l-1 8 9-12h-6l1-8Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  play: '<path d="m8 5 11 7-11 7V5Z"/>',
  pause: '<path d="M9 5v14m6-14v14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  reset: '<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6"/>',
  pencil: '<path d="m14 6 4 4M4 20l1-5L16 4a2.8 2.8 0 0 1 4 4L9 19l-5 1Z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'
};

function drawIcon(element, name = element.dataset.icon) {
  element.innerHTML = `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
}

const byId = id => document.getElementById(id);
const select = query => [...document.querySelectorAll(query)];
const pad = value => String(value).padStart(2, '0');
const modes = { focus: { seconds: 1500, label: '专注时间' }, break: { seconds: 300, label: '短休息' } };
const storageKey = 'xijian-study-desk-v1';
const list = byId('task-list');
const dialog = byId('task-dialog');
const taskForm = byId('task-form');
const timerToggle = byId('timer-toggle');
const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });
const shortDate = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' });

function dayKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function relativeDate(days = 0) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return dayKey(date);
}

function newTimer(mode = 'focus') {
  return { mode, remaining: modes[mode].seconds, endsAt: null };
}

function initialState() {
  return {
    tasks: [
      { id: 'sample-1', title: '完成第三章习题', course: '高等数学', due: relativeDate(), done: false },
      { id: 'sample-2', title: '整理英语小组展示提纲', course: '大学英语', due: relativeDate(1), done: false },
      { id: 'sample-3', title: '阅读论文并记录三条要点', course: '社会学导论', due: relativeDate(3), done: false },
      { id: 'sample-4', title: '下载本周实验资料', course: '计算机基础', due: relativeDate(-1), done: true }
    ],
    focusMinutes: {},
    timer: newTimer()
  };
}

function readState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return saved && Array.isArray(saved.tasks) && saved.focusMinutes && modes[saved.timer?.mode] ? saved : null;
  } catch {
    return null;
  }
}

let state = readState() ?? initialState();
let filter = 'all';
let editing = null;
let assistMode = 'plan';
let toastTimeout;
let storageAlertShown = false;
let displayedDay;

function notify(message) {
  const toast = byId('toast');
  clearTimeout(toastTimeout);
  toast.textContent = message;
  toastTimeout = setTimeout(() => { toast.textContent = ''; }, 3600);
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    if (!storageAlertShown) notify('浏览器未允许本地保存，刷新后本次更改可能丢失。');
    storageAlertShown = true;
  }
}

function setPressed(buttons, item) {
  buttons.forEach(button => button.setAttribute('aria-pressed', String(button === item)));
}

function refreshDate() {
  const date = new Date();
  const hour = date.getHours();
  displayedDay = dayKey(date);
  byId('today').textContent = dateFormat.format(date);
  byId('today').dateTime = displayedDay;
  byId('greeting').textContent = hour < 6 || hour >= 18 ? '晚上好' : hour < 12 ? '上午好' : '下午好';
}

function updateMetrics() {
  const completed = state.tasks.filter(task => task.done).length;
  byId('pending-count').textContent = state.tasks.length - completed;
  byId('done-count').textContent = completed;
  byId('focus-count').textContent = state.focusMinutes[relativeDate()] ?? 0;
  byId('task-progress').textContent = `已完成 ${completed} / ${state.tasks.length} 项任务`;
  byId('progress').max = Math.max(1, state.tasks.length);
  byId('progress').value = completed;
}

function taskRow(task, today, tomorrow) {
  const row = document.createElement('li');
  row.className = task.done ? 'task-row done' : 'task-row';
  const check = document.createElement('input');
  check.type = 'checkbox';
  check.id = `complete-${task.id}`;
  check.checked = task.done;
  check.addEventListener('change', () => {
    task.done = check.checked;
    save();
    renderTasks();
    (byId(check.id) ?? document.querySelector('[data-filter][aria-pressed="true"]')).focus();
  });

  const label = document.createElement('label');
  label.htmlFor = check.id;
  label.className = 'task-name';
  const name = document.createElement('span');
  name.textContent = task.title;
  label.append(name);
  if (task.course) {
    const course = document.createElement('small');
    course.textContent = task.course;
    label.append(course);
  }

  const date = document.createElement('time');
  date.dateTime = task.due;
  date.title = task.due;
  date.className = !task.done && task.due <= today ? 'deadline urgent' : 'deadline';
  const overdue = !task.done && task.due < today;
  date.textContent = overdue ? '已逾期' : task.due === today ? '今天' : task.due === tomorrow ? '明天' : shortDate.format(new Date(`${task.due}T12:00:00`));

  const edit = document.createElement('button');
  edit.dataset.icon = 'pencil';
  edit.type = 'button';
  edit.className = 'edit-task';
  edit.title = '编辑任务';
  edit.setAttribute('aria-label', `编辑：${task.title}`);
  drawIcon(edit, 'pencil');
  edit.addEventListener('click', () => openTask(task));
  row.append(check, label, date, edit);
  return row;
}

function renderTasks() {
  const today = relativeDate();
  const tomorrow = relativeDate(1);
  const tasks = state.tasks.filter(task => filter === 'all' || task.done === (filter === 'done'));
  tasks.sort((a, b) => a.due.localeCompare(b.due));
  list.replaceChildren(...tasks.map(task => taskRow(task, today, tomorrow)));
  if (tasks.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = { all: '还没有课程任务。', pending: '待办已清空。', done: '还没有已完成的任务。' }[filter];
    list.append(empty);
  }
  updateMetrics();
}

function openTask(task = null) {
  editing = task?.id ?? null;
  byId('dialog-title').textContent = task ? '编辑任务' : '新建任务';
  byId('task-title').value = task?.title ?? '';
  byId('task-title').setCustomValidity('');
  byId('task-course').value = task?.course ?? '';
  byId('task-date').value = task?.due ?? relativeDate();
  byId('delete-task').hidden = !task;
  dialog.showModal();
}

function commitTask(event) {
  event.preventDefault();
  const input = byId('task-title');
  const title = input.value.trim();
  if (!title) {
    input.setCustomValidity('请输入任务名称。');
    input.reportValidity();
    return;
  }
  const fields = { title, course: byId('task-course').value.trim(), due: byId('task-date').value };
  const task = state.tasks.find(item => item.id === editing);
  if (task) {
    Object.assign(task, fields);
  } else {
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    state.tasks.push({ ...fields, id, done: false });
    if (filter === 'done') document.querySelector('[data-filter="all"]').click();
  }
  save();
  dialog.close();
  renderTasks();
  notify(task ? '任务已更新' : '任务已添加');
}

function deleteTask() {
  state.tasks = state.tasks.filter(task => task.id !== editing);
  save();
  dialog.close();
  renderTasks();
  document.querySelector('#tasks [data-add]').focus();
  notify('任务已删除');
}

function remainingSeconds(timer) {
  return timer.endsAt ? Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000)) : timer.remaining;
}

function renderTimer(announce = true) {
  let timer = state.timer;
  let seconds = remainingSeconds(timer);
  if (timer.endsAt && seconds === 0) {
    const latest = readState();
    if (latest) {
      state = latest;
      timer = state.timer;
      seconds = remainingSeconds(timer);
    }
    if (timer.endsAt && seconds === 0) {
      if (timer.mode === 'focus') {
        const completedDay = dayKey(new Date(timer.endsAt));
        state.focusMinutes[completedDay] = (state.focusMinutes[completedDay] ?? 0) + modes.focus.seconds / 60;
      }
      state.timer = timer = { ...timer, remaining: 0, endsAt: null };
      save();
      updateMetrics();
      if (announce) notify(timer.mode === 'focus' ? '完成一轮专注，可以休息一下。' : '短休息结束。');
    }
  }

  const display = `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
  const clock = byId('timer-clock');
  if (clock.textContent !== display) clock.textContent = display;
  byId('timer-label').textContent = seconds === 0 ? '本轮已结束' : modes[timer.mode].label;
  document.querySelector('.timer-dial').style.setProperty('--elapsed', `${100 * (1 - seconds / modes[timer.mode].seconds)}%`);
  const action = timer.endsAt ? '暂停' : seconds === 0 || seconds === modes[timer.mode].seconds ? '开始' : '继续';
  const text = timerToggle.lastElementChild;
  if (text.textContent !== action) {
    text.textContent = action;
    drawIcon(timerToggle.firstElementChild, timer.endsAt ? 'pause' : 'play');
  }
  select('[data-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === timer.mode)));
}

function toggleTimer() {
  renderTimer();
  const timer = state.timer;
  if (timer.endsAt) {
    timer.remaining = remainingSeconds(timer);
    timer.endsAt = null;
  } else {
    timer.remaining ||= modes[timer.mode].seconds;
    timer.endsAt = Date.now() + timer.remaining * 1000;
  }
  save();
  renderTimer();
}

const assistantModes = {
  plan: {
    placeholder: '例如：周五前完成 1500 字的社会学论文，今天有 45 分钟。',
    steps: ['圈出交付要求：格式、篇幅、截止时间，以及老师最看重的评分标准。', '用 10 分钟列出需要查找的资料和产出大纲，标记最不确定的一处。', '安排一个 25 分钟的专注时段，先完成一个能交给同学看的小成果。', '把余下步骤写进课程任务，留出修改和提交的时间。'],
    instruction: '将作业拆成可执行步骤。每步给出具体产出和预估耗时，并给我一个今天就能完成的最小步骤。帮助我理解和规划，让我自己完成作业。'
  },
  review: {
    placeholder: '例如：下周二考线性代数，每天可以复习 40 分钟，特征值不熟。',
    steps: ['合上资料做一轮快速回忆，写下能独立讲清的内容和容易卡住的题型。', '优先练习卡住的部分：先做一道基础题，再做一道变式题。', '把做错的原因写成一道自测题，第二天从这道题开始。', '在考前安排一次限时模拟，最后用错题单补漏。'],
    instruction: '按剩余天数和每日可用时间设计复习计划。安排主动回忆、练习和间隔复习，并给出三个用于自测的问题。如果时间信息不足，请先说明你的假设。'
  },
  clarify: {
    placeholder: '例如：我会求导，但分不清偏导数和全微分，能用具体例子解释吗？',
    steps: ['先写下你对概念的理解，并指出最困惑的一个词或步骤。', '找一个最小例子，标记已知条件、使用规则和最后结论。', '用自己的话解释一遍，再找一个不满足条件的反例。', '独立完成一道同类题，回看哪一步仍需要提示。'],
    instruction: '先用直白语言解释相关概念，再给一个逐步推导的例子和一个容易混淆的反例。最后给我一道练习题，等我尝试后再给提示。'
  }
};

function buildDraft(event) {
  event.preventDefault();
  const input = byId('assistant-input');
  const topic = input.value.trim();
  if (!topic) {
    input.setCustomValidity('请填写具体的学习目标。');
    input.reportValidity();
    return;
  }
  const mode = assistantModes[assistMode];
  byId('assistant-topic').textContent = topic;
  byId('assistant-steps').replaceChildren(...mode.steps.map(step => {
    const item = document.createElement('li');
    item.textContent = step;
    return item;
  }));
  byId('assistant-prompt').textContent = `你是我的大学学习教练。请用中文，根据以下目标帮助我。\n\n我的学习目标：${topic}\n\n${mode.instruction}`;
  byId('assistant-result').hidden = false;
  notify('学习草稿已生成');
}

async function copyPrompt() {
  const prompt = byId('assistant-prompt');
  try {
    await navigator.clipboard.writeText(prompt.textContent);
    notify('AI 提问已复制，可粘贴到 ChatGPT。');
  } catch {
    prompt.closest('details').open = true;
    const range = document.createRange();
    range.selectNodeContents(prompt);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    notify('已选中 AI 提问，请手动复制。');
  }
}

select('[data-icon]').forEach(element => drawIcon(element));
select('[data-add]').forEach(button => button.addEventListener('click', () => openTask()));
select('[data-filter]').forEach(button => button.addEventListener('click', () => {
  filter = button.dataset.filter;
  setPressed(select('[data-filter]'), button);
  renderTasks();
}));
select('[data-mode]').forEach(button => button.addEventListener('click', () => {
  if (button.dataset.mode === state.timer.mode) return;
  renderTimer();
  state.timer = newTimer(button.dataset.mode);
  save();
  renderTimer();
}));
select('[data-assist]').forEach(button => button.addEventListener('click', () => {
  assistMode = button.dataset.assist;
  setPressed(select('[data-assist]'), button);
  byId('assistant-input').placeholder = assistantModes[assistMode].placeholder;
  byId('assistant-result').hidden = true;
}));
byId('assistant-input').addEventListener('input', event => {
  event.target.setCustomValidity('');
  byId('assistant-result').hidden = true;
});
byId('assistant-form').addEventListener('submit', buildDraft);
byId('copy-prompt').addEventListener('click', copyPrompt);
byId('task-title').addEventListener('input', event => event.target.setCustomValidity(''));
taskForm.addEventListener('submit', commitTask);
byId('cancel-dialog').addEventListener('click', () => dialog.close());
byId('close-dialog').addEventListener('click', () => dialog.close());
byId('delete-task').addEventListener('click', deleteTask);
timerToggle.addEventListener('click', toggleTimer);
byId('timer-reset').addEventListener('click', () => {
  state.timer = newTimer(state.timer.mode);
  save();
  renderTimer();
});

function syncNav() {
  const destination = location.hash || '#overview';
  select('.rail nav a').forEach(link => {
    if (link.hash === destination) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

window.addEventListener('hashchange', syncNav);
window.addEventListener('storage', event => {
  if (event.key !== storageKey) return;
  const updated = readState();
  if (!updated) return;
  state = updated;
  renderTasks();
  renderTimer(false);
});

refreshDate();
syncNav();
renderTasks();
renderTimer(false);
setInterval(() => {
  if (displayedDay !== relativeDate()) {
    refreshDate();
    renderTasks();
  }
  renderTimer();
}, 250);
