/* NVU coach: deterministic guided retry with optional, explicit browser speech input.
   No audio capture, storage, scoring, model or network calls in this module. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NVUCoach = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  var MAX_TEXT = 400;
  var MAX_ATTEMPTS = 100;
  var PRIVACY_NOTICE = 'Optional microphone. Your browser speech service may process audio remotely; this app does not record, upload or retain it. You can type instead. Browser transcription is not a pronunciation score.';
  var DEFAULT_HINT = 'Think about the meaning and grammar of the question before trying an answer.';
  var DEFAULT_REASON = 'Check whether your response expresses the requested meaning and form.';
  function clean(s) {
    return typeof s === 'string' ? s.trim().replace(/\s+/g, ' ').slice(0, MAX_TEXT) : '';
  }
  function normalize(s) {
    return clean(s).normalize('NFKC').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[.!?]+$/g, '').trim();
  }
  function safeText(s) {
    return typeof s === 'string' && s.length <= MAX_TEXT ? clean(s) : '';
  }
  function containsAnswer(hint, answers) {
    var h = normalize(hint);
    return answers.some(function (a) {
      if (!a) return false;
      var words = h.split(/[\s.,!?;:()\[\]{}"']+/).filter(Boolean);
      if (a.length <= 2 && a.indexOf(' ') < 0) return words.indexOf(a) >= 0;
      return h.indexOf(a) >= 0;
    });
  }
  function createExplain(options) {
    var o = options || {};
    var prompt = safeText(o.prompt);
    var answer = safeText(o.answer);
    if (!prompt || !answer) throw new TypeError('Prompt and answer must be nonempty bounded text');
    var aliases = Array.isArray(o.aliases) ? o.aliases.slice(0, 20).map(safeText).filter(Boolean) : [];
    var answers = [answer].concat(aliases).map(normalize).filter(Boolean);
    if (!answers.length) throw new TypeError('Answer is not usable');
    var hints = Array.isArray(o.hints) ? o.hints.slice(0, 4).map(safeText).filter(Boolean) : [];
    // Never echo a configured answer through a pre-attempt hint.
    hints = hints.filter(function (h) { return !containsAnswer(h, answers); });
    if (!hints.length && !containsAnswer(DEFAULT_HINT, answers)) hints = [DEFAULT_HINT];
    var reason = safeText(o.correctionReason) || DEFAULT_REASON;
    var hintIndex = 0;
    var lastHint = null;
    var attempts = 0;
    var attempted = false;
    var correct = null;
    function state() {
      return {
        prompt: prompt,
        attempted: attempted,
        correct: correct,
        attempts: attempts,
        hint: lastHint,
        remainingHints: Math.max(0, hints.length - hintIndex),
        reason: attempted && correct === false ? reason : null,
        answer: attempted ? answer : null,
        canRetry: attempted && !correct && attempts < MAX_ATTEMPTS,
        canAttempt: !attempted && attempts < MAX_ATTEMPTS
      };
    }
    function hint() {
      if (hintIndex < hints.length) lastHint = hints[hintIndex++];
      return state();
    }
    function attempt(text) {
      var t = safeText(text);
      // An empty submission is not a learner attempt; do not reveal the answer.
      if (!t || !normalize(t) || attempted || attempts >= MAX_ATTEMPTS) return state();
      attempts += 1;
      attempted = true;
      correct = answers.indexOf(normalize(t)) >= 0;
      return state();
    }
    function retry() {
      if (attempted && correct === false && attempts < MAX_ATTEMPTS) {
        attempted = false;
        correct = null;
        lastHint = null;
        hintIndex = 0;
      }
      return state();
    }
    return Object.freeze({getState:state,hint:hint,attempt:attempt,retry:retry});
  }
  function createSpeech(options) {
    var o = options || {};
    var env = o.env || (typeof globalThis === 'object' ? globalThis : {});
    var lang = typeof o.lang === 'string' && /^[a-z]{2,3}(?:-[a-zA-Z]{2,8}){0,2}$/.test(o.lang) ? o.lang : 'en-US';
    var mode = 'manual';
    var status = 'ready';
    var fallback = null;
    var active = null;
    var timer = null;
    var destroyed = false;
    function available() {
      return typeof (env.SpeechRecognition || env.webkitSpeechRecognition) === 'function';
    }
    function state() {
      return {mode:mode,status:status,fallback:fallback,available:available(),privacyNotice:PRIVACY_NOTICE,pronunciationScore:null};
    }
    function notify() {
      var result = state();
      if (typeof o.onState === 'function') {
        try { o.onState(result); } catch (_err) { /* UI failure cannot retain microphone. */ }
      }
      return result;
    }
    function publish(text,source) {
      var result = {text:safeText(text),source:source,pronunciationScore:null,notice:'Transcript only; review what was recognized. No pronunciation or health inference.'};
      if (!result.text) return null;
      if (typeof o.onTranscript === 'function') {
        try { o.onTranscript(result); } catch (_err) { /* No logging of transcript. */ }
      }
      return result;
    }
    function clearDeadline() {
      if (timer !== null) {
        var clear = typeof env.clearTimeout === 'function' ? env.clearTimeout.bind(env) : clearTimeout;
        clear(timer);
      }
      timer = null;
    }
    function detach(shouldAbort) {
      var recognizer = active;
      active = null;
      clearDeadline();
      if (!recognizer) return;
      recognizer.onresult = recognizer.onerror = recognizer.onend = recognizer.onstart = null;
      if (shouldAbort && typeof recognizer.abort === 'function') {
        try { recognizer.abort(); } catch (_err) {}
      }
    }
    function finish(nextStatus,nextFallback,abort) {
      detach(abort);
      mode = 'manual';
      status = nextStatus;
      fallback = nextFallback || null;
      return notify();
    }
    function isTrustedClick(event) {
      if (!event || event.type !== 'click' || event.isTrusted !== true) return false;
      if (typeof env.Event === 'function' && !(event instanceof env.Event)) return false;
      if (env.navigator && env.navigator.userActivation && env.navigator.userActivation.isActive !== true) return false;
      return true;
    }
    function startFromClick(event, consent) {
      if (destroyed) return state();
      // A genuine UI action and informed opt-in must both occur; no synthetic click.
      if (!isTrustedClick(event) || !consent || consent.consent !== true) {
        if (active) return state();
        return finish('ready','manual-choice',false);
      }
      if (active) return state();
      if (!available()) return finish('fallback','unsupported',false);
      var Ctor = env.SpeechRecognition || env.webkitSpeechRecognition;
      var r;
      try {
        r = new Ctor();
        active = r;
        r.lang = lang;
        r.interimResults = false;
        r.continuous = false;
        r.maxAlternatives = 1;
        // Prefer on-device recognition when available, but never install/download language packs.
        if ('processLocally' in r) r.processLocally = true;
        r.onstart = function () {
          if (r !== active) return;
          mode = 'speech'; status = 'listening'; fallback = null; notify();
        };
        r.onresult = function (eventResult) {
          if (r !== active) return;
          var results = eventResult && eventResult.results;
          var index = eventResult && Number.isInteger(eventResult.resultIndex) ? eventResult.resultIndex : 0;
          var finalText = '';
          if (results && Number.isInteger(results.length) && results.length <= 20) {
            for (var i = Math.max(0,index); i < results.length; i += 1) {
              if (results[i] && results[i].isFinal === true && results[i][0]) {
                finalText = safeText(results[i][0].transcript); break;
              }
            }
          }
          if (!finalText) return;
          finish('transcribed',null,true);
          publish(finalText,'speech-transcript');
        };
        r.onerror = function (e) {
          if (r !== active) return;
          var err = e && e.error;
          var why = (err === 'not-allowed' || err === 'service-not-allowed') ? 'permission-denied' :
            err === 'audio-capture' ? 'no-mic' : err === 'no-speech' ? 'no-speech' :
            err === 'language-not-supported' ? 'local-language-unavailable' : 'speech-unavailable';
          // Never retry automatically after denial, network error or unavailable microphone.
          finish('fallback',why,true);
        };
        r.onend = function () {
          if (r === active) finish('fallback','no-final-transcript',false);
        };
        mode = 'speech'; status = 'starting'; fallback = null;
        var schedule = typeof env.setTimeout === 'function' ? env.setTimeout.bind(env) : setTimeout;
        timer = schedule(function () { if (r === active) finish('fallback','timeout',true); }, 20000);
        if (timer && typeof timer.unref === 'function') timer.unref();
        // Notify after start so a synchronous UI callback cannot cancel then still start the mic.
        r.start();
        if (r === active) return notify();
        return state();
      } catch (_err) {
        return finish('fallback','start-failed',true);
      }
    }
    function stop() {
      if (!active) return state();
      var r = active;
      status = 'stopping';
      try { r.stop(); if (r === active) return notify(); return state(); }
      catch (_err) { return finish('fallback','stop-failed',true); }
    }
    function cancel() { return finish('ready',null,true); }
    function manual(text) {
      if (destroyed) return null;
      // A manual choice always cancels any outstanding microphone session.
      finish('ready',null,true);
      return publish(text,'manual');
    }
    function dispose() {
      destroyed = true;
      return finish('closed',null,true);
    }
    return Object.freeze({getState:state,startFromClick:startFromClick,stop:stop,cancel:cancel,manual:manual,dispose:dispose});
  }
  return Object.freeze({createExplain:createExplain,createSpeech:createSpeech,normalize:normalize,PRIVACY_NOTICE:PRIVACY_NOTICE});
});
