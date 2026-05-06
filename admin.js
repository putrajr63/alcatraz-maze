const adminLogin = document.querySelector("#admin-login");
const adminContent = document.querySelector("#admin-content");
const adminLoginForm = document.querySelector("#admin-login-form");
const adminPassword = document.querySelector("#admin-password");
const adminLoginError = document.querySelector("#admin-login-error");
const questionGrid = document.querySelector("#question-grid");
const leaderboardList = document.querySelector("#bank-leaderboard");
const settingsToggle = document.querySelector("#settings-toggle");
const settingsPanel = document.querySelector("#settings-panel");
const closeSettings = document.querySelector("#close-settings");
const editor = document.querySelector("#question-json");
const saveQuestions = document.querySelector("#save-questions");
const adminStatus = document.querySelector("#admin-status");
const resetScores = document.querySelector("#reset-scores");
const resetAll = document.querySelector("#reset-all");
const groupButtons = document.querySelector("#group-buttons");
const questionNumber = document.querySelector("#question-number");
const choices = document.querySelector("#choices");
const submitAnswer = document.querySelector("#submit-answer");
const feedback = document.querySelector("#answer-feedback");
const modal = document.querySelector("#result-modal");
const resultTitle = document.querySelector("#result-title");
const resultMessage = document.querySelector("#result-message");
const resultKicker = document.querySelector("#result-kicker");
const closeResult = document.querySelector("#close-result");
const soundToggle = document.querySelector("#sound-toggle");

let selectedGroupId = "";
let selectedAnswer = "";
let soundEnabled = localStorage.getItem("alcatrazSoundEnabled") === "true";
const backgroundAudio = new Audio("public/assets/sounds/background.mp3");
const correctAudio = new Audio("public/assets/sounds/correct.mp3");
const wrongAudio = new Audio("public/assets/sounds/wrong.mp3");

backgroundAudio.loop = true;
backgroundAudio.volume = 0;
correctAudio.volume = 0.9;
wrongAudio.volume = 0.9;

function requireAdminUnlock() {
  if (sessionStorage.getItem("ticketAdminUnlocked") !== "true") return false;
  adminLogin.hidden = true;
  adminContent.hidden = false;
  updateSoundToggle();
  if (soundEnabled) startBackgroundSound();
  return true;
}

function unlockAdminPage() {
  sessionStorage.setItem("ticketAdminUnlocked", "true");
  adminLogin.hidden = true;
  adminContent.hidden = false;
  updateSoundToggle();
  if (soundEnabled) startBackgroundSound();
  renderBank();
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
  renderStationControls(state);
}

function renderStationControls(state = TicketChase.readState()) {
  if (!state.groups.some(group => group.id === selectedGroupId)) {
    selectedGroupId = "";
  }
  groupButtons.innerHTML = "";
  if (!state.groups.length) {
    groupButtons.innerHTML = `<p class="admin-note">No groups checked in yet. Open the student page and check in a group.</p>`;
  }
  state.groups.forEach(group => {
    const button = document.createElement("button");
    button.className = `group-select-button ${group.id === selectedGroupId ? "is-selected" : ""}`;
    button.type = "button";
    button.dataset.groupId = group.id;
    const name = document.createElement("strong");
    name.textContent = group.name;
    const members = document.createElement("small");
    members.textContent = formatMembers(group.members);
    button.append(name, members);
    button.addEventListener("click", () => {
      selectedGroupId = group.id;
      renderStationControls(TicketChase.readState());
      feedback.textContent = `${group.name} selected.`;
      feedback.className = "feedback";
    });
    groupButtons.appendChild(button);
  });

  questionNumber.max = String(Math.max(...state.questions.map(question => question.number), 1));
  updateSubmitState();
}

function renderChoices() {
  choices.innerHTML = "";
  TicketChase.ANSWERS.forEach(letter => {
    const button = document.createElement("button");
    button.className = "choice-button";
    button.type = "button";
    button.innerHTML = `<span>${letter}</span><strong>Choose ${letter}</strong>`;
    button.addEventListener("click", () => {
      selectedAnswer = letter;
      [...choices.children].forEach(child => child.classList.toggle("is-selected", child === button));
      feedback.textContent = `Selected ${letter}. Press submit when ready.`;
      feedback.className = "feedback";
      updateSubmitState();
    });
    choices.appendChild(button);
  });
  clearAnswerSelection();
}

function clearGroupSelection() {
  selectedGroupId = "";
  [...groupButtons.querySelectorAll(".group-select-button")].forEach(button => {
    button.classList.remove("is-selected");
  });
  updateSubmitState();
}

