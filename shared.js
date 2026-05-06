(function () {
  const STORAGE_KEY = "alcatrazMazeState";
  const LEGACY_STORAGE_KEY = "ticketChaseState";
  const channel = "BroadcastChannel" in window ? new BroadcastChannel("alcatraz-maze") : null;
  const ANSWERS = ["A", "B", "C", "D", "E"];

  const defaultQuestions = [
    {
      number: 1,
      text: "Which detail should be checked first before answering?",
      options: { A: "The newest clue", B: "The question number", C: "The group color", D: "The ticket box", E: "The leaderboard" },
      answer: "B"
    },
    {
      number: 2,
      text: "A correct answer at the station gives the team what reward?",
      options: { A: "Two digital coins", B: "A new group name", C: "One physical ticket", D: "A skipped question", E: "A secret password" },
      answer: "C"
    },
    {
      number: 3,
      text: "Which choice is allowed on the answer station?",
      options: { A: "A-E", B: "A-F", C: "True or false only", D: "Numbers only", E: "Any typed answer" },
      answer: "A"
    },
    {
      number: 4,
      text: "What happens when a question has already been solved correctly?",
      options: { A: "It disappears", B: "It becomes greyed out", C: "It doubles points", D: "It changes answer", E: "It opens settings" },
      answer: "B"
    },
    {
      number: 5,
      text: "Where can questions be edited?",
      options: { A: "Leaderboard", B: "Answer popup", C: "Group setup", D: "Settings menu", E: "Question card only" },
      answer: "D"
    }
  ];

  function newState() {
    return {
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      groups: [],
      questions: defaultQuestions,
      correctQuestionIds: [],
      questionLocks: {},
      answers: []
    };
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function readState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY) || "null");
      if (!parsed || !Array.isArray(parsed.questions)) return newState();
      const normalized = {
        ...newState(),
        ...parsed,
        groups: Array.isArray(parsed.groups) ? parsed.groups.map(normalizeGroup) : [],
        questions: normalizeQuestions(parsed.questions),
        correctQuestionIds: Array.isArray(parsed.correctQuestionIds) ? parsed.correctQuestionIds : [],
        questionLocks: normalizeQuestionLocks(parsed.questionLocks, parsed.answers),
        answers: Array.isArray(parsed.answers) ? parsed.answers : []
      };
      if (!localStorage.getItem(STORAGE_KEY)) localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      return normalized;
    } catch {
      return newState();
    }
  }

  function writeState(nextState) {
    const payload = {
      ...nextState,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    if (channel) channel.postMessage({ type: "state-updated" });
    window.dispatchEvent(new CustomEvent("ticket-state-updated"));
    return payload;
  }

  function normalizeQuestions(questions) {
    if (!Array.isArray(questions)) throw new Error("Questions must be an array.");
    const seen = new Set();
    return questions.map((question, index) => {
      const number = Number(question.number || index + 1);
      const answer = String(question.answer || "").trim().toUpperCase();
      const options = question.options || {};
      if (!Number.isInteger(number) || number < 1) throw new Error("Every question needs a positive number.");
      if (seen.has(number)) throw new Error(`Question ${number} is duplicated.`);
      if (!ANSWERS.includes(answer)) throw new Error(`Question ${number} needs answer A, B, C, D, or E.`);
      seen.add(number);
      const normalizedOptions = {};
      ANSWERS.forEach(letter => {
        normalizedOptions[letter] = String(options[letter] || "").trim() || `Option ${letter}`;
      });
      return {
        number,
        text: String(question.text || `Question ${number}`).trim(),
        options: normalizedOptions,
        answer
      };
    }).sort((a, b) => a.number - b.number);
  }

  function normalizeGroup(group) {
    const name = String(group.name || group.groupNumber || "Unnamed group").trim();
    const fallbackId = `group-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "unnamed"}`;
    return {
      ...group,
      id: group.id || fallbackId,
      name,
      members: Array.isArray(group.members) ? group.members : [],
      score: Number(group.score || 0),
      correctCount: Number(group.correctCount || 0)
    };
  }

  function normalizeQuestionLocks(questionLocks, answers = []) {
    const locks = questionLocks && typeof questionLocks === "object" && !Array.isArray(questionLocks)
      ? { ...questionLocks }
      : {};

    if (Array.isArray(answers)) {
      answers.forEach(answer => {
        const id = questionId(Number(answer.questionNumber));
        if (!Number(answer.questionNumber) || !answer.groupId) return;
        if (!locks[id]) {
          locks[id] = {
            ownerGroupId: answer.groupId,
            ownerGroupName: answer.groupName || "",
            wrongCounts: {},
            solved: false
          };
        }
        if (answer.correct) locks[id].solved = true;
        if (!answer.correct) {
          locks[id].wrongCounts = locks[id].wrongCounts || {};
          locks[id].wrongCounts[answer.groupId] = Number(locks[id].wrongCounts[answer.groupId] || 0) + 1;
        }
      });
    }

    Object.keys(locks).forEach(id => {
      const lock = locks[id] || {};
      locks[id] = {
        ownerGroupId: String(lock.ownerGroupId || ""),
        ownerGroupName: String(lock.ownerGroupName || ""),
        wrongCounts: lock.wrongCounts && typeof lock.wrongCounts === "object" ? lock.wrongCounts : {},
        solved: Boolean(lock.solved)
      };
    });

    return locks;
  }

  function questionId(number) {
    return `q${number}`;
  }

  function formatPoints(points) {
    return `${points} ${Math.abs(points) === 1 ? "pt" : "pts"}`;
  }

  function leaderboard(state = readState()) {
    return clone(state.groups)
      .map(group => ({ ...group, score: Number(group.score || 0) }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }

  function onStateChange(callback) {
    window.addEventListener("storage", event => {
      if (event.key === STORAGE_KEY) callback();
    });
    window.addEventListener("ticket-state-updated", callback);
    if (channel) channel.addEventListener("message", callback);
  }

  window.TicketChase = {
    ANSWERS,
    defaultQuestions,
    formatPoints,
    leaderboard,
    newState,
    normalizeQuestions,
    onStateChange,
    questionId,
    readState,
    writeState
  };
})();
