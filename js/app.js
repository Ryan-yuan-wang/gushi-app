/**
 * 古诗词背诵助手 - 主应用逻辑
 */
(function () {
  "use strict";

  const STORAGE_KEY = "gushi_progress";
  const LIST_VIEW = "list";
  const DETAIL_VIEW = "detail";
  const VIEW_UNLEARNED = "unlearned";
  const VIEW_LEARNING = "learning";
  const VIEW_MASTERED = "mastered";

  let state = {
    view: LIST_VIEW,
    poems: POEMS,
    filterDynasty: "全部",
    filterType: null,
    searchQuery: "",
    currentId: null,
    currentView: null,
    // Learning session
    quiz: {
      currentIndex: 0,
      correctCount: 0,
      totalLines: 0,
      completed: false,
    },
  };

  // ---- Progress helpers ----
  function getStatus(poemId) {
    try {
      const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return p[poemId] || null;
    } catch (e) {
      return null;
    }
  }

  function setStatus(poemId, status) {
    try {
      const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (status === null) {
        delete p[poemId];
      } else {
        p[poemId] = status;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    } catch (e) {
      /* ignore */
    }
    render();
  }

  function resetAllProgress() {
    if (!confirm("确定要重置所有背诵进度吗？")) return;
    localStorage.removeItem(STORAGE_KEY);
    render();
  }

  function getProgressCounts() {
    const counts = { total: state.poems.length, unlearned: 0, learning: 0, mastered: 0 };
    try {
      const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      state.poems.forEach(function (poem) {
        var s = p[poem.id];
        if (s === "learning") counts.learning++;
        else if (s === "mastered") counts.mastered++;
        else counts.unlearned++;
      });
    } catch (e) {
      counts.unlearned = state.poems.length;
    }
    return counts;
  }

  // ---- Filter/Search ----
  function getFilteredPoems() {
    var list = state.poems;
    if (state.filterDynasty !== "全部") {
      list = list.filter(function (p) { return p.dynasty === state.filterDynasty; });
    }
    if (state.filterType) {
      list = list.filter(function (p) { return p.type === state.filterType; });
    }
    if (state.searchQuery.trim()) {
      var q = state.searchQuery.trim().toLowerCase();
      list = list.filter(function (p) {
        return p.title.toLowerCase().indexOf(q) !== -1 ||
          p.author.toLowerCase().indexOf(q) !== -1 ||
          p.text.some(function (l) { return l.toLowerCase().indexOf(q) !== -1; });
      });
    }
    return list;
  }

  // ---- Render ----
  function render() {
    if (state.view === DETAIL_VIEW && state.currentId) {
      renderDetail();
    } else {
      renderList();
    }
    renderStats();
  }

  function renderStats() {
    var c = getProgressCounts();
    var el = document.getElementById("stats");
    if (el) {
      el.textContent = "已掌握 " + c.mastered + "/" + c.total;
    }
  }

  // ==================== List View ====================
  function renderList() {
    state.view = LIST_VIEW;
    state.currentId = null;
    var backBtn = document.getElementById("back-btn");
    if (backBtn) backBtn.style.display = "none";

    var detail = document.getElementById("detail");
    if (detail) detail.classList.remove("visible");

    var grid = document.getElementById("poem-grid");
    if (!grid) return;
    var poems = getFilteredPoems();

    if (poems.length === 0) {
      grid.innerHTML = "<div class=\"empty-state\"><div class=\"empty-icon\">\u{1F4D6}</div><p>\u6CA1\u6709\u627E\u5230\u5339\u914D\u7684\u53E4\u8BD7\u8BCD</p></div>";
      return;
    }

    var progress = {};
    try {
      progress = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch (e) {}

    var html = "";
    for (var i = 0; i < poems.length; i++) {
      var p = poems[i];
      var st = progress[p.id] || "";
      var statusDot = st ? "<span class=\"card-status " + st + "\"></span>" : "";
      var typeTag = "<span class=\"card-type\">" + p.type + "</span>";
      var preview = "";
      for (var j = 0; j < p.text.length; j++) {
        if (p.text[j] !== "") { preview = p.text[j]; break; }
      }
      html += "<div class=\"poem-card\" data-id=\"" + p.id + "\">" +
        statusDot +
        "<div class=\"card-title\">" + p.title + "</div>" +
        "<div class=\"card-meta\">" + p.dynasty + " \u00B7 " + p.author + " " + typeTag + "</div>" +
        "<div class=\"card-preview\">" + preview.slice(0, 30) + "\u2026</div>" +
        "</div>";
    }
    grid.innerHTML = html;

    var cards = grid.querySelectorAll(".poem-card");
    for (var k = 0; k < cards.length; k++) {
      cards[k].addEventListener("click", function () {
        openPoem(this.dataset.id);
      });
    }
  }

  // ==================== Open Poem ====================
  function openPoem(id) {
    state.view = DETAIL_VIEW;
    state.currentId = id;
    var status = getStatus(id);
    state.currentView = status === "learning" ? VIEW_LEARNING :
      status === "mastered" ? VIEW_MASTERED : VIEW_UNLEARNED;
    renderDetail();
    renderStats();
  }

  // ==================== Detail View ====================
  function renderDetail() {
    var poem = getPoem(state.currentId);
    if (!poem) { renderList(); return; }

    var detail = document.getElementById("detail");
    if (!detail) return;
    detail.classList.add("visible");
    var backBtn = document.getElementById("back-btn");
    if (backBtn) backBtn.style.display = "inline-flex";

    var grid = document.getElementById("poem-grid");
    if (grid) grid.innerHTML = "";

    var status = getStatus(poem.id);

    // Build header
    var html = 
      "<div class=\"detail-header\">" +
      "<div class=\"detail-title\">" + poem.title + "</div>" +
      "<div class=\"detail-author\">" + poem.author + "</div>" +
      "<span class=\"detail-dynasty\">" + poem.dynasty + " \u00B7 " + poem.type + "</span>" +
      "</div>";

    // Status buttons
    html += "<div class=\"status-bar\">" +
      "<button class=\"status-btn" + (status === null ? " active-unlearned" : "") + "\" data-status=\"null\">\u672A\u5B66\u4E60</button>" +
      "<button class=\"status-btn" + (status === "learning" ? " active-learning" : "") + "\" data-status=\"learning\">\u5B66\u4E60\u4E2D</button>" +
      "<button class=\"status-btn" + (status === "mastered" ? " active-mastered" : "") + "\" data-status=\"mastered\">\u5DF2\u638C\u63E1</button>" +
      "</div>";

    // Content based on view mode
    html += "<div class=\"detail-content\" id=\"detail-content\"></div>";

    detail.innerHTML = html;

    // Back button
    

    // Status buttons
    var sBtns = detail.querySelectorAll(".status-btn");
    for (var i = 0; i < sBtns.length; i++) {
      sBtns[i].addEventListener("click", function () {
        var s = this.dataset.status;
        var current = getStatus(poem.id);
        var newStatus = s === "null" ? null : s;
        setStatus(poem.id, newStatus);
        // Update view mode
        state.currentView = newStatus === "learning" ? VIEW_LEARNING :
          newStatus === "mastered" ? VIEW_MASTERED : VIEW_UNLEARNED;
        if (newStatus === "learning") {
          initQuiz(poem.id);
        }
      });
    }

    // Render content
    var content = document.getElementById("detail-content");
    if (content) {
      if (status === "learning") {
        initQuiz(poem.id);
      } else if (status === "mastered") {
        renderMasteredView(poem, content);
      } else {
        renderUnlearnedView(poem, content);
      }
    }
  }

  function getPoem(id) {
    for (var i = 0; i < state.poems.length; i++) {
      if (state.poems[i].id === id) return state.poems[i];
    }
    return null;
  }

  function buildNotesHtml(poem) {
    var notes = poem.notes || (typeof NOTES_DATA !== "undefined" && NOTES_DATA[poem.id]) || [];
    if (notes.length === 0) return "";
    var html = "<div class=\"section-label\">\u6CE8\u91CA</div><div class=\"notes-section\">";
    for (var n = 0; n < notes.length; n++) {
      var note = notes[n];
      html += "<div class=\"note-item\">";
      if (note.link) {
        html += "<a class=\"note-term\" href=\"" + note.link + "\" target=\"_blank\" rel=\"noopener\">" + note.term + "</a>";
      } else {
        html += "<span class=\"note-term\">" + note.term + "</span>";
      }
      html += "<span class=\"note-desc\">" + note.desc + "</span></div>";
    }
    html += "</div>";
    return html;
  }

  // ==================== Unlearned View ====================
  function renderUnlearnedView(poem, container) {
    // Original text
    var html = "<div class=\"section-label\">\u539F\u6587</div><div class=\"original-text\">";
    for (var i = 0; i < poem.text.length; i++) {
      if (poem.text[i] === "") {
        html += "<div class=\"line empty\"></div>";
      } else {
        html += "<div class=\"line\">" + poem.text[i] + "</div>";
      }
    }
    html += "</div>";

    // Translation
    if (poem.translation) {
      html += "<div class=\"section-label\">\u8BD1\u6587</div><div class=\"translation-text\">";
      if (Array.isArray(poem.translation)) {
        for (var j = 0; j < poem.translation.length; j++) {
          if (poem.translation[j] === "") {
            html += "<div class=\"line empty\"></div>";
          } else {
            html += "<div class=\"line\">" + poem.translation[j] + "</div>";
          }
        }
      } else {
        html += "<p class=\"translation-block\">" + poem.translation + "</p>";
      }
      html += "</div>";
    }

    // Notes
    html += buildNotesHtml(poem);

    // Action button
    html += "<div class=\"action-row\">" +
      "<button class=\"primary-btn\" id=\"start-learning-btn\">\u5F00\u59CB\u80CC\u8BF5</button>" +
      "</div>";

    container.innerHTML = html;

    var startBtn = document.getElementById("start-learning-btn");
    if (startBtn) {
      startBtn.addEventListener("click", function () {
        setStatus(poem.id, "learning");
        state.currentView = VIEW_LEARNING;
        initQuiz(poem.id);
      });
    }
  }

  // ==================== Mastered View ====================
  function renderMasteredView(poem, container) {
    var html = "<div class=\"mastered-badge\">\u2713 \u5DF2\u638C\u63E1</div>" +
      "<div class=\"section-label\">\u539F\u6587</div><div class=\"original-text\">";
    for (var i = 0; i < poem.text.length; i++) {
      if (poem.text[i] === "") {
        html += "<div class=\"line empty\"></div>";
      } else {
        html += "<div class=\"line\">" + poem.text[i] + "</div>";
      }
    }
    html += "</div>";

    html += "<div class=\"action-row\">" +
      "<button class=\"secondary-btn\" id=\"review-btn\">\u518D\u7EC3\u4E00\u6B21</button>" +
      "</div>";

    container.innerHTML = html;

    var reviewBtn = document.getElementById("review-btn");
    if (reviewBtn) {
      reviewBtn.addEventListener("click", function () {
        setStatus(poem.id, "learning");
        state.currentView = VIEW_LEARNING;
        initQuiz(poem.id);
      });
    }
  }

  // ==================== Learning / Quiz Mode ====================
  function initQuiz(poemId) {
    var poem = getPoem(poemId);
    if (!poem) return;

    // Build non-empty lines list
    var lines = [];
    for (var i = 0; i < poem.text.length; i++) {
      if (poem.text[i].trim() !== "") {
        lines.push({ index: i, text: poem.text[i] });
      }
    }

    state.quiz = {
      poemId: poemId,
      lines: lines,
      currentIndex: 0,
      correctCount: 0,
      totalLines: lines.length,
      completed: false,
    };

    showQuizQuestion();
  }

  function showQuizQuestion() {
    var quiz = state.quiz;
    var poem = getPoem(quiz.poemId);
    if (!poem) return;

    var content = document.getElementById("detail-content");
    if (!content) return;

    // Check if done
    if (quiz.currentIndex >= quiz.lines.length) {
      showQuizComplete();
      return;
    }

    var currentLine = quiz.lines[quiz.currentIndex];
    var progress = quiz.currentIndex + 1;
    var total = quiz.totalLines;

    var lineLen = currentLine.text.length;
    var answerChars = currentLine.text.match(/[\u4e00-\u9fff]/g) || [];

    // Build poem context: show already completed lines at the top
    var contextHtml = "<div class=\"quiz-context\">";
    for (var i = 0; i < quiz.lines.length; i++) {
      if (i < quiz.currentIndex) {
        contextHtml += "<div class=\"quiz-line done\">" + quiz.lines[i].text + "</div>";
      } else if (i === quiz.currentIndex) {
        contextHtml += "<div class=\"quiz-line current\">\u5F53\u524D\u53E5</div>";
      } else {
        // Show how many lines remaining
        if (i === quiz.currentIndex + 1) {
          contextHtml += "<div class=\"quiz-line pending\">\u2026 (" + (quiz.lines.length - quiz.currentIndex - 1) + "\u53E5\u5F85\u80CC\u8BF5)</div>";
        }
      }
    }
    contextHtml += "</div>";

    var html =
      "<div class=\"quiz-header\">" +
      "<span class=\"quiz-progress\">" + progress + " / " + total + "</span>" +
      "<span class=\"quiz-correct\">\u6B63\u786E: " + quiz.correctCount + "</span>" +
      "</div>" +
      contextHtml +
      "<div class=\"quiz-area\">" +
      "<div class=\"quiz-prompt\">\u6309\u9017\u53F7\u5206\u53E5\uFF0C\u9010\u5B57\u586B\u5165\u4E0B\u4E00\u53E5\uFF08\u5171" + answerChars.length + "\u4E2A\u5B57\uFF09</div>" +
      buildCharQuizHtml(currentLine.text) +
      "<div class=\"quiz-input-row\">" +
      "<button id=\"quiz-submit\" class=\"primary-btn\">\u786E\u5B9A</button>" +
      "</div>" +
      "<button id=\"quiz-show\" class=\"text-btn\">\u770B\u7B54\u6848</button>" +
      "<div id=\"quiz-feedback\"></div>" +
      "</div>";

    content.innerHTML = html;

    bindCharGroupEvents();

    // Submit handler
    function handleSubmit() {
      checkCharQuiz();
    }

    document.getElementById("quiz-submit").addEventListener("click", handleSubmit);

    document.getElementById("quiz-show").addEventListener("click", function () {
      showQuizAnswer();
    });
  }

  function buildCharQuizHtml(lineText) {
    var chars = lineText.split("");
    var html = "<div class=\"char-quiz\" id=\"char-quiz\">";
    var boxesHtml = "";
    var groupOpen = false;
    var charIdx = 0;
    function flushGroup() {
      if (!groupOpen) return;
      html += "<span class=\"char-group\">" +
        "<span class=\"char-boxes\">" + boxesHtml + "</span>" +
        "<input class=\"char-group-input\" maxlength=\"24\" placeholder=\"\u8F93\u5165\u534A\u53E5\" autocomplete=\"off\">" +
        "</span>";
      boxesHtml = "";
      groupOpen = false;
    }
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i];
      if (/[\u4e00-\u9fff]/.test(ch)) {
        groupOpen = true;
        boxesHtml += "<input class=\"char-input\" readonly tabindex=\"-1\" data-idx=\"" + charIdx + "\">";
        charIdx++;
      } else {
        flushGroup();
        html += "<span class=\"char-sep\">" + ch + "</span>";
      }
    }
    flushGroup();
    html += "</div>";
    return html;
  }

  function bindCharQuizEvents() {
    var quizEl = document.getElementById("char-quiz");
    if (!quizEl) return;
    var inputs = quizEl.querySelectorAll(".char-input");
    var total = inputs.length;
    if (total === 0) return;

    function focusNext(current) {
      for (var i = 0; i < total - 1; i++) {
        if (inputs[i] === current) {
          inputs[i + 1].focus();
          break;
        }
      }
    }
    function focusPrev(current) {
      for (var i = 1; i < total; i++) {
        if (inputs[i] === current) {
          inputs[i - 1].focus();
          break;
        }
      }
    }
    function maybeAutoCheck() {
      var filled = 0;
      for (var j = 0; j < inputs.length; j++) {
        if (inputs[j].value.trim()) filled++;
      }
      if (filled === total) checkCharQuiz();
    }
    function spreadChars() {
      var val = input.value;
      if (val.length <= 1) return;
      var group = input.closest ? input.closest(".char-group") : null;
      if (!group) return;
      var groupInputs = group.querySelectorAll(".char-input");
      var start = -1;
      for (var g = 0; g < groupInputs.length; g++) {
        if (groupInputs[g] === input) { start = g; break; }
      }
      if (start < 0) return;
      var chars = val.split("");
      for (var c = 0; c < chars.length && start + c < groupInputs.length; c++) {
        groupInputs[start + c].value = chars[c];
      }
    }
    function groupFilled(group) {
      var groupInputs = group.querySelectorAll(".char-input");
      for (var g = 0; g < groupInputs.length; g++) {
        if (!groupInputs[g].value.trim()) return false;
      }
      return true;
    }
    function focusNextGroup() {
      var groups = document.querySelectorAll(".char-quiz .char-group");
      var currentGroup = input.closest ? input.closest(".char-group") : null;
      for (var g = 0; g < groups.length; g++) {
        if (groups[g] === currentGroup && g < groups.length - 1) {
          var nextInputs = groups[g + 1].querySelectorAll(".char-input");
          if (nextInputs.length) nextInputs[0].focus();
          return;
        }
      }
    }

    for (var i = 0; i < total; i++) {
      (function (input) {
        input._composing = false;
        input.addEventListener("compositionstart", function () {
          input._composing = true;
        });
        input.addEventListener("compositionend", function () {
          input._composing = false;
          spreadChars();
          var group = input.closest ? input.closest(".char-group") : null;
          if (group && groupFilled(group)) {
            focusNextGroup();
          } else if (input.value.length > 0) {
            focusNext(input);
          }
          maybeAutoCheck();
        });
        input.addEventListener("input", function () {
          if (input._composing) return;
          spreadChars();
          var group = input.closest ? input.closest(".char-group") : null;
          if (group && groupFilled(group)) {
            focusNextGroup();
          } else if (input.value.length > 0) {
            focusNext(input);
          }
          maybeAutoCheck();
        });
        input.addEventListener("keydown", function (e) {
          if (e.key === "Backspace" && input.value === "") {
            e.preventDefault();
            focusPrev(input);
          }
        });
      })(inputs[i]);
    }
  }

  function bindCharGroupEvents() {
    var quizEl = document.getElementById("char-quiz");
    if (!quizEl) return;
    var groupInputs = quizEl.querySelectorAll(".char-group-input");
    if (groupInputs.length === 0) return;

    function fillGroup(groupInput) {
      var group = groupInput.closest ? groupInput.closest(".char-group") : null;
      if (!group) return;
      var boxes = group.querySelectorAll(".char-input");
      var chars = groupInput.value.replace(/[\u3000\s]/g, "").split("");
      for (var i = 0; i < boxes.length && i < chars.length; i++) {
        boxes[i].value = chars[i];
      }
    }
    function groupFilled(group) {
      var boxes = group.querySelectorAll(".char-input");
      for (var i = 0; i < boxes.length; i++) {
        if (!boxes[i].value.trim()) return false;
      }
      return true;
    }
    function maybeAutoCheck() {
      var boxes = quizEl.querySelectorAll(".char-input");
      var filled = 0;
      for (var i = 0; i < boxes.length; i++) {
        if (boxes[i].value.trim()) filled++;
      }
      if (filled === boxes.length) checkCharQuiz();
    }
    function focusNextGroupInput(current) {
      for (var i = 0; i < groupInputs.length - 1; i++) {
        if (groupInputs[i] === current) {
          groupInputs[i + 1].focus();
          return;
        }
      }
    }

    for (var i = 0; i < groupInputs.length; i++) {
      (function (input) {
        input._composing = false;
        function handle() {
          fillGroup(input);
          var group = input.closest ? input.closest(".char-group") : null;
          if (group && groupFilled(group)) {
            input.value = "";
            focusNextGroupInput(input);
          }
          maybeAutoCheck();
        }
        input.addEventListener("compositionstart", function () {
          input._composing = true;
        });
        input.addEventListener("compositionend", function () {
          input._composing = false;
          handle();
        });
        input.addEventListener("input", function () {
          if (!input._composing) handle();
        });
        input.addEventListener("keydown", function (e) {
          if (e.key === "Enter") {
            e.preventDefault();
            handle();
          }
        });
      })(groupInputs[i]);
    }
    groupInputs[0].focus();
  }

  function checkCharQuiz() {
    var quiz = state.quiz;
    if (!quiz || quiz.completed) return;
    var currentLine = quiz.lines[quiz.currentIndex];
    var answerChars = currentLine.text.match(/[\u4e00-\u9fff]/g) || [];
    var inputs = document.querySelectorAll(".char-quiz .char-input");
    var feedback = document.getElementById("quiz-feedback");
    if (!feedback) return;

    var allFilled = true;
    var allCorrect = true;
    for (var i = 0; i < inputs.length; i++) {
      var val = inputs[i].value.trim();
      if (!val) allFilled = false;
      var isRight = val === answerChars[i];
      if (val && !isRight) allCorrect = false;
      inputs[i].classList.toggle("char-correct", val === answerChars[i] && val !== "");
      inputs[i].classList.toggle("char-wrong", val !== "" && val !== answerChars[i]);
    }

    if (!allFilled) {
      feedback.className = "quiz-feedback wrong";
      feedback.textContent = "\u8FD8\u6709\u7A7A\u6CA1\u6709\u586B\u5B8C";
      return;
    }

    if (allCorrect) {
      quiz.correctCount++;
      feedback.className = "quiz-feedback correct";
      feedback.textContent = "\u2713 \u6B63\u786E\uFF01";
      var submitBtn = document.getElementById("quiz-submit");
      if (submitBtn) submitBtn.disabled = true;
      for (var j = 0; j < inputs.length; j++) inputs[j].disabled = true;
      setTimeout(function () {
        quiz.currentIndex++;
        showQuizQuestion();
      }, 600);
    } else {
      feedback.className = "quiz-feedback wrong";
      feedback.textContent = "\u2717 \u4E0D\u5BF9\uFF0C\u7EA2\u8272\u5B57\u9700\u8981\u4FEE\u6539\uFF0C\u6539\u5B8C\u540E\u518D\u70B9\u786E\u5B9A";
    }
  }

  function normalizeForCompare(s) {
    return s.replace(/[\u3000\s,.;:!?\uFF0C\u3001\uFF1B\uFF1A\u3002\uFF01\uFF1F\u201C\u201D\u2018\u2019\u300A\u300B\u300E\u300F\uFF08\uFF09\u3014\u3015\u00B7\u2026\u2014\u2013\uFF0D\uFF09]+/g, "")
      .toLowerCase();
  }

  function checkQuizAnswer(userInput) {
    var quiz = state.quiz;
    if (!quiz || quiz.completed) return;

    var currentLine = quiz.lines[quiz.currentIndex];
    var expected = currentLine.text;
    var expectedNorm = normalizeForCompare(expected);
    var userNorm = normalizeForCompare(userInput);

    var feedback = document.getElementById("quiz-feedback");
    if (!feedback) return;

    if (expectedNorm === userNorm) {
      // Correct!
      quiz.correctCount++;
      feedback.className = "quiz-feedback correct";
      feedback.textContent = "\u2713 \u6B63\u786E\uFF01";

      // Auto advance after brief delay
      var submitBtn = document.getElementById("quiz-submit");
      if (submitBtn) submitBtn.disabled = true;
      var input = document.getElementById("quiz-input");
      if (input) input.disabled = true;

      setTimeout(function () {
        quiz.currentIndex++;
        showQuizQuestion();
      }, 600);
    } else {
      // Wrong
      feedback.className = "quiz-feedback wrong";
      feedback.innerHTML = "\u2717 \u4E0D\u5BF9\uFF0C\u8BF7\u518D\u8BD5\u8BD5<br>" +
        "\u4F60\u8F93\u5165\u7684: \u201C" + escapeHtml(userInput) + "\u201D";
      // Clear input for retry
      var input = document.getElementById("quiz-input");
      if (input) {
        input.value = "";
        input.focus();
      }
    }
  }

  function showQuizAnswer() {
    var quiz = state.quiz;
    if (!quiz || quiz.completed) return;
    var currentLine = quiz.lines[quiz.currentIndex];
    var feedback = document.getElementById("quiz-feedback");
    if (!feedback) return;
    feedback.className = "quiz-feedback answer";
    feedback.innerHTML = "\u6B63\u786E\u7B54\u6848: \u201C" + escapeHtml(currentLine.text) + "\u201D";

    // Show "next" button
    var inputRow = document.querySelector(".quiz-input-row");
    if (inputRow) {
      // Check if next button already exists
      if (!document.getElementById("quiz-next")) {
        var nextBtn = document.createElement("button");
        nextBtn.id = "quiz-next";
        nextBtn.className = "primary-btn";
        nextBtn.textContent = "\u4E0B\u4E00\u53E5";
        inputRow.appendChild(nextBtn);
        nextBtn.addEventListener("click", function () {
          quiz.currentIndex++;
          showQuizQuestion();
        });
      }
    }
  }

  function showQuizComplete() {
    var quiz = state.quiz;
    quiz.completed = true;

    var poem = getPoem(quiz.poemId);
    if (!poem) return;

    var content = document.getElementById("detail-content");
    if (!content) return;

    var percent = quiz.totalLines > 0 ? Math.round(quiz.correctCount / quiz.totalLines * 100) : 0;

    var html =
      "<div class=\"quiz-complete\">" +
      "<div class=\"complete-icon\">\u{1F389}</div>" +
      "<h2>\u80CC\u8BF5\u5B8C\u6210\uFF01</h2>" +
      "<p class=\"complete-stats\">\u6B63\u786E\u7387: " + percent + "% (" + quiz.correctCount + "/" + quiz.totalLines + ")</p>" +
      "<div class=\"complete-actions\">" +
      "<button class=\"primary-btn\" id=\"mark-mastered-btn\">\u6807\u8BB0\u4E3A\u5DF2\u638C\u63E1</button>" +
      "<button class=\"secondary-btn\" id=\"retry-btn\">\u518D\u80CC\u4E00\u6B21</button>" +
      "</div>" +
      "</div>";

    content.innerHTML = html;

    document.getElementById("mark-mastered-btn").addEventListener("click", function () {
      setStatus(poem.id, "mastered");
      state.currentView = VIEW_MASTERED;
    });

    document.getElementById("retry-btn").addEventListener("click", function () {
      initQuiz(poem.id);
    });
  }

  function escapeHtml(s) {
    var div = document.createElement("div");
    div.textContent = s;
    return div.innerHTML;
  }

  // ==================== Keyboard Shortcuts ====================
  function handleKeydown(e) {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    if (e.key === "Escape" && state.view === DETAIL_VIEW) {
      renderList();
      e.preventDefault();
    }
  }

  // ==================== Init ====================
  function init() {
    // Search
    var searchInput = document.getElementById("search-input");
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.searchQuery = this.value;
        render();
      });
    }

    // Dynasty select
    var dynastySelect = document.getElementById("dynasty-select");
    if (dynastySelect) {
      var dynasties = new Set();
      for (var i = 0; i < state.poems.length; i++) {
        dynasties.add(state.poems[i].dynasty);
      }
      var order = {"\u5148\u79E6": 0, "\u6C49": 1, "\u664B": 2, "\u5357\u5317\u671D": 3, "\u5510": 4, "\u4E94\u4EE3": 5, "\u5B8B": 6, "\u73B0\u4EE3": 7};
      var arr = ["\u5168\u90E8"];
      var dynArr = [];
      dynasties.forEach(function (d) { dynArr.push(d); });
      dynArr.sort(function (a, b) { return (order[a] || 99) - (order[b] || 99); });
      for (var j = 0; j < dynArr.length; j++) arr.push(dynArr[j]);

      var optionsHtml = "";
      for (var k = 0; k < arr.length; k++) {
        optionsHtml += "<option value=\"" + arr[k] + "\">" + arr[k] + "</option>";
      }
      dynastySelect.innerHTML = optionsHtml;

      dynastySelect.addEventListener("change", function () {
        state.filterDynasty = this.value;
        render();
      });
    }

    // Type filter buttons
    var filterBtns = document.querySelectorAll(".filter-btn[data-type]");
    for (var m = 0; m < filterBtns.length; m++) {
      filterBtns[m].addEventListener("click", function () {
        var t = this.dataset.type;
        state.filterType = state.filterType === t ? null : t;
        var allBtns = document.querySelectorAll(".filter-btn[data-type]");
        for (var n = 0; n < allBtns.length; n++) {
          allBtns[n].classList.remove("active");
        }
        if (state.filterType) this.classList.add("active");
        render();
      });
    }

    // Random button
    var randomBtn = document.getElementById("random-btn");
    if (randomBtn) {
      randomBtn.addEventListener("click", function () {
        var idx = Math.floor(Math.random() * state.poems.length);
        openPoem(state.poems[idx].id);
      });
    }

    // Reset button
    var resetBtn = document.getElementById("reset-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", resetAllProgress);
    }

    // Back button
    var backBtn = document.getElementById("back-btn");
    if (backBtn) {
      backBtn.addEventListener("click", function () {
        renderList();
      });
    }

    // Keyboard
    document.addEventListener("keydown", handleKeydown);

    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