function clearAnswerSelection() {
  selectedAnswer = "";
  [...choices.querySelectorAll(".choice-button")].forEach(button => {
    button.classList.remove("is-selected");
  });
  updateSubmitState();
}

function updateSubmitState() {
  submitAnswer.disabled = !selectedGroupId || !selectedAnswer;
}

function showResult(correct, groupName) {
  playResultSound(correct);
  resultKicker.textContent = correct ? "Right" : "Wrong";
  resultTitle.textContent = correct ? "Correct!" : "Wrong!";
  resultMessage.textContent = correct
    ? `${groupName} is awarded 1 ticket. Please give the ticket physically.`
    : "You are going to prison.";
  modal.hidden = false;
  closeResult.focus();
}

function showNotice(title, message) {
  playResultSound(false);
  resultKicker.textContent = "Locked";
  resultTitle.textContent = title;
  resultMessage.textContent = message;
  modal.hidden = false;
  closeResult.focus();
}

function updateSoundToggle() {
  soundToggle.textContent = soundEnabled ? "Sound On" : "Sound Off";
  soundToggle.setAttribute("aria-pressed", String(soundEnabled));
  soundToggle.classList.toggle("is-on", soundEnabled);
}

function setSoundEnabled(enabled) {
  soundEnabled = enabled;
  localStorage.setItem("alcatrazSoundEnabled", String(soundEnabled));
  updateSoundToggle();
  if (soundEnabled) {
    startBackgroundSound();
  } else {
    stopBackgroundSound();
  }
}

function playResultSound(correct) {
  if (!soundEnabled) return;
  const effect = correct ? correctAudio : wrongAudio;
  duckBackground(correct ? 1200 : 1700);
  effect.pause();
  effect.currentTime = 0;
  effect.play().catch(() => {
    feedback.textContent = "Sound was blocked by the browser. Press Sound On again.";
    feedback.className = "feedback is-wrong";
  });
}

function startBackgroundSound() {
  if (!soundEnabled) return;
  backgroundAudio.play().then(() => {
    fadeAudio(backgroundAudio, 0.18, 1200);
  }).catch(() => {
    soundEnabled = false;
    localStorage.setItem("alcatrazSoundEnabled", "false");
    updateSoundToggle();
    feedback.textContent = "Sound was blocked by the browser. Press Sound On to start it.";
    feedback.className = "feedback is-wrong";
  });
}

function stopBackgroundSound() {
  fadeAudio(backgroundAudio, 0, 350, () => {
    backgroundAudio.pause();
  });
}

function duckBackground(duration) {
  if (!soundEnabled || backgroundAudio.paused) return;
  fadeAudio(backgroundAudio, 0.035, 220);
  window.setTimeout(() => {
    if (soundEnabled && !backgroundAudio.paused) fadeAudio(backgroundAudio, 0.18, 900);
  }, duration);
}

function fadeAudio(audio, targetVolume, duration, onDone) {
  const startVolume = audio.volume;
  const startTime = performance.now();
  const step = now => {
    const progress = Math.min((now - startTime) / duration, 1);
    audio.volume = startVolume + (targetVolume - startVolume) * progress;
    if (progress < 1) {
      requestAnimationFrame(step);
    } else if (onDone) {
      onDone();
    }
  };
  requestAnimationFrame(step);
}

