/* SKILL-SYNC Vanilla JS Client for Spring Boot + MySQL REST API
 * Security: Session Bearer token is kept in JS memory only (never localStorage),
 * and all dynamic content is rendered with textContent / DOM builders (no innerHTML).
 */
(() => {
  const state = {
    token: null,
    user: null,
    authMode: 'login',
    activeFilter: 'ALL',
    searchQuery: '',
    events: [],
    currentDetail: null,
    skillMatches: [],
  };

  const els = {
    statusAlert: document.getElementById('statusAlert'),
    navUserLabel: document.getElementById('navUserLabel'),
    btnShowAuth: document.getElementById('btnShowAuth'),
    btnLogout: document.getElementById('btnLogout'),
    authSection: document.getElementById('authSection'),
    authTitle: document.getElementById('authTitle'),
    authForm: document.getElementById('authForm'),
    authSubmitBtn: document.getElementById('authSubmitBtn'),
    registerOnlyFields: document.getElementById('registerOnlyFields'),
    tabLogin: document.getElementById('tabLogin'),
    tabRegister: document.getElementById('tabRegister'),
    btnCloseAuth: document.getElementById('btnCloseAuth'),
    catalogSection: document.getElementById('catalogSection'),
    eventsGrid: document.getElementById('eventsGrid'),
    eventSearchInput: document.getElementById('eventSearchInput'),
    btnExploreTeamsHero: document.getElementById('btnExploreTeamsHero'),
    teamsExplorerSection: document.getElementById('teamsExplorerSection'),
    unfinishedTeamsGrid: document.getElementById('unfinishedTeamsGrid'),
    btnBackFromTeams: document.getElementById('btnBackFromTeams'),
    eventDetailSection: document.getElementById('eventDetailSection'),
    detailHeroCard: document.getElementById('detailHeroCard'),
    detailAttemptMeta: document.getElementById('detailAttemptMeta'),
    registrationFormWrapper: document.getElementById('registrationFormWrapper'),
    postRegistrationWorkspace: document.getElementById('postRegistrationWorkspace'),
    btnBackToCatalog: document.getElementById('btnBackToCatalog'),
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function showAlert(type, message) {
    els.statusAlert.className = `alert alert-${type} mb-4`;
    els.statusAlert.textContent = message;
    els.statusAlert.classList.remove('d-none');
    window.clearTimeout(showAlert._timer);
    showAlert._timer = window.setTimeout(() => {
      els.statusAlert.classList.add('d-none');
    }, 4500);
  }

  async function api(path, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }
    const res = await fetch(path, { ...options, headers });
    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || `Request failed (${res.status})`);
    }
    return data;
  }

  function updateAuthUI() {
    if (state.user) {
      els.navUserLabel.textContent = `${state.user.fullName} · ${state.user.organization}`;
      els.navUserLabel.classList.remove('d-none');
      els.btnShowAuth.classList.add('d-none');
      els.btnLogout.classList.remove('d-none');
    } else {
      els.navUserLabel.classList.add('d-none');
      els.btnShowAuth.classList.remove('d-none');
      els.btnLogout.classList.add('d-none');
    }
  }

  function setAuthMode(mode) {
    state.authMode = mode;
    const isReg = mode === 'register';
    els.authTitle.textContent = isReg ? 'Create Your SKILL-SYNC Account' : 'Sign In to SKILL-SYNC';
    els.authSubmitBtn.textContent = isReg ? 'Create Account' : 'Sign In';
    els.registerOnlyFields.classList.toggle('d-none', !isReg);
    els.tabLogin.className = isReg ? 'btn btn-outline-secondary btn-sm' : 'btn btn-primary btn-sm';
    els.tabRegister.className = isReg ? 'btn btn-primary btn-sm' : 'btn btn-outline-secondary btn-sm';
  }

  // null shows the welcome screen; 'login' or 'register' shows the form
  function showLoginForm(mode) {
    document.getElementById('lpWelcome').classList.toggle('d-none', mode !== null);
    document.getElementById('lpForm').classList.toggle('d-none', mode === null);
    if (mode) setAuthMode(mode);
  }

  function showView(view) {
    els.authSection.classList.toggle('d-none', view !== 'AUTH');
    document.body.classList.toggle('ss-login', view === 'AUTH');
    if (view === 'AUTH') showLoginForm(null);
    els.catalogSection.classList.toggle('d-none', view !== 'CATALOG');
    els.teamsExplorerSection.classList.toggle('d-none', view !== 'TEAMS');
    els.eventDetailSection.classList.toggle('d-none', view !== 'DETAIL');
  }

  async function loadEvents() {
    try {
      const qs = state.activeFilter !== 'ALL' ? `?type=${encodeURIComponent(state.activeFilter)}` : '';
      state.events = await api(`/api/events${qs}`);
      renderEventsGrid();
    } catch (err) {
      showAlert('danger', err.message);
    }
  }

  function renderEventsGrid() {
    clear(els.eventsGrid);
    const q = state.searchQuery.trim().toLowerCase();
    const list = state.events.filter((ev) => {
      if (!q) return true;
      return `${ev.title} ${ev.description} ${ev.location} ${ev.type}`.toLowerCase().includes(q);
    });

    if (list.length === 0) {
      const empty = el('div', 'col-12 text-center py-5 text-secondary', 'No matching events found.');
      els.eventsGrid.appendChild(empty);
      return;
    }

    list.forEach((ev) => {
      const col = el('div', 'col-md-6 col-lg-4');
      const card = el('div', 'card ss-card h-100 p-3 d-flex flex-column justify-content-between');

      const top = el('div');
      const meta = el('div', 'd-flex justify-content-between small mb-2');
      meta.appendChild(el('span', 'text-info fw-semibold', `${ev.type} · ${ev.status}`));
      meta.appendChild(el('span', 'text-secondary tabular-nums', `${ev.startDate} → ${ev.endDate}`));
      top.appendChild(meta);
      top.appendChild(el('h3', 'h5 text-white fw-bold', ev.title));
      top.appendChild(el('p', 'small text-secondary mb-2', ev.description));
      top.appendChild(el('p', 'small text-light mb-2', `Venue: ${ev.location}`));

      const attemptsText = ev.registered
        ? `Registered · Attempt ${ev.attemptsUsed}/${ev.maxAttempts}`
        : ev.attemptsUsed >= ev.maxAttempts
          ? `Max attempts reached (${ev.maxAttempts}/${ev.maxAttempts})`
          : `Attempts: ${ev.attemptsUsed}/${ev.maxAttempts}`;
      top.appendChild(
        el(
          'p',
          `small tabular-nums mb-3 ${
            ev.registered ? 'text-success' : ev.attemptsUsed >= ev.maxAttempts ? 'text-danger' : 'text-secondary'
          }`,
          attemptsText
        )
      );

      const actions = el('div', 'd-flex gap-2 mt-auto');
      if (ev.registered) {
        const deregBtn = el('button', 'btn btn-outline-danger btn-sm flex-fill fw-semibold', 'Deregister');
        deregBtn.type = 'button';
        deregBtn.addEventListener('click', () => handleQuickDeregister(ev.id));
        actions.appendChild(deregBtn);
      } else if (ev.attemptsUsed >= ev.maxAttempts) {
        const lockBtn = el('button', 'btn btn-secondary btn-sm flex-fill', 'Limit (3/3)');
        lockBtn.disabled = true;
        actions.appendChild(lockBtn);
      } else {
        const regBtn = el('button', 'btn btn-primary btn-sm flex-fill fw-semibold', 'Register');
        regBtn.type = 'button';
        regBtn.addEventListener('click', () => openEventDetail(ev.id));
        actions.appendChild(regBtn);
      }

      const detailsBtn = el('button', 'btn btn-outline-light btn-sm', 'Details');
      detailsBtn.type = 'button';
      detailsBtn.addEventListener('click', () => openEventDetail(ev.id));
      actions.appendChild(detailsBtn);

      card.appendChild(top);
      card.appendChild(actions);
      col.appendChild(card);
      els.eventsGrid.appendChild(col);
    });
  }

  async function handleQuickDeregister(eventId) {
    if (!state.user) {
      showView('AUTH');
      return;
    }
    try {
      await api(`/api/events/${eventId}/register`, { method: 'DELETE' });
      showAlert('info', 'Registration cancelled. Your attempt count has been updated.');
      await loadEvents();
    } catch (err) {
      showAlert('danger', err.message);
    }
  }

  async function openEventDetail(eventId) {
    try {
      state.currentDetail = await api(`/api/events/${eventId}`);
      showView('DETAIL');
      await renderEventDetail();
    } catch (err) {
      showAlert('danger', err.message);
    }
  }

  async function renderEventDetail() {
    const detail = state.currentDetail;
    if (!detail) return;
    const { event, registration, activeTeam, attemptsUsed, maxAttempts, summitSessions } = detail;

    els.detailAttemptMeta.textContent = `Registration Attempts: ${attemptsUsed}/${maxAttempts}`;
    clear(els.detailHeroCard);

    const heroRow = el('div', 'd-flex flex-column flex-lg-row justify-content-between gap-3 align-items-lg-center');
    const heroLeft = el('div');
    heroLeft.appendChild(
      el('p', 'small fw-semibold text-info mb-1', `${event.type} · ${event.status} · ${event.duration}`)
    );
    heroLeft.appendChild(el('h2', 'h3 text-white fw-bold mb-2', event.title));
    heroLeft.appendChild(el('p', 'text-secondary mb-2', event.description));
    heroLeft.appendChild(
      el(
        'p',
        'small text-light mb-0 tabular-nums',
        `Date: ${event.startDate} – ${event.endDate} · Venue: ${event.location} · Deadline: ${event.registrationDeadline}`
      )
    );

    const heroRight = el('div', 'd-flex flex-column align-items-lg-end gap-2');
    if (registration) {
      const btn = el('button', 'btn btn-danger fw-semibold px-4', 'Deregister');
      btn.type = 'button';
      btn.addEventListener('click', async () => {
        try {
          state.currentDetail = await api(`/api/events/${event.id}/register`, { method: 'DELETE' });
          showAlert('info', `Deregistered from ${event.title}.`);
          await renderEventDetail();
        } catch (err) {
          showAlert('danger', err.message);
        }
      });
      heroRight.appendChild(btn);
      heroRight.appendChild(
        el('span', 'small text-success tabular-nums', `ID: ${registration.participantId} · Attempt ${attemptsUsed}/${maxAttempts}`)
      );
    } else if (attemptsUsed >= maxAttempts) {
      const btn = el('button', 'btn btn-secondary px-4', `Max Attempts Reached (${maxAttempts}/${maxAttempts})`);
      btn.disabled = true;
      heroRight.appendChild(btn);
    } else if (!state.user) {
      const btn = el('button', 'btn btn-primary fw-semibold px-4', 'Sign In to Register');
      btn.type = 'button';
      btn.addEventListener('click', () => showView('AUTH'));
      heroRight.appendChild(btn);
    }

    heroRow.appendChild(heroLeft);
    heroRow.appendChild(heroRight);
    els.detailHeroCard.appendChild(heroRow);

    // Registration Form vs Post-Registration Workspace
    clear(els.registrationFormWrapper);
    clear(els.postRegistrationWorkspace);

    if (!registration) {
      els.postRegistrationWorkspace.classList.add('d-none');
      if (state.user && attemptsUsed < maxAttempts && event.status !== 'PAST') {
        els.registrationFormWrapper.classList.remove('d-none');
        renderRegistrationForm(event);
      } else {
        els.registrationFormWrapper.classList.add('d-none');
      }
      return;
    }

    els.registrationFormWrapper.classList.add('d-none');
    els.postRegistrationWorkspace.classList.remove('d-none');

    if (event.type === 'SUMMIT') {
      renderSummitWorkspace(event, registration, summitSessions || []);
    } else if (activeTeam) {
      await renderActiveTeamWithRightSkillMatches(event, registration, activeTeam);
    } else {
      renderCreateOrJoinTeam(event, registration);
    }
  }

  function renderRegistrationForm(event) {
    const isSummit = event.type === 'SUMMIT';
    els.registrationFormWrapper.appendChild(
      el('h3', 'h5 text-white fw-bold mb-3', `${event.type} Registration Form`)
    );

    const form = el('form');
    const row = el('div', 'row g-3');

    const fields = [
      { id: 'regName', label: 'Full Name', value: state.user.fullName, type: 'text' },
      { id: 'regEmail', label: 'Email Address', value: state.user.email, type: 'email' },
      { id: 'regMobile', label: 'Mobile / WhatsApp Number', value: '', type: 'tel', placeholder: '+91 98765 43210' },
      { id: 'regOrg', label: isSummit ? 'College / Organization' : 'College Name', value: state.user.organization, type: 'text' },
      { id: 'regDept', label: isSummit ? 'Department / Designation' : 'Department / Branch', value: state.user.department || '', type: 'text' },
    ];

    fields.forEach((f) => {
      const col = el('div', 'col-md-6');
      const lbl = el('label', 'form-label small text-light', f.label);
      lbl.htmlFor = f.id;
      const inp = el('input', 'form-control ss-input');
      inp.id = f.id;
      inp.type = f.type;
      inp.required = true;
      inp.value = f.value || '';
      if (f.placeholder) inp.placeholder = f.placeholder;
      col.appendChild(lbl);
      col.appendChild(inp);
      row.appendChild(col);
    });

    const yearCol = el('div', 'col-md-6');
    const yearLbl = el('label', 'form-label small text-light', 'Year of Study');
    yearLbl.htmlFor = 'regYear';
    const yearSel = el('select', 'form-select ss-input');
    yearSel.id = 'regYear';
    ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Postgraduate'].forEach((yr) => {
      const opt = el('option', '', yr);
      opt.value = yr;
      if (yr === state.user.yearOfStudy) opt.selected = true;
      yearSel.appendChild(opt);
    });
    yearCol.appendChild(yearLbl);
    yearCol.appendChild(yearSel);
    row.appendChild(yearCol);

    if (isSummit) {
      const catCol = el('div', 'col-md-6');
      const catLbl = el('label', 'form-label small text-light', 'Participant Category');
      catLbl.htmlFor = 'regCat';
      const catSel = el('select', 'form-select ss-input');
      catSel.id = 'regCat';
      ['Student', 'Faculty', 'Professional', 'Guest'].forEach((c) => {
        const opt = el('option', '', c);
        opt.value = c;
        catSel.appendChild(opt);
      });
      catCol.appendChild(catLbl);
      catCol.appendChild(catSel);
      row.appendChild(catCol);
    }

    form.appendChild(row);
    const submitBtn = el('button', 'btn btn-primary fw-semibold mt-4 px-4', 'Submit & Generate Unique ID');
    submitBtn.type = 'submit';
    form.appendChild(submitBtn);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        state.currentDetail = await api(`/api/events/${event.id}/register`, {
          method: 'POST',
          body: JSON.stringify({
            fullName: document.getElementById('regName').value,
            email: document.getElementById('regEmail').value,
            mobileNumber: document.getElementById('regMobile').value,
            organizationName: document.getElementById('regOrg').value,
            departmentOrDesignation: document.getElementById('regDept').value,
            yearOfStudy: document.getElementById('regYear').value,
            participantCategory: isSummit ? document.getElementById('regCat').value : 'Student',
          }),
        });
        showAlert('success', 'Registered successfully! Unique Participant ID generated.');
        await renderEventDetail();
      } catch (err) {
        showAlert('danger', err.message);
      }
    });

    els.registrationFormWrapper.appendChild(form);
  }

  function renderCreateOrJoinTeam(event, registration) {
    const row = el('div', 'row g-4');

    // Option A: Create Team
    const colA = el('div', 'col-lg-6');
    const cardA = el('div', 'card ss-card p-4 h-100');
    cardA.appendChild(el('p', 'small fw-semibold text-info mb-1', 'Option A'));
    cardA.appendChild(el('h3', 'h5 text-white fw-bold mb-2', 'Create a Team (Free Fire Style)'));
    cardA.appendChild(
      el('p', 'small text-secondary mb-3', `Your Participant ID: ${registration.participantId}. Creating a team generates a unique 6-character Team ID and makes you Team Leader.`)
    );

    const formA = el('form');
    const nameInp = el('input', 'form-control ss-input mb-3');
    nameInp.placeholder = 'Enter Team Name (e.g., Quantum Builders)';
    nameInp.required = true;
    const skillsInp = el('input', 'form-control ss-input mb-3');
    skillsInp.placeholder = 'Team Skills (e.g., React, Java, Spring Boot, MySQL)';
    skillsInp.value = state.user.skills || 'React, Java, Spring Boot, MySQL';
    const btnA = el('button', 'btn btn-primary w-100 fw-semibold', 'Create Team');
    btnA.type = 'submit';
    formA.appendChild(nameInp);
    formA.appendChild(skillsInp);
    formA.appendChild(btnA);

    formA.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api(`/api/events/${event.id}/teams`, {
          method: 'POST',
          body: JSON.stringify({ teamName: nameInp.value, skills: skillsInp.value }),
        });
        showAlert('success', 'Team created! Explore skill-matched people on the right side.');
        await openEventDetail(event.id);
      } catch (err) {
        showAlert('danger', err.message);
      }
    });

    cardA.appendChild(formA);
    colA.appendChild(cardA);

    // Option B: Join Team
    const colB = el('div', 'col-lg-6');
    const cardB = el('div', 'card ss-card p-4 h-100');
    cardB.appendChild(el('p', 'small fw-semibold text-success mb-1', 'Option B'));
    cardB.appendChild(el('h3', 'h5 text-white fw-bold mb-2', 'Join a Team by Team ID'));
    cardB.appendChild(
      el('p', 'small text-secondary mb-3', 'Enter the 6-character Team ID shared by your Team Leader to preview and join.')
    );

    const formB = el('form', 'd-flex gap-2 mb-3');
    const codeInp = el('input', 'form-control ss-input text-uppercase');
    codeInp.placeholder = 'e.g., HB7X92';
    const btnFind = el('button', 'btn btn-outline-info text-nowrap', 'Find Team');
    btnFind.type = 'submit';
    formB.appendChild(codeInp);
    formB.appendChild(btnFind);

    const previewBox = el('div');

    formB.addEventListener('submit', async (e) => {
      e.preventDefault();
      clear(previewBox);
      try {
        const found = await api(`/api/events/${event.id}/teams/${encodeURIComponent(codeInp.value.trim())}`);
        const box = el('div', 'ss-slot-box mt-2');
        box.appendChild(el('p', 'small text-success fw-semibold mb-1', `Team Found · ${found.teamCode}`));
        box.appendChild(el('h4', 'h6 text-white fw-bold mb-1', found.teamName));
        box.appendChild(el('p', 'small text-secondary mb-2', `Team Leader: ${found.leaderName} · ${found.memberCount}/${found.maxMembers} Members`));
        const confirmBtn = el('button', 'btn btn-success btn-sm fw-semibold', `Confirm & Join ${found.teamName}`);
        confirmBtn.type = 'button';
        confirmBtn.addEventListener('click', async () => {
          try {
            await api(`/api/events/${event.id}/teams/${encodeURIComponent(found.teamCode)}/join`, { method: 'POST' });
            showAlert('success', `Joined ${found.teamName}!`);
            await openEventDetail(event.id);
          } catch (err) {
            showAlert('danger', err.message);
          }
        });
        box.appendChild(confirmBtn);
        previewBox.appendChild(box);
      } catch (err) {
        previewBox.appendChild(el('p', 'small text-danger', err.message));
      }
    });

    cardB.appendChild(formB);
    cardB.appendChild(previewBox);
    colB.appendChild(cardB);

    row.appendChild(colA);
    row.appendChild(colB);
    els.postRegistrationWorkspace.appendChild(row);
  }

  async function renderActiveTeamWithRightSkillMatches(event, registration, team) {
    const splitRow = el('div', 'row g-4 align-items-start');

    // LEFT COLUMN (col-lg-7): Team Lobby / Team Dashboard
    const leftCol = el('div', 'col-lg-7');
    const lobbyCard = el('div', 'card ss-card p-4');

    const topBar = el('div', 'd-flex flex-wrap justify-content-between align-items-center gap-3 pb-3 mb-3 border-bottom border-secondary border-opacity-25');
    const titleBox = el('div');
    titleBox.appendChild(el('p', 'small text-info fw-semibold mb-1', `${event.type} Team Lobby · ${team.memberCount}/${team.maxMembers} Members`));
    titleBox.appendChild(el('h3', 'h4 text-white fw-bold mb-1', team.teamName));
    titleBox.appendChild(el('p', 'small text-secondary mb-0', `Team Leader: ${team.leaderName} · Skills: ${team.skills}`));

    const codeBox = el('div', 'd-flex align-items-center gap-2');
    codeBox.appendChild(el('span', 'ss-team-code tabular-nums', team.teamCode));
    const copyBtn = el('button', 'btn btn-primary btn-sm', 'Copy ID');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', () => {
      navigator.clipboard?.writeText(team.teamCode).catch(() => {});
      showAlert('success', `Team ID ${team.teamCode} copied to clipboard.`);
    });
    codeBox.appendChild(copyBtn);

    topBar.appendChild(titleBox);
    topBar.appendChild(codeBox);
    lobbyCard.appendChild(topBar);

    // 4-Slot Squad Roster
    const rosterGrid = el('div', 'row g-3 mb-3');
    for (let i = 0; i < team.maxMembers; i++) {
      const m = team.members[i];
      const slotCol = el('div', 'col-sm-6');
      if (m) {
        const box = el('div', 'ss-slot-box');
        box.appendChild(el('p', `small fw-semibold mb-1 ${m.isLeader ? 'text-warning' : 'text-info'}`, m.isLeader ? 'Team Leader' : `Member ${i + 1}`));
        box.appendChild(el('p', 'fw-bold text-white mb-1', m.fullName));
        box.appendChild(el('p', 'small text-secondary mb-1', `${m.department} · ${m.yearOfStudy}`));
        box.appendChild(el('p', 'small text-secondary mb-0 tabular-nums', `ID: ${m.participantId}`));
        slotCol.appendChild(box);
      } else {
        const openBox = el('div', 'ss-slot-open text-center d-flex flex-column justify-content-center');
        openBox.appendChild(el('p', 'small fw-semibold text-light mb-1', `Slot ${i + 1} · Open`));
        openBox.appendChild(el('p', 'small text-secondary mb-0', `Share Team ID ${team.teamCode} to invite`));
        slotCol.appendChild(openBox);
      }
      rosterGrid.appendChild(slotCol);
    }
    lobbyCard.appendChild(rosterGrid);

    const leaveBtn = el('button', 'btn btn-outline-danger btn-sm', 'Leave Team');
    leaveBtn.type = 'button';
    leaveBtn.addEventListener('click', async () => {
      try {
        await api(`/api/events/${event.id}/teams/leave`, { method: 'DELETE' });
        showAlert('info', 'You left the team.');
        await openEventDetail(event.id);
      } catch (err) {
        showAlert('danger', err.message);
      }
    });
    lobbyCard.appendChild(leaveBtn);
    leftCol.appendChild(lobbyCard);

    // RIGHT COLUMN (col-lg-5): Explore Relevant People with Same Skills
    const rightCol = el('div', 'col-lg-5');
    const matchCard = el('div', 'card ss-card p-4');
    matchCard.appendChild(el('p', 'small fw-semibold text-info mb-1', 'Same-Skill Teammates'));
    matchCard.appendChild(el('h3', 'h5 text-white fw-bold mb-2', 'Explore Relevant People'));
    matchCard.appendChild(el('p', 'small text-secondary mb-3', 'Participants registered on SKILL-SYNC ranked by shared skills with your team.'));

    const searchMatchInp = el('input', 'form-control ss-input form-control-sm mb-3');
    searchMatchInp.placeholder = 'Filter by skill, name, or college...';
    matchCard.appendChild(searchMatchInp);

    const matchesList = el('div');
    matchCard.appendChild(matchesList);

    async function loadMatches(q = '') {
      clear(matchesList);
      try {
        const list = await api(
          `/api/events/${event.id}/teams/${encodeURIComponent(team.teamCode)}/matches?q=${encodeURIComponent(q)}`
        );
        if (list.length === 0) {
          matchesList.appendChild(el('p', 'small text-secondary mb-0', 'No other registered participants found yet. Create another user account to test live MySQL matching!'));
          return;
        }
        list.forEach((p) => {
          const row = el('div', 'ss-match-row');
          const header = el('div', 'd-flex justify-content-between align-items-center');
          header.appendChild(el('span', 'fw-bold text-white small', p.fullName));
          header.appendChild(el('span', 'small text-info tabular-nums', `${p.sharedCount} shared skills`));
          row.appendChild(header);
          row.appendChild(el('p', 'small text-secondary mb-1', `${p.organization} · ${p.department} · ${p.yearOfStudy}`));
          const matchedText = p.matchedSkills.length ? p.matchedSkills.join(' · ') : 'No direct overlap yet';
          row.appendChild(el('p', 'small text-light mb-2', `Matched: ${matchedText}`));
          const invBtn = el('button', 'btn btn-outline-info btn-sm', 'Copy Invite with Team ID');
          invBtn.type = 'button';
          invBtn.addEventListener('click', () => {
            const msg = `Hi ${p.fullName}, join "${team.teamName}" for ${event.title} using Team ID: ${team.teamCode}`;
            navigator.clipboard?.writeText(msg).catch(() => {});
            showAlert('success', `Invite for ${p.fullName} copied!`);
          });
          row.appendChild(invBtn);
          matchesList.appendChild(row);
        });
      } catch (err) {
        matchesList.appendChild(el('p', 'small text-danger', err.message));
      }
    }

    searchMatchInp.addEventListener('input', () => loadMatches(searchMatchInp.value));
    await loadMatches();

    rightCol.appendChild(matchCard);
    splitRow.appendChild(leftCol);
    splitRow.appendChild(rightCol);
    els.postRegistrationWorkspace.appendChild(splitRow);

    // If IDEATHON, append Leader-only Idea Submission Form below
    if (event.type === 'IDEATHON') {
      renderIdeathonIdeaForm(event, team);
    }
  }

  function renderIdeathonIdeaForm(event, team) {
    const card = el('div', 'card ss-card p-4 mt-4');
    card.appendChild(el('p', 'small fw-semibold text-info mb-1', 'Ideathon Idea Submission'));
    card.appendChild(el('h3', 'h5 text-white fw-bold mb-2', 'Submit Your Team Idea'));

    const existing = team.idea || {};
    if (!team.isCurrentUserLeader) {
      card.appendChild(el('p', 'small text-warning', `Only Team Leader (${team.leaderName}) can edit or submit the final idea.`));
      card.appendChild(el('p', 'small text-light mb-0', `Current Status: ${existing.status || 'NOT_STARTED'} · Title: ${existing.ideaTitle || 'None yet'}`));
      els.postRegistrationWorkspace.appendChild(card);
      return;
    }

    const form = el('form', 'row g-3');
    const spec = [
      { id: 'ideaTitle', label: 'Idea Title', type: 'input', val: existing.ideaTitle || '' },
      { id: 'targetAudience', label: 'Target Audience', type: 'input', val: existing.targetAudience || '' },
      { id: 'problemStatement', label: 'Problem Statement', type: 'textarea', val: existing.problemStatement || '' },
      { id: 'proposedSolution', label: 'Proposed Solution', type: 'textarea', val: existing.proposedSolution || '' },
      { id: 'innovation', label: 'Innovation', type: 'textarea', val: existing.innovation || '' },
      { id: 'expectedImpact', label: 'Expected Impact', type: 'textarea', val: existing.expectedImpact || '' },
      { id: 'technologyRequired', label: 'Technology / Resources Required (Optional)', type: 'input', val: existing.technologyRequired || '' },
      { id: 'documentName', label: 'Presentation PDF File Name (Optional)', type: 'input', val: existing.documentName || '' },
    ];

    spec.forEach((f) => {
      const col = el('div', 'col-md-6');
      const lbl = el('label', 'form-label small text-light', f.label);
      lbl.htmlFor = f.id;
      const ctrl = el(f.type === 'textarea' ? 'textarea' : 'input', 'form-control ss-input');
      ctrl.id = f.id;
      ctrl.value = f.val;
      if (f.type === 'textarea') ctrl.rows = 3;
      col.appendChild(lbl);
      col.appendChild(ctrl);
      form.appendChild(col);
    });

    const btnRow = el('div', 'col-12 d-flex gap-2 mt-2');
    const draftBtn = el('button', 'btn btn-outline-light', 'Save Draft');
    draftBtn.type = 'button';
    const submitBtn = el('button', 'btn btn-primary fw-semibold', 'Submit Final Idea');
    submitBtn.type = 'submit';
    btnRow.appendChild(draftBtn);
    btnRow.appendChild(submitBtn);
    form.appendChild(btnRow);

    async function persistIdea(status) {
      try {
        await api(`/api/ideathons/${event.id}/teams/${encodeURIComponent(team.teamCode)}/idea`, {
          method: 'PUT',
          body: JSON.stringify({
            status,
            ideaTitle: document.getElementById('ideaTitle').value,
            problemStatement: document.getElementById('problemStatement').value,
            proposedSolution: document.getElementById('proposedSolution').value,
            innovation: document.getElementById('innovation').value,
            targetAudience: document.getElementById('targetAudience').value,
            technologyRequired: document.getElementById('technologyRequired').value,
            expectedImpact: document.getElementById('expectedImpact').value,
            documentName: document.getElementById('documentName').value,
          }),
        });
        showAlert('success', status === 'SUBMITTED' ? 'Final Idea Submitted!' : 'Idea Draft Saved!');
        await openEventDetail(event.id);
      } catch (err) {
        showAlert('danger', err.message);
      }
    }

    draftBtn.addEventListener('click', () => persistIdea('DRAFT'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      persistIdea('SUBMITTED');
    });

    card.appendChild(form);
    els.postRegistrationWorkspace.appendChild(card);
  }

  function renderSummitWorkspace(event, registration, sessions) {
    // Digital Entry Pass
    const passCard = el('div', 'card ss-pass-card p-4 mb-4');
    passCard.appendChild(el('p', 'small fw-semibold text-info mb-1', 'Digital Entry Pass · Verified'));
    passCard.appendChild(el('h3', 'h4 text-white fw-bold mb-1', registration.fullName));
    passCard.appendChild(
      el('p', 'small text-secondary mb-2', `${registration.participantCategory} · ${registration.organizationName} · ${registration.departmentOrDesignation}`)
    );
    passCard.appendChild(el('p', 'ss-team-code d-inline-block tabular-nums mb-0', registration.participantId));
    els.postRegistrationWorkspace.appendChild(passCard);

    // Seat-Limited Sessions
    const sessCard = el('div', 'card ss-card p-4');
    sessCard.appendChild(el('h3', 'h5 text-white fw-bold mb-3', 'Summit Session Selection (Seat Availability Enforced)'));
    const row = el('div', 'row g-3');

    sessions.forEach((s) => {
      const col = el('div', 'col-md-6');
      const box = el('div', 'ss-slot-box d-flex flex-column justify-content-between');
      const top = el('div');
      top.appendChild(el('p', 'small text-info fw-semibold mb-1', `${s.dateLabel} · ${s.timeLabel} · ${s.venueHall}`));
      top.appendChild(el('h4', 'h6 text-white fw-bold mb-1', s.title));
      top.appendChild(el('p', 'small text-light mb-1', `Speaker: ${s.speakerName} (${s.speakerRole})`));
      top.appendChild(el('p', 'small text-secondary mb-2', s.description));
      top.appendChild(el('p', 'small text-warning tabular-nums mb-3', `Available Seats: ${s.availableSeats} / ${s.capacity}`));

      const btn = el(
        'button',
        `btn btn-sm fw-semibold ${s.selected ? 'btn-outline-danger' : 'btn-primary'}`,
        s.selected ? 'Cancel Session Seat' : s.availableSeats === 0 ? 'Session Full' : 'Reserve Seat'
      );
      btn.type = 'button';
      if (!s.selected && s.availableSeats === 0) btn.disabled = true;
      btn.addEventListener('click', async () => {
        try {
          await api(`/api/summits/${event.id}/sessions/${s.id}/toggle`, { method: 'POST' });
          await openEventDetail(event.id);
        } catch (err) {
          showAlert('danger', err.message);
        }
      });

      box.appendChild(top);
      box.appendChild(btn);
      col.appendChild(box);
      row.appendChild(col);
    });

    sessCard.appendChild(row);
    els.postRegistrationWorkspace.appendChild(sessCard);
  }

  async function openTeamsExplorer() {
    showView('TEAMS');
    clear(els.unfinishedTeamsGrid);
    try {
      const teams = await api('/api/teams/unfinished');
      if (teams.length === 0) {
        els.unfinishedTeamsGrid.appendChild(
          el('div', 'col-12 text-center py-5 text-secondary', 'No unfinished teams yet. Create a team in any Hackathon or Ideathon and it will appear here!')
        );
        return;
      }
      teams.forEach((t) => {
        const col = el('div', 'col-md-6 col-lg-4');
        const card = el('div', 'card ss-card p-3 h-100 d-flex flex-column justify-content-between');
        const top = el('div');
        top.appendChild(el('p', 'small text-info fw-semibold mb-1', `${t.eventType} · ${t.eventTitle}`));
        top.appendChild(el('h3', 'h5 text-white fw-bold mb-1', t.teamName));
        top.appendChild(el('p', 'small text-secondary mb-2', `Leader: ${t.leaderName} · ${t.memberCount}/${t.maxMembers} Members`));
        top.appendChild(el('p', 'small text-light mb-3 tabular-nums', `Team ID: ${t.teamCode}`));

        const btn = el('button', 'btn btn-primary btn-sm w-100', 'Open Event to Join');
        btn.type = 'button';
        btn.addEventListener('click', () => openEventDetail(t.eventId));

        card.appendChild(top);
        card.appendChild(btn);
        col.appendChild(card);
        els.unfinishedTeamsGrid.appendChild(col);
      });
    } catch (err) {
      showAlert('danger', err.message);
    }
  }

  // Wire Navigation & Auth Handlers
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-nav');
      if (target === 'TEAMS') {
        openTeamsExplorer();
      } else {
        state.activeFilter = target;
        showView('CATALOG');
        loadEvents();
      }
    });
  });

  els.btnShowAuth.addEventListener('click', () => showView('AUTH'));
  els.btnCloseAuth.addEventListener('click', () => showLoginForm(null));
  document.querySelectorAll('[data-lp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-lp');
      if (target === 'home') showLoginForm(null);
      else if (target === 'login' || target === 'register') showLoginForm(target);
      else if (target === 'events') { showView('CATALOG'); loadEvents(); }
      else if (target === 'projects') showAlert('info', 'RT Projects is coming soon.');
      else if (target === 'about') showAlert('info', 'SKILL-SYNC brings hackathons, ideathons and summits together.');
      else showAlert('info', 'Email hello@skillsync.io or call +91 00000 00000.');
    });
  });
  els.tabLogin.addEventListener('click', () => setAuthMode('login'));
  els.tabRegister.addEventListener('click', () => setAuthMode('register'));
  els.btnExploreTeamsHero.addEventListener('click', openTeamsExplorer);
  els.btnBackFromTeams.addEventListener('click', () => {
    showView('CATALOG');
    loadEvents();
  });
  els.btnBackToCatalog.addEventListener('click', () => {
    showView('CATALOG');
    loadEvents();
  });
  els.eventSearchInput.addEventListener('input', () => {
    state.searchQuery = els.eventSearchInput.value;
    renderEventsGrid();
  });

  els.btnLogout.addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    state.token = null;
    state.user = null;
    updateAuthUI();
    showAlert('info', 'Signed out cleanly.');
    showView('AUTH');
    loadEvents();
  });

  els.authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const endpoint = state.authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        state.authMode === 'register'
          ? {
              fullName: document.getElementById('authFullName').value,
              email: document.getElementById('authEmail').value,
              password: document.getElementById('authPassword').value,
              organization: document.getElementById('authOrg').value,
              department: document.getElementById('authDept').value,
              yearOfStudy: document.getElementById('authYear').value,
              skills: document.getElementById('authSkills').value,
            }
          : {
              email: document.getElementById('authEmail').value,
              password: document.getElementById('authPassword').value,
            };

      const data = await api(endpoint, { method: 'POST', body: JSON.stringify(payload) });
      if (data.user.role === 'ADMIN') {
        state.token = data.token;
        els.authForm.reset();
        document.body.classList.remove('ss-login');
        const script = document.createElement('script');
        script.src = '/js/admin.js';
        script.onload = () => window.openAdminPanel(api);
        document.body.appendChild(script);
        return;
      }
      state.token = data.token;
      state.user = data.user;
      updateAuthUI();
      showAlert('success', `Welcome, ${state.user.fullName}!`);
      showView('CATALOG');
      await loadEvents();
    } catch (err) {
      showAlert('danger', err.message);
    }
  });

  updateAuthUI();
  showView('AUTH');
  loadEvents();
})();
