'use strict';
const byId = id => document.getElementById(id);
const auth = document.querySelector('.registry').dataset.auth === 'true';
const blood = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const statusNames = { planned: 'Запланирован', done: 'Выполнен', cancelled: 'Отменён' };
const labels = {
  donors: { name: 'ФИО', bloodType: 'Группа крови' },
  centers: { name: 'Название', address: 'Адрес' },
  appointments: { donorId: 'Донор', centerId: 'Центр', date: 'Дата', time: 'Время', status: 'Статус' }
};
let key, page, descending, sequence = 0, current, lookups;
const editor = byId('editor');
async function request(path, method = 'GET', body) {
  const url = new URL('/api/' + path, location.origin);
  if (auth && method !== 'GET') url.searchParams.set('auth', '1');
  const response = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {},
    body: JSON.stringify(body) });
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) throw new Error(response.status + ' · ' + data.error.message);
  return data;
}
async function all(resource) {
  const items = [];
  for (let n = 1; ; n++) {
    const result = await request(resource + '?limit=100&page=' + n);
    items.push(...result.items);
    if (!result.items.length || items.length >= result.total) return items;
  }
}
function selectTab(name) {
  key = name;
  descending = false;
  byId('search').value = '';
  byId('search').hidden = key === 'appointments';
  byId('search').placeholder = key === 'donors' ? 'Поиск по ФИО' : 'Поиск по названию';
  byId('filter').hidden = key === 'centers';
  byId('filter').replaceChildren(new Option(key === 'donors' ? 'Все группы' : 'Все статусы', ''));
  for (const value of key === 'donors' ? blood : Object.keys(statusNames))
    byId('filter').add(new Option(statusNames[value] || value, value));
  for (const button of byId('tabs').children) button.setAttribute('aria-pressed', button.dataset.key === key);
  load(1);
}
function display(field, value) {
  if (field === 'status') return statusNames[value];
  if (field === 'date') return value.split('-').reverse().join('.');
  return lookups[field]?.find(x => x.id === value)?.name || value;
}
function card(item) {
  const article = document.createElement('article');
  const info = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = item.name || display('donorId', item.donorId);
  const line = document.createElement('div');
  line.className = 'muted';
  line.textContent = ['№ ' + item.id, ...Object.keys(labels[key]).filter(k => !['name', 'donorId'].includes(k))
    .map(k => display(k, item[k]))].join(' · ');
  info.append(title, line);
  article.append(info);
  function action(text, handler, cls = '') {
    const b = document.createElement('button');
    b.textContent = text;
    b.className = cls;
    b.onclick = () => handler().catch(e => byId('notice').textContent = e.message);
    article.append(b);
  }
  action('Подробнее', () => openForm(item.id, true));
  if (auth) {
    action('Изменить', () => openForm(item.id, false));
    action('Удалить', async () => {
      if (!confirm('Удалить запись № ' + item.id + '?')) return;
      await request(key + '/' + item.id, 'DELETE');
      await load(page);
    }, 'remove');
  }
  return article;
}
async function load(n) {
  const token = ++sequence;
  page = n;
  byId('order').textContent = key === 'appointments' ? (descending ? 'Сначала поздние' : 'Сначала ранние') : (descending ? 'Я → А' : 'А → Я');
  byId('notice').textContent = 'Загрузка…';
  byId('records').replaceChildren();
  const params = new URLSearchParams({ page, limit: 8, order: descending ? 'desc' : 'asc' });
  if (byId('search').value.trim()) params.set('q', byId('search').value.trim());
  if (byId('filter').value) params.set(key === 'donors' ? 'bloodType' : 'status', byId('filter').value);
  try {
    const [result, donors, centers] = await Promise.all([request(key + '?' + params),
      ...(key === 'appointments' ? [all('donors'), all('centers')] : [])]);
    if (token !== sequence) return;
    if (!result.items.length && page > 1) return load(page - 1);
    lookups = { donorId: donors, centerId: centers };
    byId('notice').textContent = result.total ? '' : 'Записей нет';
    byId('records').replaceChildren(...result.items.map(card));
    byId('count').textContent = 'Страница ' + page + ' · Всего ' + result.total;
    byId('prev').disabled = page === 1;
    byId('next').disabled = page * 8 >= result.total;
  } catch (e) { if (sequence === token) byId('notice').textContent = e.message; }
}
async function openForm(id, readOnly = false) {
  const resource = key;
  const item = id ? await request(key + '/' + id) : {};
  if (resource !== key || editor.open) return;
  current = item;
  byId('heading').textContent = id ? 'Запись № ' + id : 'Новая запись';
  byId('problem').textContent = '';
  byId('save').hidden = readOnly;
  byId('controls').replaceChildren();
  for (const [field, text] of Object.entries(labels[key])) {
    const label = document.createElement('label');
    label.textContent = text;
    const values = { bloodType: blood, status: Object.keys(statusNames), ...lookups }[field];
    const input = document.createElement(values ? 'select' : 'input');
    input.name = field;
    input.required = true;
    input.disabled = readOnly;
    if (values) {
      for (const v of values) input.add(new Option(v.name ? v.name + ' · № ' + v.id : statusNames[v] || v, v.id || v));
      if (!values.length) byId('problem').textContent = 'Сначала добавьте донора и центр.';
    } else {
      input.type = ['date', 'time'].includes(field) ? field : 'text';
      input.maxLength = field === 'address' ? 160 : 60;
      if (field === 'time') Object.assign(input, { min: '08:00', max: '16:00', step: '1800' });
    }
    if (item[field] !== undefined) input.value = item[field];
    label.append(input);
    byId('controls').append(label);
  }
  editor.showModal();
}
byId('editForm').onsubmit = async event => {
  event.preventDefault();
  if (byId('save').hidden || byId('save').disabled) return;
  const data = Object.fromEntries(new FormData(event.target));
  if (key === 'appointments') { data.donorId = +data.donorId; data.centerId = +data.centerId; }
  byId('save').disabled = true;
  try {
    const changed = Object.fromEntries(Object.entries(data).filter(([k, v]) => current[k] !== v));
    if (current.id && Object.keys(changed).length) await request(key + '/' + current.id, 'PATCH', changed);
    if (!current.id) await request(key, 'POST', data);
    editor.close();
    await load(current.id ? page : 1);
  } catch (e) { byId('problem').textContent = e.message; }
  finally { byId('save').disabled = false; }
};
byId('closeDialog').onclick = () => editor.close();
for (const tab of byId('tabs').children) tab.onclick = () => selectTab(tab.dataset.key);
byId('search').oninput = byId('filter').onchange = () => load(1);
byId('order').onclick = () => { descending = !descending; load(1); };
byId('refresh').onclick = () => load(page);
byId('prev').onclick = () => load(page - 1);
byId('next').onclick = () => load(page + 1);
if (auth) byId('create').onclick = () => openForm();
selectTab('donors');