function submitCurrentAnswer() {
  const state = TicketChase.readState();
  const number = Number(questionNumber.value);
  const question = state.questions.find(item => item.number === number);
  const group = state.groups.find(item => item.id === selectedGroupId);
  const id = TicketChase.questionId(number);

  if (!group || !question || !selectedAnswer) {
    feedback.textContent = "Choose a group, question number, and answer.";
    feedback.className = "feedback is-wrong";
    return;
  }

  if (state.correctQuestionIds.includes(id)) {
    feedback.textContent = `Question ${number} is already solved correctly.`;
    feedback.className = "feedback is-wrong";
    showNotice("Already Answered", `Question ${number} has already been answered correctly.`);
    clearGroupSelection();
    clearAnswerSelection();
    return;
  }

  state.questionLocks = state.questionLocks || {};
  let lock = state.questionLocks[id];
  if (lock?.ownerGroupId && lock.ownerGroupId !== group.id) {
    feedback.textContent = `Question ${number} is already held by ${lock.ownerGroupName || "another group"}.`;
    feedback.className = "feedback is-wrong";
    showNotice("Question Unavailable", `Question ${number} can only be answered by ${lock.ownerGroupName || "the group that tried it first"}.`);
    clearGroupSelection();
    clearAnswerSelection();
    return;
  }

  if (!lock) {
    lock = {
      ownerGroupId: group.id,
      ownerGroupName: group.name,
      wrongCounts: {},
      solved: false
    };
    state.questionLocks[id] = lock;
  }

  const previousWrongs = Number(lock.wrongCounts?.[group.id] || 0);
  if (previousWrongs >= 2) {
    feedback.textContent = `Question ${number} is locked for ${group.name} after 2 wrong attempts.`;
    feedback.className = "feedback is-wrong";
    showNotice("Locked", `${group.name} has already answered question ${number} wrong twice.`);
    clearGroupSelection();
    clearAnswerSelection();
    return;
  }

  const correct = question.answer === selectedAnswer;
  state.answers.push({
    groupId: group.id,
    groupName: group.name,
    questionNumber: number,
    answer: selectedAnswer,
    correct,
    submittedAt: new Date().toISOString()
  });

  if (correct) {
    group.score = Number(group.score || 0) + 1;
    group.correctCount = Number(group.correctCount || 0) + 1;
    if (!state.correctQuestionIds.includes(id)) state.correctQuestionIds.push(id);
    lock.solved = true;
  } else {
    lock.wrongCounts = lock.wrongCounts || {};
    lock.wrongCounts[group.id] = previousWrongs + 1;
  }

  TicketChase.writeState(state);
  feedback.textContent = correct
    ? "Correct. Award 1 physical ticket."
    : lock.wrongCounts[group.id] >= 2
      ? "Wrong. You are going to jail. This question is now locked for this group."
      : "Wrong. You are going to prison. One more wrong attempt allowed for this group.";
  feedback.className = `feedback ${correct ? "is-correct" : "is-wrong"}`;
  showResult(correct, group.name);
  renderBank();
  clearGroupSelection();
  clearAnswerSelection();
}

function renderLeaderboard() {
  const rows = TicketChase.leaderboard();
  leaderboardList.innerHTML = "";
  if (!rows.length) {
    leaderboardList.innerHTML = `<li class="empty-rank"><span class="rank">-</span><div><strong>No groups yet</strong><small>Check in from the student page.</small></div><b>0 pts</b></li>`;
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

function openSettings() {
  editor.value = JSON.stringify(TicketChase.readState().questions, null, 2);
  settingsPanel.hidden = false;
}

settingsToggle.addEventListener("click", openSettings);
adminLoginForm.addEventListener("submit", event => {
  event.preventDefault();
  adminLoginError.textContent = "";
  if (adminPassword.value === "admin") {
    unlockAdminPage();
    return;
  }
  adminLoginError.textContent = "Wrong password.";
  adminPassword.select();
});
soundToggle.addEventListener("click", () => {
  setSoundEnabled(!soundEnabled);
});
closeSettings.addEventListener("click", () => {
  settingsPanel.hidden = true;
});

saveQuestions.addEventListener("click", () => {
  try {
    const questions = TicketChase.normalizeQuestions(JSON.parse(editor.value));
    const state = TicketChase.readState();
    state.questions = questions;
    state.correctQuestionIds = state.correctQuestionIds.filter(id => questions.some(question => TicketChase.questionId(question.number) === id));
    TicketChase.writeState(state);
    adminStatus.textContent = "Saved. The answer station and bank will use these questions.";
    adminStatus.className = "feedback is-correct";
    renderBank();
  } catch (error) {
    adminStatus.textContent = error.message;
    adminStatus.className = "feedback is-wrong";
  }
});

resetScores.addEventListener("click", () => {
  if (!window.confirm("Reset scores and solved question marks?")) return;
  const state = TicketChase.readState();
  state.groups = state.groups.map(group => ({ ...group, score: 0, correctCount: 0 }));
  state.answers = [];
  state.correctQuestionIds = [];
  state.questionLocks = {};
  TicketChase.writeState(state);
  renderBank();
  adminStatus.textContent = "Scores reset.";
  adminStatus.className = "feedback is-correct";
});

resetAll.addEventListener("click", () => {
  if (!window.confirm("Reset everything to the sample setup?")) return;
  TicketChase.writeState(TicketChase.newState());
  editor.value = JSON.stringify(TicketChase.readState().questions, null, 2);
  renderBank();
  adminStatus.textContent = "Everything was reset.";
  adminStatus.className = "feedback is-correct";
});

submitAnswer.addEventListener("click", submitCurrentAnswer);
closeResult.addEventListener("click", () => {
  modal.hidden = true;
  questionNumber.focus();
});
TicketChase.onStateChange(renderBank);
renderChoices();
updateSoundToggle();
if (requireAdminUnlock()) renderBank();
