const setupView = document.querySelector("#setup-view");
const bankView = document.querySelector("#bank-view");
const setupForm = document.querySelector("#setup-form");
const setupError = document.querySelector("#setup-error");
const savedSession = document.querySelector("#saved-session");
const savedSessionTitle = document.querySelector("#saved-session-title");
const savedSessionDetail = document.querySelector("#saved-session-detail");
const continueSession = document.querySelector("#continue-session");
const homeButton = document.querySelector("#home-button");
const questionGrid = document.querySelector("#question-grid");
const leaderboardList = document.querySelector("#leaderboard");

function updateSavedSession() {
  const state = TicketChase.readState();
  if (!state.groups.length) {
    savedSession.hidden = true;
    return;
  }
  savedSession.hidden = false;
  savedSessionTitle.textContent = `${state.groups.length} groups are checked in`;
  savedSessionDetail.textContent = `${state.correctQuestionIds.length} questions solved correctly. New groups can still check in.`;
}

function showBank() {
  document.body.classList.remove("landing-screen");
  setupView.hidden = true;
  bankView.hidden = false;
  renderBank();
}

function showSetup() {
  document.body.classList.add("landing-screen");
  bankView.hidden = true;
  setupView.hidden = false;
  setupView.classList.add("active");
  setupForm.reset();
  updateSavedSession();
}

function renderBank() {
  const state = TicketChase.readState();
  questionGrid.innerHTML = "";
  state.questions.forEach(question => {
    const id = TicketChase.questionId(question.number);
    const solved = state.correctQuestionIds.includes(id);
    const claimed = Boolean(state.questionLocks?.[id]?.ownerGroupId);
    const card = document.createElement("article");
    card.className = `bank-card ${solved ? "is-solved" : claimed ? "is-claimed" : ""}`;
    card.innerHTML = `
      <div class="plain-question">
        <strong>${question.number}. ${escapeHtml(question.text)}</strong>
        ${TicketChase.ANSWERS.map(letter => `<p>${letter}. ${escapeHtml(question.options[letter])}</p>`).join("")}
      </div>
    `;
    questionGrid.appendChild(card);
  });
  renderLeaderboard();
}

function renderLeaderboard() {
  const rows = TicketChase.leaderboard();
  leaderboardList.innerHTML = "";
  if (!rows.length) {
    leaderboardList.innerHTML = `<li class="empty-rank"><span class="rank">-</span><div><strong>No groups yet</strong><small>Check in first.</small></div><b>0 pts</b></li>`;
    return;
  }
  rows.forEach((row, index) => {
    const item = document.createElement("li");
    item.className = `leaderboard-row rank-${index + 1}`;
    item.innerHTML = `
      <span class="rank">${index + 1}</span>
      <div>
        <strong>${escapeHtml(row.name)}</strong>
        <small>${formatMembers(row.members)}<br>${row.correctCount || 0} tickets earned</small>
      </div>
      <b>${TicketChase.formatPoints(row.score || 0)}</b>
    `;
    leaderboardList.appendChild(item);
  });
}

function formatMembers(members) {
  const list = Array.isArray(members) ? members : [];
  return list.length ? list.map(escapeHtml).join(", ") : "Members not listed";
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function parseMembers(value) {
  return String(value || "")
    .split(/\r?\n|,/)
    .map(member => member.trim())
    .filter(Boolean);
}

setupForm.addEventListener("submit", event => {
  event.preventDefault();
  setupError.textContent = "";

  const formData = new FormData(setupForm);
  const name = String(formData.get("groupName") || "").trim();
  const members = parseMembers(formData.get("groupMembers"));

  if (!name || !members.length) {
    setupError.textContent = "Fill in the group name and at least one member.";
    return;
  }

  const state = TicketChase.readState();
  const existing = state.groups.find(group => group.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    existing.name = name;
    existing.members = members;
    existing.updatedAt = new Date().toISOString();
  } else {
    state.groups.push({
      id: `group-${Date.now()}`,
      name,
      members,
      score: 0,
      correctCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  }

  TicketChase.writeState(state);
  showBank();
});

continueSession.addEventListener("click", showBank);
homeButton.addEventListener("click", showSetup);

TicketChase.onStateChange(() => {
  if (!bankView.hidden) renderBank();
  updateSavedSession();
});

updateSavedSession();
