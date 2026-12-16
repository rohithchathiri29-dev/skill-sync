/* Admin panel. Loaded only after an ADMIN signs in; the server enforces the role on every call. */
window.openAdminPanel = (api) => {
  const node = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  };
  const button = (label, style, action) => {
    const b = node('button', `btn btn-sm btn-${style} me-1`, label);
    b.type = 'button';
    b.onclick = () => run(action);
    return b;
  };
  const table = (heads, rows) => {
    const wrap = node('div', 'table-responsive');
    const t = node('table', 'table table-dark table-sm align-middle');
    [heads, ...rows].forEach((cells, i) => {
      const tr = t.insertRow();
      cells.forEach((c) => {
        const cell = tr.appendChild(node(i ? 'td' : 'th'));
        cell.append(...[c].flat().map((v) => v ?? ''));
      });
    });
    wrap.append(t);
    return wrap;
  };

  document.querySelector('nav').remove();
  const main = document.querySelector('main');
  const head = node('div', 'd-flex justify-content-between mb-3');
  const msg = node('div', 'alert alert-info d-none');
  const stats = node('p', 'text-info');
  const body = node('div');
  head.append(node('h1', 'h4', 'Admin Dashboard'), button('Logout', 'outline-light', async () => {
    await api('/api/auth/logout', { method: 'POST' });
    location.reload();
  }));
  main.replaceChildren(head, msg, stats, body);

  async function run(action) {
    msg.classList.add('d-none');
    try {
      await action();
    } catch (err) {
      msg.textContent = err.message;
      msg.classList.remove('d-none');
      msg.scrollIntoView();
    }
  }

  // fields: [name, label, type or list of choices]
  function form(fields, values, submit, onSave) {
    const f = node('form', 'card ss-card p-3 mb-3 row g-2 flex-row');
    fields.forEach(([name, label, type]) => {
      const col = node('label', 'col-md-6 small text-light', label);
      const choices = Array.isArray(type);
      const input = node(choices ? 'select' : type === 'textarea' ? 'textarea' : 'input', 'form-control ss-input');
      if (choices) type.forEach((c) => input.add(new Option(c, c)));
      else if (type && type !== 'textarea') input.type = type;
      input.name = name;
      input.required = true;
      if (values[name] != null) input.value = values[name];
      col.append(input);
      f.append(col);
    });
    const actions = node('div', 'col-12');
    const save = node('button', 'btn btn-sm btn-primary me-1', submit);
    actions.append(save, button('Cancel', 'outline-light', showEvents));
    f.append(actions);
    f.onsubmit = (e) => {
      e.preventDefault();
      save.disabled = true;
      run(() => onSave(Object.fromEntries(new FormData(f)))).finally(() => { save.disabled = false; });
    };
    return f;
  }

  const eventFields = [
    ['title', 'Title'], ['type', 'Type', ['HACKATHON', 'IDEATHON', 'SUMMIT']],
    ['status', 'Status (PAST closes registration)', ['UPCOMING', 'ONGOING', 'PAST']], ['theme', 'Theme'],
    ['location', 'Location'], ['duration', 'Duration'], ['startDate', 'Start date', 'date'],
    ['endDate', 'End date', 'date'], ['registrationDeadline', 'Registration deadline (display text)'],
    ['description', 'Description', 'textarea'],
  ];

  function editEvent(ev) {
    body.replaceChildren(node('h2', 'h5', ev ? 'Edit event' : 'New event'),
      form(eventFields, ev || {}, 'Save event', async (data) => {
        await api(`/api/admin/events${ev ? `/${ev.id}` : ''}`, { method: ev ? 'PUT' : 'POST', body: JSON.stringify(data) });
        await showEvents();
      }));
  }

  async function showEvents() {
    const list = await api('/api/admin/events');
    const total = list.reduce((sum, e) => sum + e.registrationCount, 0);
    const count = (type) => list.filter((e) => e.type === type).length;
    stats.textContent = `${count('HACKATHON')} hackathons · ${count('IDEATHON')} ideathons · ${count('SUMMIT')} summits · ${total} registrations`;
    body.replaceChildren(
      button('+ Create event', 'primary', () => editEvent()),
      button('Refresh', 'outline-light', showEvents),
      table(['Title', 'Type', 'Status', 'Start', 'Registrations', 'Actions'], list.map((e) => [
        e.title, e.type, e.status, e.startDate, e.registrationCount,
        [
          button('Registrations', 'info', () => showRegistrations(e)),
          e.type === 'SUMMIT' ? button('Sessions', 'secondary', () => showSessions(e)) : '',
          button('Edit', 'outline-light', () => editEvent(e)),
          button('Delete', 'outline-danger', async (/* confirm first */) => {
            if (!confirm(`Delete "${e.title}" with all its registrations and teams?`)) return;
            await api(`/api/admin/events/${e.id}`, { method: 'DELETE' });
            await showEvents();
          }),
        ],
      ])));
  }

  const columns = ['participantId', 'fullName', 'email', 'mobile', 'organization', 'department', 'year', 'team', 'idea', 'registeredAt'];

  function download(name, rows) {
    // Prefix formula-like values so spreadsheets do not execute them
    const safe = (v) => {
      const s = String(v ?? '');
      return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
    };
    const csv = [columns, ...rows.map((r) => columns.map((c) => r[c]))].map((r) => r.map(safe).join(',')).join('\r\n');
    const a = node('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv' }));
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function showRegistrations(ev) {
    const rows = await api(`/api/admin/events/${ev.id}/registrations`);
    const search = node('input', 'form-control ss-input my-2');
    search.placeholder = 'Search name, email, college, team...';
    const holder = node('div');
    const draw = () => {
      const q = search.value.toLowerCase();
      holder.replaceChildren(table([...columns, ''], rows
        .filter((r) => columns.some((c) => String(r[c] ?? '').toLowerCase().includes(q)))
        .map((r) => [...columns.map((c) => r[c]), button('Remove', 'outline-danger', async () => {
          if (!confirm(`Remove ${r.fullName} from this event?`)) return;
          await api(`/api/admin/registrations/${r.id}`, { method: 'DELETE' });
          await showRegistrations(ev);
        })])));
    };
    search.oninput = draw;
    body.replaceChildren(node('h2', 'h5', `${ev.title} (${rows.length} registered)`),
      button('← Back', 'outline-light', showEvents),
      button('Refresh', 'outline-light', () => showRegistrations(ev)),
      button('Export CSV', 'info', () => download(`registrations-${ev.id}.csv`, rows)),
      search, holder);
    draw();
  }

  async function showSessions(ev) {
    const list = await api(`/api/admin/events/${ev.id}/sessions`);
    const fields = [['title', 'Session title'], ['speakerName', 'Speaker'], ['speakerRole', 'Speaker role'],
      ['dateLabel', 'Date'], ['timeLabel', 'Time'], ['venueHall', 'Hall'], ['capacity', 'Capacity', 'number'],
      ['description', 'Description', 'textarea']];
    body.replaceChildren(node('h2', 'h5', `${ev.title}: sessions`),
      table(['Session', 'Speaker', 'When', 'Booked', ''], list.map((s) => [
        s.title, s.speakerName, `${s.dateLabel} ${s.timeLabel}`, `${s.bookedSeats}/${s.capacity}`,
        button('Delete', 'outline-danger', async () => {
          if (!confirm(`Delete session "${s.title}"?`)) return;
          await api(`/api/admin/sessions/${s.id}`, { method: 'DELETE' });
          await showSessions(ev);
        }),
      ])),
      form(fields, {}, 'Add session', async (data) => {
        await api(`/api/admin/events/${ev.id}/sessions`, { method: 'POST', body: JSON.stringify(data) });
        await showSessions(ev);
      }));
  }

  run(showEvents);
};
