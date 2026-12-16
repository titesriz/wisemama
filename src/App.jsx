import { buildLessonWordSet } from './lib/vocabularyOrder.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import AudioStandaloneUI from './components/AudioStandaloneUI.jsx';
import CoachMark from './components/CoachMark.jsx';
import DailyRituelFlow from './components/DailyRituelFlow.jsx';
import EmotionalDuoSystem from './components/EmotionalDuoSystem.jsx';
import AudioOnlyPage from './components/AudioOnlyPage.jsx';
import FlashcardOnlyPage from './components/FlashcardOnlyPage.jsx';
import FlashcardStandaloneUI from './components/FlashcardStandaloneUI.jsx';
import FTUEFlow from './components/FTUEFlow.jsx';
import LandingPage from './components/LandingPage.jsx';
import LessonEditorBeta from './components/LessonEditorBeta.jsx';
import VocabularyEditorPage from './components/VocabularyEditorPage.jsx';
import LessonSelectionPage from './components/LessonSelectionPage.jsx';
import LessonTextView from './components/LessonTextView.jsx';
import ModeAvatar from './components/ModeAvatar.jsx';
import ParentModeDashboard from './components/ParentModeDashboard.jsx';
import UnifiedLearningFlow from './components/UnifiedLearningFlow.jsx';
import RadicalOnlyPage from './components/RadicalOnlyPage.jsx';
import WritingPractice from './components/WritingPractice.jsx';
import WritingOnlyPage from './components/WritingOnlyPage.jsx';
import HskWordPage from './components/HskWordPage.jsx';
import HskWritingPage from './components/HskWritingPage.jsx';
import HskWordSelectionPage from './components/HskWordSelectionPage.jsx';
import ColorsWordPage from './components/ColorsWordPage.jsx';
import ColorsWritingPage from './components/ColorsWritingPage.jsx';
import ColorsQuizPage from './components/ColorsQuizPage.jsx';
import ColorsWritingTest from './components/ColorsWritingTest.jsx';
import ClothingWordPage from './components/ClothingWordPage.jsx';
import ClothingWritingPage from './components/ClothingWritingPage.jsx';
import ClothingQuizPage from './components/ClothingQuizPage.jsx';
import RadicalWordPage from './components/RadicalWordPage.jsx';
import RadicalWritingPage from './components/RadicalWritingPage.jsx';
import RadicalQuizPage from './components/RadicalQuizPage.jsx';
import HskQuizPage from './components/HskQuizPage.jsx';
import LessonQuizPage from './components/LessonQuizPage.jsx';
import LessonRecap from './components/LessonRecap.jsx';
import MatchSession from './components/MatchSession.jsx';
import { SERIES_LENGTH } from './lib/seriesEval.js';
import { askToLeave, isExerciseInProgress } from './lib/exitGuard.js';
import NumbersSession from './components/NumbersSession.jsx';
import ClozeSession from './components/ClozeSession.jsx';
import StrokeCountSession from './components/StrokeCountSession.jsx';
import RadicalFamiliesPage from './components/RadicalFamiliesPage.jsx';
import RadicalClueSession from './components/RadicalClueSession.jsx';
import StructuresPage from './components/StructuresPage.jsx';
import StructureQuizSession from './components/StructureQuizSession.jsx';
import StructureTraceSession from './components/StructureTraceSession.jsx';
import StructurePartsSession from './components/StructurePartsSession.jsx';
import StructureWriteSession from './components/StructureWriteSession.jsx';
import PinyinBuildSession from './components/PinyinBuildSession.jsx';
import DictionaryLookupPage from './components/DictionaryLookupPage.jsx';
import SentenceTilesSession from './components/SentenceTilesSession.jsx';
import QuestionAnswerSession from './components/QuestionAnswerSession.jsx';
import DictionarySession from './components/DictionarySession.jsx';
import StrokeRadicalSession from './components/StrokeRadicalSession.jsx';
import BasicStrokesPage from './components/BasicStrokesPage.jsx';
import StrokeOrderSession from './components/StrokeOrderSession.jsx';
import StrokeRulesPage from './components/StrokeRulesPage.jsx';
import LessonVocabWordPage from './components/LessonVocabWordPage.jsx';
import LessonVocabWritingPage from './components/LessonVocabWritingPage.jsx';
import ChoiceHubPage from './components/ChoiceHubPage.jsx';
import LessonWritingSetupPage from './components/LessonWritingSetupPage.jsx';
import hskWords from './data/hsk1-words.json';
import colorsWords from './data/colors-words.json';
import clothingWords from './data/clothing-words.json';
import radicalsWords from './data/radicals-words.json';
import { useAvatar } from './context/AvatarContext.jsx';
import { useLessons } from './context/LessonsContext.jsx';
import { useMode } from './context/ModeContext.jsx';
import { useScriptMode } from './context/ScriptModeContext.jsx';
import {
  readFtueState,
  resetAllWiseMamaData,
  saveFtueState,
} from './lib/ftueStorage.js';
import { applyHanziFontPreference, getHanziFontPreference } from './lib/hanziFont.js';
import { isDevMode } from './config.js';
import { SCREEN } from './lib/screens.js';
import AppShell, { AvatarEditorModal } from './components/AppShell.jsx';
import ParentSpacePage from './components/ParentSpacePage.jsx';
import { loadLastActivity, saveLastActivity } from './lib/lastActivity.js';
import { useActiveTime } from './hooks/useActiveTime.js';
import LessonTrackPage from './components/LessonTrackPage.jsx';
import PackChoicePage from './components/PackChoicePage.jsx';
import PackLessonsPage from './components/PackLessonsPage.jsx';
import { currentLessonOf, lessonSummary, neighbourStep } from './lib/packChoice.js';
import PinyinPlayPage from './components/PinyinPlayPage.jsx';
import NumbersLadderPage from './components/NumbersLadderPage.jsx';
import PlaneGamePage from './components/PlaneGamePage.jsx';
import { getLessonsByOrder } from './utils/lessons/lessonOrder.js';
import { lessonTrack } from './lib/lessonTrack.js';
import { charsOf, evaluationCovered, lessonRecap, nextEvaluationItems, stepScope, trackProgress, writingModeFor } from './lib/trackProgress.js';
import { getTrackVisits, recordTrackVisit } from './lib/trackVisits.js';
import { entryStatus, proofsFromEvents } from './lib/acquisition.js';
import { getDeckEvents, getProfileEvents, lastFlashcardMarks, logQuizEvent } from './lib/quizLog.js';
import { getSeriesRecords } from './lib/seriesLog.js';
// Packs whose lessons open on their track (LessonTrackPage) rather than
// straight on the text.
import { earlierLessonItems, isTrackPack, knownBefore, trackOptions } from './lib/acquisitionReport.js';

const appTitle = 'WiseMama - Apprendre le chinois';
const progressStorageKey = 'wisemama-progress-v1';
const tutorialStorageKey = 'wisemama-tutorial-v1';

const MODULES = {
  PARENT_HOME: 'parent-home',
  LESSONS: 'lessons',
  FLASHCARDS: 'flashcards',
  AUDIO: 'audio',
  WRITING: 'writing',
  QUIZ: 'quiz',
  RADICAL: 'radical',
  LEARNING_FLOW: 'learning-flow',
  EMOTIONAL_DUO: 'emotional-duo',
};

const STANDALONE_VIEW = {
  NONE: 'none',
  WRITING: 'writing',
  RADICAL: 'radical',
  FLASHCARDS: 'flashcards',
  AUDIO: 'audio',
  LEARNING_FLOW: 'learning-flow',
  LESSON_SELECT: 'lesson-select',
  HSK_WORDS: 'hsk-words',
  HSK_WRITING: 'hsk-writing',
  HSK_SELECT: 'hsk-select',
  HSK_QUIZ: 'hsk-quiz',
  LESSON_QUIZ: 'lesson-quiz',
  LESSON_VOCAB_WORDS: 'lesson-vocab-words',
  LESSON_VOCAB_WRITING: 'lesson-vocab-writing',
  LESSON_WORD_SELECT: 'lesson-word-select',
  COLORS_WORDS: 'colors-words',
  COLORS_WRITING: 'colors-writing',
  COLORS_QUIZ: 'colors-quiz',
  COLORS_WRITING_TEST: 'colors-writing-test',
  CLOTHING_WORDS: 'clothing-words',
  CLOTHING_WRITING: 'clothing-writing',
  CLOTHING_QUIZ: 'clothing-quiz',
  RADICAL_WORDS: 'radical-words',
  RADICAL_WRITING: 'radical-writing',
  RADICAL_QUIZ: 'radical-quiz',
  LESSON_PICKER: 'lesson-picker',
  VOCAB_HUB: 'vocab-hub',
  THEME_SELECT: 'theme-select',
  WRITING_HUB: 'writing-hub',
  WRITING_THEME_SELECT: 'writing-theme-select',
  DICTEE_HUB: 'dictee-hub',
  DICTEE_THEME_SELECT: 'dictee-theme-select',
  MATCH_HUB: 'match-hub',
  MATCH: 'match',
  NUMBERS: 'numbers',
  CLOZE: 'cloze',
  STROKE_COUNT: 'stroke-count',
  RADICAL_FAMILIES: 'radical-families',
  RADICAL_CLUE: 'radical-clue',
  STRUCTURES: 'structures',
  STRUCTURE_QUIZ: 'structure-quiz',
  STRUCTURE_TRACE: 'structure-trace',
  STRUCTURE_PARTS: 'structure-parts',
  STRUCTURE_WRITE: 'structure-write',
  PINYIN_BUILD: 'pinyin-build',
  DICTIONARY_LOOKUP: 'dictionary-lookup',
  SENTENCE_TILES: 'sentence-tiles',
  QUESTION_ANSWER: 'question-answer',
  DICTIONARY_HUB: 'dictionary-hub',
  GAMES_HUB: 'games-hub',
  PINYIN_PLAY: 'pinyin-play',
  NUMBERS_LADDER: 'numbers-ladder',
  PLANE_GAME: 'plane-game',
  DICTIONARY: 'dictionary',
  STROKE_RADICAL: 'stroke-radical',
  BASIC_STROKES: 'basic-strokes',
  STROKE_ORDER_HUB: 'stroke-order-hub',
  STROKE_RULES: 'stroke-rules',
  STROKE_ORDER: 'stroke-order',
  LESSON_WRITING_SETUP: 'lesson-writing-setup',
  TEST_HUB: 'test-hub',
  LESSON_EDITOR: 'lesson-editor',
};

const hskProgressStorageKey = 'wisemama-hsk1-progress-v1';

function readHskProgress() {
  try {
    const raw = localStorage.getItem(hskProgressStorageKey);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    const index = Number(parsed?.wordIndex);
    if (Number.isInteger(index) && index >= 0 && index < hskWords.length) return index;
  } catch {
    // no-op
  }
  return 0;
}

function getCardKey(lessonId, cardId) {
  return `${lessonId}:${cardId}`;
}


function getLessonTextRouteId(pathname) {
  const match = pathname.match(/^\/lesson\/([^/]+)\/text\/?$/);
  if (!match) return '';
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function getDefaultModuleByRole(role) {
  return role === 'parent' ? MODULES.PARENT_HOME : MODULES.FLASHCARDS;
}

const WRITING_MODE_DIFFICULTY = { facile: 1, moyen: 2, difficile: 3, dictee: 3 };
const WRITING_MODE_LABEL = { facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile', dictee: 'Dictée' };
const WRITING_MODES = ['facile', 'moyen', 'difficile', 'dictee'];
const PARENT_GATE_CODE = '2027';

export default function App() {
  const { mode, isParentMode, switchToChild, switchToParent } = useMode();
  const { setMode: setScriptMode } = useScriptMode();
  const {
    profiles,
    activeProfile,
    activeProfileId,
    setActiveProfileId,
    getProfileById,
    createProfile,
    setProfileName,
    setProfileAvatar,
  } = useAvatar();
  const {
    lessons: lessonOptions,
    activeLessonId,
    setActiveLesson,
    ensureActiveLesson,
    createLesson,
    updateLesson,
    removeLesson,
    duplicateLesson,
    getPacks,
    setPackEnabled,
    getPackLessons,
    exportAllData,
  } = useLessons();
  const activeLesson = lessonOptions.find((lesson) => lesson.id === activeLessonId) || null;
  const [cardIndex, setCardIndex] = useState(0);
  const [starsByProfile, setStarsByProfile] = useState({});
  const [enteredApp, setEnteredApp] = useState(false);
  // What "Reprendre" on the landing page resumes - { contentLabel,
  // modeLabel, resume } where resume() replays the exact navigation that
  // was used to reach that screen. Set at each landing-rooted entry point
  // right before the navigation itself happens.
  const [lastActivity, setLastActivityState] = useState(null);
  // Kept across reloads: each activity carries a `replay` description that
  // is saved (lib/lastActivity.js); `resume` is rebuilt from it on load.
  const replayActivityRef = useRef(null);
  const rememberActivity = (activity) => {
    setLastActivityState(activity);
    saveLastActivity(activity);
  };
  const setLastActivity = rememberActivity;
  // Every screen reached from the landing page (enteredApp === false) is
  // child-facing - parent mode only exists behind enteredApp === true and
  // isDevMode. Several landing/hub entry points added this session don't
  // explicitly switch the active profile to the child (unlike the older
  // ones), which let a stale "parent" active profile leak into shared
  // chrome like the sticky header avatar. Enforcing it here, once, covers
  // every current and future landing-rooted screen instead of patching
  // each entry function individually.
  useEffect(() => {
    if (enteredApp) return;
    const childProfile = profiles.find((profile) => profile.role === 'child') || profiles[0];
    if (childProfile && activeProfileId !== childProfile.id) {
      setActiveProfileId(childProfile.id);
    }
  }, [enteredApp, profiles, activeProfileId, setActiveProfileId]);
  const [standaloneView, setStandaloneView] = useState(STANDALONE_VIEW.NONE);
  const [showParentSpace, setShowParentSpace] = useState(false);
  const [showParentGate, setShowParentGate] = useState(false);
  const [parentGateInput, setParentGateInput] = useState('');
  const [parentGateError, setParentGateError] = useState(false);
  const [parentGateAction, setParentGateAction] = useState(null);
  // Where Retour from the lesson editor goes: 'landing' (default) |
  // 'parentSpace' | 'lessonText' (back to the exact lesson being edited).
  const [lessonEditorReturnTo, setLessonEditorReturnTo] = useState('landing');
  // The fiche to show first when the editor is opened from a fiche (its hanzi).
  const [lessonEditorInitialCard, setLessonEditorInitialCard] = useState('');
  const [lessonEditorInitialId, setLessonEditorInitialId] = useState('');
  const [showVocabularyEditor, setShowVocabularyEditor] = useState(false);
  const [lessonTextLessonId, setLessonTextLessonId] = useState(() => getLessonTextRouteId(window.location.pathname));
  // A track lesson's text opened from its track: { level, vocabulary }
  // (null: the track itself is shown).
  const [trackText, setTrackText] = useState(null);
  // Leçon -> the chosen pack ('' : the pack choice; '__unpacked': Mes leçons).
  const [lessonPackId, setLessonPackId] = useState('');
  // The track step on screen, for the footer's cursor (TrackBar).
  const [trackCursor, setTrackCursor] = useState(null);
  // Writing or Évaluation opened from a track step: { lessonId, level,
  // kind: 'ecriture' | 'evaluation', hanzi } - what it covers. Cleared by
  // every other way into a lesson.
  const [trackScope, setTrackScope] = useState(null);
  // Lifted out of LessonTextView so the AppShell header's folder icon
  // (outside LessonTextView's own DOM subtree) can toggle the same picker.
  const [showLessonTextPicker, setShowLessonTextPicker] = useState(false);
  const [returnToLessonText, setReturnToLessonText] = useState(false);
  const [lessonJourneyQueue, setLessonJourneyQueue] = useState([]);
  const [lessonJourneyPosition, setLessonJourneyPosition] = useState(0);
  // A track's Écriture: each card of the journey with its own mode
  // (writingModeFor), null when the child chose one mode for all.
  const [journeyModes, setJourneyModes] = useState(null);
  // The lesson whose end-of-lesson recap is on screen (LessonRecap.jsx).
  const [recapLessonId, setRecapLessonId] = useState('');
  const [unifiedFlowStepIndex, setUnifiedFlowStepIndex] = useState(0);
  const [writingDifficulty, setWritingDifficulty] = useState(1);
  // Mode picked on the writing setup screen; drives the breadcrumb label.
  // Dictée and difficile both run at writingDifficulty 3.
  const [lessonWritingMode, setLessonWritingMode] = useState('facile');
  // Inline mode switcher opened from the breadcrumb's icon next to the
  // current mode label (e.g. "Facile") - lets you change mode without
  // leaving the writing screen or losing the current character/position.
  const [showWritingModeSwitcher, setShowWritingModeSwitcher] = useState(false);
  const [hskWordIndex, setHskWordIndex] = useState(() => readHskProgress());
  const [colorsWordIndex, setColorsWordIndex] = useState(0);
  const [clothingWordIndex, setClothingWordIndex] = useState(0);
  const [radicalWordIndex, setRadicalWordIndex] = useState(0);
  // What the shared lesson picker (reached from the Lecons/Vocabulaire/
  // Test hub buttons) does once a lesson is chosen, and which hub screen
  // "Retour" should land back on.
  const [lessonPickerIntent, setLessonPickerIntent] = useState('text');
  const [lessonPickerReturnTo, setLessonPickerReturnTo] = useState(STANDALONE_VIEW.NONE);
  // null = the full question-type mix (every other quiz entry point); set
  // only by the Test hub's Comprehension/Ecouter picks, and reset to null
  // by every other path into LESSON_QUIZ so it never leaks across sessions.
  const [quizAllowedTypes, setQuizAllowedTypes] = useState(null);
  // The lesson whose « Évaluation » menu opened the current exercise: its
  // path at the top then stays under the lesson (review of 2026-12-08).
  const [lessonEvalFrom, setLessonEvalFrom] = useState('');
  // The mode chosen in the lesson quiz (quiz | series), for the path; the
  // reset key brings the lesson quiz back to its menu.
  const [lessonQuizMode, setLessonQuizMode] = useState(null);
  const [lessonQuizResetKey, setLessonQuizResetKey] = useState(0);
  // Which words the association exercise uses: 'lesson' (the active lesson)
  // or a theme deck ('hsk', 'colors', 'clothing', 'radicals').
  const [matchSource, setMatchSource] = useState('lesson');
  // Dictionary game: 'lesson' (the active lesson's characters) or 'search' (any character met).
  const [dictionaryMode, setDictionaryMode] = useState('search');
  // Difficulty passed to the deck writing screens (Colors/Clothing/
  // Radicals/HSK1/lesson-vocab) - 1 (easy, character shown) for normal
  // Ecriture entries, 3 (hard, character hidden) for Dictee entries. Reset
  // to 1 by every non-Dictee path into these screens so it never leaks.
  const [deckWritingDifficulty, setDeckWritingDifficulty] = useState(1);
  const [vocabWordIndex, setVocabWordIndex] = useState(0);
  // Set only when a vocab word is opened by tapping it in the lesson text -
  // a narrow [word, ...its component characters] deck instead of browsing
  // the full lesson. Null everywhere else (normal full-lesson browsing).
  const [vocabWordSubset, setVocabWordSubset] = useState(null);
  const [activeModule, setActiveModule] = useState(MODULES.LESSONS);
  const [showAvatarEditorModal, setShowAvatarEditorModal] = useState(false);
  const [showProfilePicker, setShowProfilePicker] = useState(false);
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [ftueState, setFtueState] = useState(() => readFtueState());
  const [showFtue, setShowFtue] = useState(() => !readFtueState().completed);
  const [showDailyRituel, setShowDailyRituel] = useState(false);
  const [showTutorial, setShowTutorial] = useState(() => {
    try {
      const raw = localStorage.getItem(tutorialStorageKey);
      if (!raw) return false;
      const parsed = JSON.parse(raw || '{}');
      return !parsed.completed;
    } catch {
      return false;
    }
  });
  const [tutorialStep, setTutorialStep] = useState(0);

  const tutorialSteps = useMemo(
    () => [
      {
        id: 'listen',
        module: MODULES.FLASHCARDS,
        selector: '[data-coach="listen"]',
        title: 'Ecoute',
        description: 'Appuie sur Ecouter pour entendre la prononciation.',
      },
      {
        id: 'speak',
        module: MODULES.AUDIO,
        selector: '[data-coach="speak"]',
        title: 'Parle',
        description: 'Enregistre ta voix pour comparer avec le modele.',
      },
      {
        id: 'write',
        module: MODULES.WRITING,
        selector: '[data-coach="write"]',
        title: 'Ecris',
        description: 'Trace le caractere puis verifie ton geste.',
      },
      {
        id: 'continue',
        module: MODULES.FLASHCARDS,
        selector: '[data-coach="continue"]',
        title: 'Continue',
        description: 'Passe a la carte suivante pour continuer la lecon.',
      },
    ],
    [],
  );

  useEffect(() => {
    applyHanziFontPreference(getHanziFontPreference());
  }, []);

  useEffect(() => {
    try {
      const tutorialRaw = localStorage.getItem(tutorialStorageKey);
      if (!tutorialRaw) {
        localStorage.setItem(tutorialStorageKey, JSON.stringify({ completed: true }));
        setShowTutorial(false);
      }
    } catch {
      // no-op
    }
  }, []);

  useEffect(() => {
    ensureActiveLesson();
  }, [ensureActiveLesson, lessonOptions.length]);

  useEffect(() => {
    if (!lessonTextLessonId) return;
    if (standaloneView !== STANDALONE_VIEW.NONE) return;
    const exists = lessonOptions.some((lesson) => lesson.id === lessonTextLessonId);
    if (exists && activeLessonId !== lessonTextLessonId) {
      setActiveLesson(lessonTextLessonId);
      setCardIndex(0);
    }
  }, [activeLessonId, lessonOptions, lessonTextLessonId, setActiveLesson, standaloneView]);

  useEffect(() => {
    setCardIndex(0);
  }, [activeLessonId]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(progressStorageKey);
      if (!stored) return;
      const parsed = JSON.parse(stored);
      if (!parsed || typeof parsed !== 'object') return;

      if (parsed.starsByProfile && typeof parsed.starsByProfile === 'object') {
        setStarsByProfile(parsed.starsByProfile);
        return;
      }

      if (parsed.starsByCard && typeof parsed.starsByCard === 'object') {
        setStarsByProfile({
          'child-default': parsed.starsByCard,
        });
      }
    } catch {
      setStarsByProfile({});
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(progressStorageKey, JSON.stringify({ starsByProfile }));
  }, [starsByProfile]);

  useEffect(() => {
    if (!activeProfile) return;
    if (activeProfile.role === 'parent') switchToParent();
    else switchToChild();
  }, [activeProfile, switchToChild, switchToParent]);

  // The child's active session time (hooks/useActiveTime.js), paused in the
  // parent space and the lesson editor.
  useActiveTime(
    activeProfile?.role === 'child' ? activeProfile.id : null,
    !showParentSpace && standaloneView !== STANDALONE_VIEW.LESSON_EDITOR,
  );

  useEffect(() => {
    if (
      !isParentMode &&
      (activeModule === MODULES.LESSONS || activeModule === MODULES.PARENT_HOME)
    ) {
      setActiveModule(MODULES.FLASHCARDS);
    }
  }, [activeModule, isParentMode]);

  useEffect(() => {
    if (![1, 2, 3].includes(writingDifficulty)) {
      setWritingDifficulty(1);
    }
  }, [writingDifficulty]);

  useEffect(() => {
    if (!enteredApp || showFtue || isParentMode || standaloneView !== STANDALONE_VIEW.NONE) return;
    if (!showTutorial) return;
    const firstLessonId = lessonOptions[0]?.id;
    if (!firstLessonId || activeLesson?.id !== firstLessonId) return;
    const step = tutorialSteps[tutorialStep];
    if (step && activeModule !== step.module) {
      setActiveModule(step.module);
    }
  }, [
    enteredApp,
    showFtue,
    isParentMode,
    standaloneView,
    showTutorial,
    activeLesson?.id,
    activeModule,
    tutorialStep,
    tutorialSteps,
    lessonOptions,
  ]);

  useEffect(() => {
    if (showFtue) {
      setEnteredApp(false);
    }
  }, [showFtue]);

  const currentProfileKey = activeProfileId || mode;
  const currentStarsMap = starsByProfile[currentProfileKey] || {};

  const currentCard = activeLesson?.cards?.[cardIndex];
  const totalCards = activeLesson?.cards?.length ?? 0;

  const goNext = () => {
    if (!totalCards) return;
    setCardIndex((prev) => (prev + 1) % totalCards);
  };

  const goPrev = () => {
    if (!totalCards) return;
    setCardIndex((prev) => (prev - 1 + totalCards) % totalCards);
  };

  const handleWritingSessionComplete = () => {
    // A track's Écriture done: on to its next step, not home and the next
    // lesson (Anna, 2026-12-13).
    if (trackScope?.kind === 'ecriture' && trackScope.lessonId === activeLessonId) {
      goToStepAfterTrackScope();
      return;
    }
    // The Dictée step done: on to the next step.
    if (trackScope?.kind === 'dictee' && trackScope.lessonId === activeLessonId) {
      goToStepAfterTrackScope();
      return;
    }
    const currentIndex = lessonOptions.findIndex((l) => l.id === activeLessonId);
    const nextLesson = lessonOptions[currentIndex + 1];
    if (nextLesson) {
      setActiveLesson(nextLesson.id);
      setCardIndex(0);
    }
    setStandaloneView(STANDALONE_VIEW.NONE);
    setLessonJourneyQueue([]);
    setLessonJourneyPosition(0);
    setReturnToLessonText(false);
    setLessonTextLessonId('');
    setEnteredApp(false);
    window.history.pushState({}, '', '/');
    currentEntryRef.current = { state: {}, url: '/' };
  };

  const handleWritingSuccess = (mistakes) => {
    if (!activeLesson || !currentCard || !currentProfileKey) return;

    const cardKey = getCardKey(activeLesson.id, currentCard.id);
    const earned = mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;

    setStarsByProfile((prev) => {
      const map = prev[currentProfileKey] || {};
      const current = map[cardKey] ?? 0;
      return {
        ...prev,
        [currentProfileKey]: {
          ...map,
          [cardKey]: Math.max(current, earned),
        },
      };
    });
  };

  const handleHskWritingSuccess = (mistakes) => {
    const hskWord = hskWords[hskWordIndex];
    if (!hskWord || !currentProfileKey) return;

    const cardKey = getCardKey('hsk1-deck', hskWord.id);
    const earned = mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;

    setStarsByProfile((prev) => {
      const map = prev[currentProfileKey] || {};
      const current = map[cardKey] ?? 0;
      return {
        ...prev,
        [currentProfileKey]: {
          ...map,
          [cardKey]: Math.max(current, earned),
        },
      };
    });
  };

  const goToNextHskWord = () => setHskWordIndex((prev) => (prev + 1) % hskWords.length);
  const goToPrevHskWord = () => setHskWordIndex((prev) => (prev - 1 + hskWords.length) % hskWords.length);

  const handleColorsWritingSuccess = (mistakes) => {
    const colorsWord = colorsWords[colorsWordIndex];
    if (!colorsWord || !currentProfileKey) return;

    const cardKey = getCardKey('colors-deck', colorsWord.id);
    const earned = mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;

    setStarsByProfile((prev) => {
      const map = prev[currentProfileKey] || {};
      const current = map[cardKey] ?? 0;
      return {
        ...prev,
        [currentProfileKey]: {
          ...map,
          [cardKey]: Math.max(current, earned),
        },
      };
    });
  };

  const goToNextColorsWord = () => setColorsWordIndex((prev) => (prev + 1) % colorsWords.length);
  const goToPrevColorsWord = () => setColorsWordIndex((prev) => (prev - 1 + colorsWords.length) % colorsWords.length);

  const handleClothingWritingSuccess = (mistakes) => {
    const clothingWord = clothingWords[clothingWordIndex];
    if (!clothingWord || !currentProfileKey) return;

    const cardKey = getCardKey('clothing-deck', clothingWord.id);
    const earned = mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;

    setStarsByProfile((prev) => {
      const map = prev[currentProfileKey] || {};
      const current = map[cardKey] ?? 0;
      return {
        ...prev,
        [currentProfileKey]: {
          ...map,
          [cardKey]: Math.max(current, earned),
        },
      };
    });
  };

  const goToNextClothingWord = () => setClothingWordIndex((prev) => (prev + 1) % clothingWords.length);
  const goToPrevClothingWord = () => setClothingWordIndex((prev) => (prev - 1 + clothingWords.length) % clothingWords.length);

  const handleRadicalWritingSuccess = (mistakes) => {
    const radicalWord = radicalsWords[radicalWordIndex];
    if (!radicalWord || !currentProfileKey) return;

    const cardKey = getCardKey('radical-deck', radicalWord.id);
    const earned = mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;

    setStarsByProfile((prev) => {
      const map = prev[currentProfileKey] || {};
      const current = map[cardKey] ?? 0;
      return {
        ...prev,
        [currentProfileKey]: {
          ...map,
          [cardKey]: Math.max(current, earned),
        },
      };
    });
  };

  const goToNextRadicalWord = () => setRadicalWordIndex((prev) => (prev + 1) % radicalsWords.length);
  const goToPrevRadicalWord = () => setRadicalWordIndex((prev) => (prev - 1 + radicalsWords.length) % radicalsWords.length);

  // The lesson's full learnable set for browse-through flashcards: every
  // new character (characterRefs) plus every multi-char vocabulary word
  // (vocabularyRefs), woven together via buildLessonWordSet - vocabulary is
  // additive, not a subset of characters, so both must be shown.
  const lessonAllWords = activeLesson ? buildLessonWordSet(activeLesson) : [];
  // What the vocab flashcard/writing flow actually browses right now -
  // the subset from tapping a word in the lesson text, or the full lesson
  // set otherwise. vocabWordIndex is always an index into this, never into
  // lessonAllWords directly, once a subset is active.
  const vocabWordsActive = vocabWordSubset || lessonAllWords;
  const currentAllWordsCard = lessonAllWords[vocabWordIndex] || null;
  const currentAllWordsCardKey = currentAllWordsCard && activeLesson
    ? getCardKey(activeLesson.id, currentAllWordsCard.id)
    : '';
  const earnedAllWordsStars = currentAllWordsCardKey ? currentStarsMap[currentAllWordsCardKey] ?? 0 : 0;

  const handleLessonVocabWritingSuccess = (mistakes) => {
    // The character being written (the writing skips the lesson words).
    const vocabWord = vocabWordsActive[writingCharIndex >= 0 ? writingCharIndex : vocabWordIndex];
    if (!vocabWord || !activeLesson || !currentProfileKey) return;

    const cardKey = getCardKey(activeLesson.id, vocabWord.id);
    const earned = mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;

    setStarsByProfile((prev) => {
      const map = prev[currentProfileKey] || {};
      const current = map[cardKey] ?? 0;
      return {
        ...prev,
        [currentProfileKey]: {
          ...map,
          [cardKey]: Math.max(current, earned),
        },
      };
    });
  };

  // Writing (from the fiche, and the dictation) goes through the lesson's
  // characters only, not its words: the indexes of the single characters
  // in the browsed list, and moves between them.
  const writingCharIndexes = vocabWordsActive
    .map((word, index) => (Array.from(word?.hanzi || '').length === 1 ? index : -1))
    .filter((index) => index >= 0);
  const writingCharIndex = writingCharIndexes.find((index) => index >= vocabWordIndex) ?? writingCharIndexes[0] ?? -1;
  const goToWritingChar = (step) => {
    if (!writingCharIndexes.length) return;
    const at = Math.max(0, writingCharIndexes.indexOf(writingCharIndex));
    const next = (at + step + writingCharIndexes.length) % writingCharIndexes.length;
    setVocabWordIndex(writingCharIndexes[next]);
  };

  const goToNextVocabWord = () => {
    const total = vocabWordsActive.length;
    if (!total) return;
    setVocabWordIndex((prev) => (prev + 1) % total);
  };
  const goToPrevVocabWord = () => {
    const total = vocabWordsActive.length;
    if (!total) return;
    setVocabWordIndex((prev) => (prev - 1 + total) % total);
  };

  useEffect(() => {
    try {
      localStorage.setItem(hskProgressStorageKey, JSON.stringify({ wordIndex: hskWordIndex }));
    } catch {
      // no-op
    }
  }, [hskWordIndex]);

  const currentCardKey = currentCard ? getCardKey(activeLesson.id, currentCard.id) : '';
  const earnedStars = currentCard ? currentStarsMap[currentCardKey] ?? 0 : 0;

  const lessonCompletion = activeLesson
    ? activeLesson.cards.filter((card) => (currentStarsMap[getCardKey(activeLesson.id, card.id)] ?? 0) > 0).length
    : 0;

  const lessonComplete = activeLesson ? lessonCompletion === activeLesson.cards.length : false;

  const firstChildProfile = useMemo(
    () => profiles.find((profile) => profile.role === 'child') || null,
    [profiles],
  );

  const childMap =
    (firstChildProfile && starsByProfile[firstChildProfile.id]) ||
    starsByProfile['child-default'] ||
    starsByProfile.child ||
    {};

  const childLessonCompletion = activeLesson
    ? activeLesson.cards.filter((card) => (childMap[getCardKey(activeLesson.id, card.id)] ?? 0) > 0).length
    : 0;

  const resetChildLesson = () => {
    if (!activeLesson || !firstChildProfile) return;
    setStarsByProfile((prev) => {
      const key = firstChildProfile.id;
      const nextChild = { ...(prev[key] || {}) };
      activeLesson.cards.forEach((card) => {
        delete nextChild[getCardKey(activeLesson.id, card.id)];
      });
      return { ...prev, [key]: nextChild };
    });
  };

  const goToLanding = () => {
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.NONE);
    setEnteredApp(false);
    // Without clearing these, STANDALONE_VIEW.NONE + enteredApp=false can
    // still resolve to the lesson text view (its own render guard checks
    // exactly this), not the true landing page - e.g. after opening a
    // lesson's vocabulary/writing/test and tapping the header logo.
    setLessonTextLessonId('');
    setReturnToLessonText(false);
    setLessonJourneyQueue([]);
    setLessonJourneyPosition(0);
    pushScreen(SCREEN.LANDING);
  };

  const startWithProfile = (profileId) => {
    const profile = getProfileById(profileId);
    if (!profile) return;

    setActiveProfileId(profile.id);
    if (profile.role === 'parent') switchToParent();
    else switchToChild();

    setActiveModule(getDefaultModuleByRole(profile.role));
    setShowDailyRituel(false);
    setEnteredApp(true);
  };

  const switchProfile = (profileId) => {
    const profile = getProfileById(profileId);
    if (!profile) return;
    setActiveProfileId(profile.id);
    if (profile.role === 'parent') switchToParent();
    else switchToChild();
    setShowDailyRituel(false);
    setActiveModule(getDefaultModuleByRole(profile.role));
    setShowProfilePicker(false);
  };

  const closeParentGate = () => {
    setShowParentGate(false);
    setParentGateInput('');
    setParentGateError(false);
    setParentGateAction(null);
  };

  // Default (no action given) opens Espace parent, same as before - callers
  // that need the code to unlock something else (e.g. jumping straight into
  // the lesson editor for one lesson) pass their own onSuccess.
  const openParentGate = (onSuccess) => {
    setParentGateAction(() => onSuccess || null);
    setShowParentGate(true);
  };

  const submitParentGate = () => {
    if (parentGateInput === PARENT_GATE_CODE) {
      const action = parentGateAction;
      closeParentGate();
      if (action) action();
      else setShowParentSpace(true);
    } else {
      setParentGateError(true);
    }
  };

  const openDailyRituelFromLanding = () => {
    const childProfile = profiles.find((profile) => profile.role === 'child') || profiles[0];
    if (!childProfile) return;
    setActiveProfileId(childProfile.id);
    switchToChild();
    setStandaloneView(STANDALONE_VIEW.NONE);
    setShowDailyRituel(true);
    setEnteredApp(true);
  };

  const openStandaloneModule = (viewId, moduleId) => {
    setStandaloneView(viewId);
    setShowDailyRituel(false);
    setEnteredApp(false);
    setReturnToLessonText(false);
    setLessonJourneyQueue([]);
    setLessonJourneyPosition(0);
    setActiveModule(moduleId);
  };

  // The history entry on screen now, to put it back when the browser's Back
  // is refused (« Quitter l'exercice ? », exitGuard.js).
  const currentEntryRef = useRef({ state: window.history.state, url: window.location.pathname });
  const allowNextPopRef = useRef(false);

  // Pushes a history entry carrying a `screen` discriminator in
  // history.state while reusing one of only two URL shapes ("/" for
  // landing/hubs, "/lesson/:id/text" for a lesson and everything reached
  // from it) - the address bar never grows new paths, but back/forward
  // still gets a real per-screen stack via state.screen instead of guessing
  // from the URL (which can't tell a hub apart from landing, or a lesson's
  // quiz apart from its writing setup - they all share one of the two URLs).
  const pushScreen = (screen, lessonId = '') => {
    const url = lessonId ? `/lesson/${encodeURIComponent(lessonId)}/text` : '/';
    window.history.pushState({ screen, lessonId }, '', url);
    currentEntryRef.current = { state: { screen, lessonId }, url };
  };

  // Mirrors what each navigation action already sets, so popstate (browser
  // back/forward) can restore the same screen without re-deriving it from
  // the URL alone. Deliberately separate from the action handlers below
  // (openLessonsHubFromLanding, openVocabPracticeFromLessonText, etc.) rather than
  // sharing one implementation - those also handle things restoration
  // shouldn't redo (setLastActivity, etc.), and keeping them independent
  // means a browser back press can never accidentally push a new history
  // entry of its own.
  const applyScreenState = (screen, lessonId = '') => {
    switch (screen) {
      case SCREEN.HUB_LESSONS:
        setLessonPickerIntent('text');
        setLessonPickerReturnTo(STANDALONE_VIEW.NONE);
        setShowDailyRituel(false);
        setStandaloneView(STANDALONE_VIEW.LESSON_PICKER);
        setEnteredApp(false);
        break;
      case SCREEN.HUB_VOCAB:
        setShowDailyRituel(false);
        setStandaloneView(STANDALONE_VIEW.VOCAB_HUB);
        setEnteredApp(false);
        break;
      case SCREEN.HUB_WRITING:
        setShowDailyRituel(false);
        setStandaloneView(STANDALONE_VIEW.WRITING_HUB);
        setEnteredApp(false);
        break;
      case SCREEN.HUB_TEST:
        setShowDailyRituel(false);
        setStandaloneView(STANDALONE_VIEW.TEST_HUB);
        setEnteredApp(false);
        break;
      case SCREEN.LESSON_TEXT:
        if (lessonId) {
          setActiveLesson(lessonId);
          setLessonTextLessonId(lessonId);
        }
        setReturnToLessonText(false);
        setLessonJourneyQueue([]);
        setLessonJourneyPosition(0);
        setStandaloneView(STANDALONE_VIEW.NONE);
        setShowDailyRituel(false);
        setEnteredApp(false);
        break;
      case SCREEN.LESSON_VOCAB:
        if (lessonId) {
          setActiveLesson(lessonId);
          setLessonTextLessonId(lessonId);
        }
        setVocabWordSubset(null);
        setVocabWordIndex(0);
        setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WORDS);
        setShowDailyRituel(false);
        setEnteredApp(false);
        break;
      case SCREEN.LESSON_WRITING_SETUP:
        if (lessonId) {
          setActiveLesson(lessonId);
          setLessonTextLessonId(lessonId);
        }
        setStandaloneView(STANDALONE_VIEW.LESSON_WRITING_SETUP);
        setShowDailyRituel(false);
        setEnteredApp(false);
        break;
      case SCREEN.LESSON_WRITING_PRACTICE: {
        const targetLesson = lessonOptions.find((lesson) => lesson.id === lessonId);
        if (targetLesson) {
          const queue = targetLesson.cards.map((_, index) => index);
          setActiveLesson(targetLesson.id);
          setLessonTextLessonId(targetLesson.id);
          setLessonJourneyQueue(queue);
          setLessonJourneyPosition(0);
          setCardIndex(queue[0] ?? 0);
          setReturnToLessonText(true);
          setActiveModule(MODULES.WRITING);
        }
        setStandaloneView(STANDALONE_VIEW.WRITING);
        setShowDailyRituel(false);
        setEnteredApp(false);
        break;
      }
      case SCREEN.LESSON_QUIZ:
        if (lessonId) {
          setActiveLesson(lessonId);
          setLessonTextLessonId(lessonId);
        }
        setQuizAllowedTypes(null);
        setStandaloneView(STANDALONE_VIEW.LESSON_QUIZ);
        setShowDailyRituel(false);
        setEnteredApp(false);
        break;
      case SCREEN.LANDING:
      default:
        setShowDailyRituel(false);
        setStandaloneView(STANDALONE_VIEW.NONE);
        setEnteredApp(false);
        setLessonTextLessonId('');
        setReturnToLessonText(false);
        setLessonJourneyQueue([]);
        setLessonJourneyPosition(0);
        break;
    }
  };

  const applyScreenStateRef = useRef(null);
  applyScreenStateRef.current = applyScreenState;

  useEffect(() => {
    // Tag the very first history entry so a direct load (fresh "/" or a
    // shared "/lesson/:id/text" link) has a well-defined base for the stack
    // - without this, history.state is null until the first navigation.
    if (!window.history.state) {
      const initialLessonId = getLessonTextRouteId(window.location.pathname);
      window.history.replaceState(
        { screen: initialLessonId ? SCREEN.LESSON_TEXT : SCREEN.LANDING, lessonId: initialLessonId },
        '',
        window.location.pathname,
      );
    }
    currentEntryRef.current = { state: window.history.state, url: window.location.pathname };

    const onPopState = (event) => {
      // An exercise in progress: Back cannot be cancelled, so the screen
      // left is put back at once and the child is asked; « Quitter » then
      // goes back for real (Anna's test with Eli, 2026-12-09).
      if (isExerciseInProgress() && !allowNextPopRef.current) {
        const { state: kept, url } = currentEntryRef.current;
        window.history.pushState(kept, '', url);
        askToLeave(() => {
          allowNextPopRef.current = true;
          window.history.back();
        });
        return;
      }
      allowNextPopRef.current = false;
      currentEntryRef.current = { state: event.state, url: window.location.pathname };
      const state = event.state;
      if (state?.screen) {
        applyScreenStateRef.current(state.screen, state.lessonId || '');
        return;
      }
      // No state (history predating this tagging scheme) - fall back to
      // the URL, the only signal available.
      const routeLessonId = getLessonTextRouteId(window.location.pathname);
      applyScreenStateRef.current(routeLessonId ? SCREEN.LESSON_TEXT : SCREEN.LANDING, routeLessonId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Every screen change should open at the top, not wherever the previous
  // screen had been scrolled to - this app is a single window-scrolling
  // document (no inner scroll container per screen), so a plain
  // window.scrollTo covers every page the if-chain below can render.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [standaloneView, lessonTextLessonId, showParentSpace, showFtue, enteredApp, showDailyRituel, isParentMode, activeLessonId]);

  const navigateTo = (screen, lessonId = '') => {
    setLessonEvalFrom('');
    pushScreen(screen, lessonId);
    applyScreenState(screen, lessonId);
  };

  const shellProfile = profiles.find((profile) => profile.role === 'child') || profiles[0] || null;

  // Shared so it can render as a sibling from any entry point that needs the
  // parent code (the landing page's own, and withShell below for an "edit"
  // button reached from a lesson-scoped screen) - it used to live only
  // inside the landing page's own return branch, so opening it from
  // anywhere else silently did nothing (showParentGate flipped true, but
  // that branch of the render tree was never the one on screen).
  const parentGateModal = showParentGate ? (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Code parent" onClick={closeParentGate}>
      <div className="modal-card parent-gate-card" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <strong>Espace parent</strong>
          <button type="button" className="button secondary button-sm" onClick={closeParentGate}>
            Fermer
          </button>
        </div>
        <p className="parent-gate-copy">Entre le code parent pour continuer.</p>
        <input
          type="password"
          inputMode="numeric"
          className="ftue-input"
          value={parentGateInput}
          onChange={(event) => {
            setParentGateInput(event.target.value.slice(0, 8));
            setParentGateError(false);
          }}
          placeholder="Code"
          autoFocus
          onKeyDown={(event) => {
            if (event.key === 'Enter') submitParentGate();
          }}
        />
        {parentGateError ? <p className="parent-gate-error">Code incorrect.</p> : null}
        <button type="button" className="wm-btn wm-btn-primary" onClick={submitParentGate}>
          Valider
        </button>
      </div>
    </div>
  ) : null;

  // « ▶ Parcours » in the header: the lesson shown (or the active one), when
  // its pack has a track, from every screen but the track page itself.
  // Inside a track lesson the footer is the track (shellTrackBar): no button.
  const shellTrackAction = (shell) => {
    if (shell?.onTrackPage || shell?.scope?.type === 'lesson') return null;
    const lesson = lessonOptions.find((entry) => entry.id === activeLesson?.id);
    if (!lesson || !isTrackPack(getPacks().find((pack) => pack.id === lesson.packId))) return null;
    return { label: `Parcours de ${lesson.title || 'la leçon'}`, onClick: () => openLessonFromPack(lesson.id) };
  };

  // The footer of a track lesson (TrackBar): its steps, the cursor on the
  // one on screen (else the one to do), « 🗂️ Leçons » to its pack's page.
  const shellTrackBar = (shell) => {
    if (shell?.onTrackPage || shell?.scope?.type !== 'lesson') return null;
    const lesson = lessonOptions.find((entry) => entry.id === shell.scope.lessonId);
    const context = trackContextFor(lesson);
    if (!context) return null;
    const { texts, next } = context.progress;
    const cursor = trackCursor?.lessonId === lesson.id ? trackCursor : next || { level: texts[0]?.level, step: texts[0]?.steps[0] };
    return {
      texts,
      cursor,
      onOpen: (level, step) => goToTrackStep(lesson.id, level, step),
      onLeave: () => openLessonTextView(lesson.id),
    };
  };

  // A lesson of a pack with a track (isTrackPack): its track, progress and
  // a way to open any of its steps; null for the other lessons. Used by the
  // pack's page, the « ▶ Parcours » button and the footer's TrackBar.
  const trackContextFor = (lessonForText) => {
    if (!lessonForText) return null;
    const packForText = getPacks().find((pack) => pack.id === lessonForText.packId);
    if (!isTrackPack(packForText)) return null;
    const trackOpts = trackOptions(lessonForText, packForText);
    const profileId = activeProfile?.id;
    const track = lessonTrack(lessonForText, trackOpts);
    const seriesRecords = getSeriesRecords(profileId, lessonForText.id);
    const progress = trackProgress(track, {
      events: getDeckEvents(profileId, lessonForText.id),
      seriesRecords,
      visits: getTrackVisits(profileId, lessonForText.id),
    });
    // options.hanzi: these fiches instead of the step's, then back to
    // options.returnTo (Relire's « À revoir », Anna 2026-12-13).
    const openStep = (level, step, options = {}) => {
      const text = progress.texts.find((entry) => entry.level === level);
      if (!text) return;
      setActiveLesson(lessonForText.id);
      setLessonTextLessonId(lessonForText.id);
      setTrackCursor({ lessonId: lessonForText.id, level, step });
      const scope = stepScope(track, level, lastFlashcardMarks(getProfileEvents(profileId)));
      if (step === 'lire' || step === 'relire') {
        if (step !== 'relire') recordTrackVisit(profileId, lessonForText.id, level, step);
        // Relire: the text read again without the pinyin.
        setStandaloneView(STANDALONE_VIEW.NONE);
        setEnteredApp(false);
        setTrackText({ level, step, vocabulary: false, pinyinMode: step === 'relire' ? 'none' : text.pinyinMode });
        return;
      }
      if (step === 'fiches' || step === 'reconnaitre') {
        // After a failed Évaluation: the fiches of what it missed, then
        // back to the Évaluation (Anna, 2026-12-13).
        const chosen = step === 'fiches' && options.hanzi?.length ? options.hanzi : null;
        const afterFailure = !chosen && step === 'fiches' && text.review.length > 0;
        const hanzi = chosen || (afterFailure ? text.review : scope.fiches);
        setTrackScope({ lessonId: lessonForText.id, level, kind: step, hanzi, afterFailure, returnTo: chosen ? options.returnTo : undefined });
        const fresh = new Set(hanzi);
        const own = buildLessonWordSet(lessonForText).filter((word) => fresh.has(word.hanzi));
        // A missed review item of an earlier lesson: that lesson's card.
        const ownHanzi = new Set(own.map((word) => word.hanzi));
        const others = hanzi.filter((item) => !ownHanzi.has(item)).map((item) => {
          for (const other of lessonOptions) {
            if (other.id === lessonForText.id) continue;
            const word = buildLessonWordSet(other).find((entry) => entry.hanzi === item);
            if (word) return word;
          }
          return null;
        }).filter(Boolean);
        const subset = [...own, ...others];
        setVocabWordSubset(subset.length ? subset : null);
        setVocabWordIndex(0);
        setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WORDS);
        setEnteredApp(false);
        return;
      }
      // « 🎧 Dictée » (Anna, 2026-12-14: a step of its own): the text's
      // characters « à écrire », written from their sound, shuffled.
      if (step === 'dictee') {
        // What is not dictated right yet first; all of it once it all is.
        const all = charsOf(text.toWrite || []);
        const dictatedRight = new Set(getProfileEvents(profileId).filter((event) => event?.correct && event.questionType === 'writing-dictee').map((event) => event.hanzi));
        const pending = all.filter((char) => !dictatedRight.has(char));
        const chars = new Set(pending.length ? pending : all);
        const ids = (lessonForText.cards || []).filter((card) => card && chars.has(card.hanzi)).map((card) => card.id);
        if (!ids.length) return;
        setTrackScope({ lessonId: lessonForText.id, level, kind: 'dictee', hanzi: [...chars] });
        startJourneyFromLessonText([...ids].sort(() => Math.random() - 0.5), 'dictee', lessonForText.id);
        return;
      }
      if (step === 'ecriture') {
        setTrackScope({ lessonId: lessonForText.id, level, kind: 'ecriture', hanzi: scope.ecriture });
        setStandaloneView(STANDALONE_VIEW.LESSON_WRITING_SETUP);
        setEnteredApp(false);
        return;
      }
      // As many Évaluations as it takes: each asks first what is not covered yet.
      // A text with fewer than 5 items: topped up with the earlier lessons'
      // (the previous one first, shuffled within each lesson).
      const shuffle = (list) => [...list].sort(() => Math.random() - 0.5);
      const earlier = earlierLessonItems(lessonForText, lessonOptions);
      const lessonIds = [...new Set(earlier.map((item) => item.lessonId))];
      const review = lessonIds.flatMap((id) => shuffle(earlier.filter((item) => item.lessonId === id).map((item) => item.hanzi)));
      const hanzi = nextEvaluationItems(text, seriesRecords, SERIES_LENGTH, shuffle, review);
      // « À reconnaître » (👁️): asked on meaning only.
      const recognize = new Set([
        ...track.flatMap((entry) => Object.keys(entry.levels).filter((key) => entry.levels[key] === 'reconnaitre')),
        ...earlier.filter((item) => item.level === 'reconnaitre').map((item) => item.hanzi),
      ]);
      // The text's words validated so far, for its counter (Anna, 2026-12-14).
      const coverage = { covered: evaluationCovered(text, seriesRecords), total: text?.evaluation || [] };
      setTrackScope({ lessonId: lessonForText.id, level, kind: 'evaluation', hanzi, coverage, review: earlier.filter((item) => hanzi.includes(item.hanzi)), meaningOnly: hanzi.filter((item) => recognize.has(item)) });
      setLessonEvalFrom('');
      setQuizAllowedTypes(null);
      setLessonQuizResetKey((prev) => prev + 1);
      setStandaloneView(STANDALONE_VIEW.LESSON_QUIZ);
      setEnteredApp(false);
    };
    return { track, progress, openStep, profileId, seriesRecords };
  };

  // Each new item of the track with its status (acquis, à revoir, nouveau).
  const trackStatusesFor = (lessonForText, context) => {
    const idToHanzi = Object.fromEntries((lessonForText.cards || []).map((card) => [card.id, card.hanzi]));
    const proofs = proofsFromEvents(getProfileEvents(context.profileId), {
      idToHanzi,
      evaluationSessionIds: context.seriesRecords.map((record) => record.sessionId),
    });
    const statuses = {};
    context.track.forEach((text) => {
      [...text.newCharacters, ...text.newWords].forEach((hanzi) => { statuses[hanzi] = entryStatus(proofs, hanzi, { level: text.levels[hanzi] }).status; });
    });
    return statuses;
  };

  // Opens a step of a track lesson from anywhere (pack page, TrackBar).
  const goToTrackStep = (lessonId, level, step, options) => {
    const lesson = lessonOptions.find((entry) => entry.id === lessonId);
    const context = trackContextFor(lesson);
    if (!context) return;
    openLessonTextView(lessonId);
    context.openStep(level, step, options);
  };

  // The step after the one on screen (trackScope), e.g. Écriture after
  // Reconnaître; at the end of the track, the lesson's step in progress.
  const goToStepAfter = (lessonId, level, step) => {
    const lesson = lessonOptions.find((entry) => entry.id === lessonId);
    const context = trackContextFor(lesson);
    const next = context && neighbourStep(context.progress.texts, { level, step }, 1);
    if (next) goToTrackStep(lesson.id, next.level, next.step);
    else if (context && !context.progress.next) {
      // Every step done: the lesson's recap, over its page.
      openLessonTextView(lessonId);
      setRecapLessonId(lessonId);
    } else openLessonFromPack(lessonId);
  };
  const goToStepAfterTrackScope = () => {
    // The fiches of a failed Évaluation: straight back to the Évaluation.
    if (trackScope?.afterFailure) goToTrackStep(trackScope.lessonId, trackScope.level, 'evaluation');
    // Relire's « À revoir »: back to Relire.
    else if (trackScope?.returnTo) goToTrackStep(trackScope.lessonId, trackScope.level, trackScope.returnTo);
    else goToStepAfter(trackScope?.lessonId, trackScope?.level, trackScope?.kind);
  };

  // A lesson tapped: a track lesson opens its step in progress (Anna,
  // 2026-12-12); finished, or another pack's lesson, its text.
  const openLessonFromPack = (lessonId) => {
    const lesson = lessonOptions.find((entry) => entry.id === lessonId);
    const next = trackContextFor(lesson)?.progress.next;
    if (next) {
      goToTrackStep(lessonId, next.level, next.step);
      return;
    }
    openLessonTextView(lessonId);
  };

  // A pack's lessons (PackLessonsPage): from Leçon once a pack is chosen,
  // and as the menu of a track lesson (its track unfolded).
  const renderPackLessons = (packId, { expandedLessonId = '' } = {}) => {
    const packs = getPacks();
    const pack = packId === '__unpacked'
      ? { id: '__unpacked', name: 'Mes leçons' }
      : packs.find((entry) => entry.id === packId) || { id: packId, name: 'Leçons' };
    const packLessons = getLessonsByOrder(lessonOptions.filter((lesson) => (packId === '__unpacked' ? !lesson.packId : lesson.packId === packId)));
    const current = expandedLessonId || currentLessonOf(packLessons, activeLessonId || '');
    const contexts = new Map(packLessons.map((lesson) => [lesson.id, trackContextFor(lesson)]));
    return withShell(
      <PackLessonsPage
        key={`${packId}:${expandedLessonId}`}
        pack={pack}
        allPacks={packs}
        lessons={packLessons}
        currentLessonId={current}
        expandedLessonId={expandedLessonId}
        summaryOf={(lesson) => (contexts.get(lesson.id) ? lessonSummary(contexts.get(lesson.id).progress) : null)}
        renderTrack={(lesson) => {
          const context = contexts.get(lesson.id);
          if (!context) return null;
          return (
            <LessonTrackPage
              embedded
              lesson={lesson}
              progress={context.progress}
              statuses={trackStatusesFor(lesson, context)}
              onOpenStep={(level, step) => goToTrackStep(lesson.id, level, step)}
            />
          );
        }}
        onOpenLesson={openLessonFromPack}
        onChangePack={() => {
          setLessonPackId('');
          navigateTo(SCREEN.HUB_LESSONS);
        }}
      />,
      {
        crumbs: [
          { label: 'Leçons', onClick: () => { setLessonPackId(''); navigateTo(SCREEN.HUB_LESSONS); } },
          { label: pack.name || 'Pack' },
        ],
        scope: { type: 'global' },
        activeHub: 'lessons',
        onTrackPage: true,
      },
    );
  };

  const withShell = (children, shell) => (
    <>
      <AppShell
        {...shell}
        trackAction={shellTrackAction(shell)}
        trackBar={shellTrackBar(shell)}
        onNavigate={navigateTo}
        onGoHome={goToLanding}
        profile={shellProfile}
        onOpenAvatarEditor={openAvatarEditorForChildFromLanding}
        avatarOpen={showAvatarEditorModal}
        onCloseAvatarEditor={() => setShowAvatarEditorModal(false)}
      >
        {children}
      </AppShell>
      {parentGateModal}
      {recapOverlay()}
    </>
  );

  function recapOverlay() {
    if (!recapLessonId) return null;
    const lesson = lessonOptions.find((entry) => entry.id === recapLessonId);
    const context = trackContextFor(lesson);
    if (!context) return null;
    const recap = lessonRecap({
      statuses: trackStatusesFor(lesson, context),
      chars: charsOf(context.track.flatMap((text) => text.toWrite || [])),
      events: getProfileEvents(context.profileId),
      seriesRecords: context.seriesRecords,
    });
    const packLessons = lessonOptions.filter((entry) => entry.packId === lesson.packId);
    const nextLesson = packLessons[packLessons.findIndex((entry) => entry.id === lesson.id) + 1];
    return (
      <LessonRecap
        title={lesson.title}
        recap={recap}
        nextLessonTitle={nextLesson?.title}
        onNextLesson={nextLesson ? () => { setRecapLessonId(''); openLessonFromPack(nextLesson.id); } : null}
        onLessons={() => { setRecapLessonId(''); openLessonTextView(lesson.id); }}
      />
    );
  }

  const openLessonTextView = (targetLessonId) => {
    if (!targetLessonId) return;
    setShowDailyRituel(false);
    setReturnToLessonText(false);
    setLessonJourneyQueue([]);
    setLessonJourneyPosition(0);
    setStandaloneView(STANDALONE_VIEW.NONE);
    setEnteredApp(false);
    setActiveLesson(targetLessonId);
    setLessonTextLessonId(targetLessonId);
    setTrackText(null);
    setTrackScope(null);
    pushScreen(SCREEN.LESSON_TEXT, targetLessonId);
    const targetLesson = lessonOptions.find((lesson) => lesson.id === targetLessonId);
    setLessonPackId(targetLesson?.packId || '__unpacked');
    setLastActivity({
      contentLabel: targetLesson?.title || 'Leçon',
      modeLabel: 'Leçon',
      resume: () => openLessonTextView(targetLessonId),
      replay: { kind: 'lesson-text', lessonId: targetLessonId },
    });
  };

  const closeLessonTextView = () => {
    setLessonTextLessonId('');
    setReturnToLessonText(false);
    setLessonJourneyQueue([]);
    setLessonJourneyPosition(0);
    if (getLessonTextRouteId(window.location.pathname)) {
      window.history.pushState({}, '', '/');
      currentEntryRef.current = { state: {}, url: '/' };
    }
  };

  const openLessonTextFromLanding = () => {
    const childProfile = profiles.find((profile) => profile.role === 'child') || profiles[0];
    if (!childProfile) return;
    setActiveProfileId(childProfile.id);
    switchToChild();
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.NONE);
    setEnteredApp(false);
    const targetLessonId = activeLessonId || ensureActiveLesson() || '';
    if (targetLessonId) {
      openLessonTextView(targetLessonId);
    }
  };

  const startJourneyFromLessonText = (selection = [], mode = 'facile', lessonId = lessonTextLessonId) => {
    const targetLesson = lessonOptions.find((lesson) => lesson.id === lessonId);
    if (!targetLesson) return;
    const selectedIds = Array.isArray(selection) ? selection.filter(Boolean) : [];
    // Walk `selectedIds` in the order it was given (not targetLesson.cards'
    // own order) so a shuffled selection - dictée's "random" mode - actually
    // plays back shuffled, instead of silently snapping back to card order.
    const queue = selectedIds.length
      ? selectedIds
          .map((id) => targetLesson.cards.findIndex((card) => card?.id === id))
          .filter((index) => index !== -1)
      : targetLesson.cards.map((_, index) => index);
    const startIndex = queue[0] ?? 0;
    if (mode === 'auto') {
      const events = getProfileEvents(activeProfile?.id);
      const modes = queue.map((index) => writingModeFor(targetLesson.cards[index]?.hanzi, events));
      setJourneyModes(modes);
      setLessonWritingMode(modes[0] || 'facile');
      setWritingDifficulty(WRITING_MODE_DIFFICULTY[modes[0]] || 1);
    } else {
      setJourneyModes(null);
      setLessonWritingMode(mode);
      setWritingDifficulty(WRITING_MODE_DIFFICULTY[mode] || 1);
    }
    pushScreen(SCREEN.LESSON_WRITING_PRACTICE, targetLesson.id);
    setActiveLesson(targetLesson.id);
    setLessonJourneyQueue(queue);
    setLessonJourneyPosition(0);
    setCardIndex(startIndex);
    setReturnToLessonText(true);
    setStandaloneView(STANDALONE_VIEW.WRITING);
    setShowDailyRituel(false);
    setEnteredApp(false);
    setActiveModule(MODULES.WRITING);
  };

  // Switches mode in place - same character/position, just a different
  // difficulty - unlike startJourneyFromLessonText above, which also resets
  // the queue/position for a fresh run from the setup screen.
  // Each card of a track's Écriture in its own mode.
  useEffect(() => {
    const mode = journeyModes?.[lessonJourneyPosition];
    if (!mode) return;
    setLessonWritingMode(mode);
    setWritingDifficulty(WRITING_MODE_DIFFICULTY[mode] || 1);
  }, [journeyModes, lessonJourneyPosition]);

  const switchLessonWritingMode = (mode) => {
    // A track's Écriture: only this character changes level (its stars).
    if (journeyModes) {
      setJourneyModes((prev) => prev.map((entry, index) => (index === lessonJourneyPosition ? mode : entry)));
      setShowWritingModeSwitcher(false);
      return;
    }
    setJourneyModes(null);
    setLessonWritingMode(mode);
    setWritingDifficulty(WRITING_MODE_DIFFICULTY[mode] || 1);
    setShowWritingModeSwitcher(false);
  };

  // Tapping a vocab word in the lesson text opens a narrow sub-selection -
  // just that word plus the individual characters it's made of - rather
  // than dropping into the full lesson's combined browse-through deck.
  const openVocabPracticeFromLessonText = (wordId) => {
    const targetLesson = lessonOptions.find((lesson) => lesson.id === lessonTextLessonId);
    if (!targetLesson || !wordId) return;
    const combined = buildLessonWordSet(targetLesson);
    const word = combined.find((item) => item.id === wordId);
    if (!word) return;

    const cardByHanzi = new Map();
    (targetLesson.cards || []).forEach((card) => {
      if (!card?.hanzi) return;
      if (!cardByHanzi.has(card.hanzi)) cardByHanzi.set(card.hanzi, card);
      Array.from(card.hanzi).forEach((char) => {
        if (!cardByHanzi.has(char)) cardByHanzi.set(char, card);
      });
    });

    const characters = Array.from(word.hanzi || '');
    const isCompound = characters.length > 1;
    const seenHanzi = new Set([word.hanzi]);
    const componentCards = isCompound
      ? characters
          .map((char) => cardByHanzi.get(char))
          .filter((card) => {
            if (!card || seenHanzi.has(card.hanzi)) return false;
            seenHanzi.add(card.hanzi);
            return true;
          })
      : [];

    setTrackScope(null);
    setActiveLesson(targetLesson.id);
    setVocabWordSubset([word, ...componentCards]);
    setVocabWordIndex(0);
    setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WORDS);
    setShowDailyRituel(false);
    setEnteredApp(false);
  };

  const openAllFlashcardsFromLessonText = () => {
    const targetLesson = lessonOptions.find((lesson) => lesson.id === lessonTextLessonId);
    if (!targetLesson) return;
    const combined = buildLessonWordSet(targetLesson);
    if (!combined.length) return;
    setTrackScope(null);
    setActiveLesson(targetLesson.id);
    setVocabWordSubset(null);
    setVocabWordIndex(0);
    setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WORDS);
    setShowDailyRituel(false);
    setEnteredApp(false);
  };

  const goNextInLessonJourney = () => {
    if (!lessonJourneyQueue.length) {
      goNext();
      return;
    }
    const nextPos = lessonJourneyPosition + 1;
    if (nextPos >= lessonJourneyQueue.length) {
      setStandaloneView(STANDALONE_VIEW.NONE);
      setReturnToLessonText(false);
      return;
    }
    const nextCardIndex = lessonJourneyQueue[nextPos];
    setLessonJourneyPosition(nextPos);
    setCardIndex(nextCardIndex);
  };

  const goPrevInLessonJourney = () => {
    if (!lessonJourneyQueue.length) {
      goPrev();
      return;
    }
    const prevPos = lessonJourneyPosition - 1;
    if (prevPos < 0) return;
    const prevCardIndex = lessonJourneyQueue[prevPos];
    setLessonJourneyPosition(prevPos);
    setCardIndex(prevCardIndex);
  };

  const openLessonSelectionFromLanding = () => {
    setStandaloneView(STANDALONE_VIEW.LESSON_SELECT);
    setShowDailyRituel(false);
    setEnteredApp(false);
  };

  const openLessonEditorFromLanding = () => {
    setShowDailyRituel(false);
    openParentGate(() => {
      setLessonEditorReturnTo('landing');
      setLessonEditorInitialId('');
      setStandaloneView(STANDALONE_VIEW.LESSON_EDITOR);
      setEnteredApp(false);
    });
  };

  // Edit button on the lesson text page: gated behind the parent code,
  // opens the full editor preselected on the exact lesson being read, and
  // Retour comes straight back to that same lesson instead of Espace
  // parent or the landing page.
  const openLessonEditorForCurrentLesson = () => {
    const targetLessonId = lessonTextLessonId;
    if (!targetLessonId) return;
    openParentGate(() => {
      setLessonEditorInitialId(targetLessonId);
      setLessonEditorReturnTo('lessonText');
      setStandaloneView(STANDALONE_VIEW.LESSON_EDITOR);
      setEnteredApp(false);
    });
  };

  const openHskDeckFromLanding = () => {
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.HSK_WORDS);
    setEnteredApp(false);
    setLastActivity({ contentLabel: 'HSK1', modeLabel: 'Fiche', resume: openHskDeckFromLanding, replay: { kind: 'fn', name: 'openHskDeckFromLanding' } });
  };

  const openHskWordSelectFromLanding = () => {
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.HSK_SELECT);
    setEnteredApp(false);
  };

  const openColorsDeckFromLanding = () => {
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.COLORS_WORDS);
    setEnteredApp(false);
    setLastActivity({ contentLabel: 'Couleurs', modeLabel: 'Fiche', resume: openColorsDeckFromLanding, replay: { kind: 'fn', name: 'openColorsDeckFromLanding' } });
  };

  const openClothingDeckFromLanding = () => {
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.CLOTHING_WORDS);
    setEnteredApp(false);
    setLastActivity({ contentLabel: 'Vêtements', modeLabel: 'Fiche', resume: openClothingDeckFromLanding, replay: { kind: 'fn', name: 'openClothingDeckFromLanding' } });
  };

  const openRadicalDeckFromLanding = () => {
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.RADICAL_WORDS);
    setEnteredApp(false);
    setLastActivity({ contentLabel: 'Radicaux', modeLabel: 'Fiche', resume: openRadicalDeckFromLanding, replay: { kind: 'fn', name: 'openRadicalDeckFromLanding' } });
  };

  // Shared lesson picker used by the Lecons/Ecriture, Vocabulaire ("Par
  // lecon") and Test ("Comprehension"/"Ecouter") hub buttons - `intent`
  // decides what happens once a lesson is picked, `returnTo` decides what
  // "Retour" on the picker itself goes back to.
  const openLessonPicker = (intent, returnTo = STANDALONE_VIEW.NONE) => {
    setTrackScope(null);
    setLessonEvalFrom('');
    setLessonPickerIntent(intent);
    setLessonPickerReturnTo(returnTo);
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.LESSON_PICKER);
    setEnteredApp(false);
  };

  // What happens once a lesson is picked in the shared lesson picker, for
  // each intent. Lives at component level (not inside the picker branch)
  // so "Reprendre" can replay a pick after a reload (lib/lastActivity.js).
  const pickLessonFor = (intent, id) => {
    // Every activity recorded below can be replayed by picking again.
    const setLastActivity = (activity) => rememberActivity({ ...activity, replay: { kind: 'pick', intent, lessonId: id } });
    if (!id) return;
    setTrackScope(null);
    const pickedTitle = lessonOptions.find((lesson) => lesson.id === id)?.title || 'Leçon';
    if (intent === 'vocab') {
      setActiveLesson(id);
      setVocabWordSubset(null);
      setVocabWordIndex(0);
      setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WORDS);
      setLastActivity({
        contentLabel: pickedTitle,
        modeLabel: 'Fiche',
        resume: () => {
          setActiveLesson(id);
          setVocabWordSubset(null);
          setVocabWordIndex(0);
          setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WORDS);
          setEnteredApp(false);
        },
      });
      return;
    }
    if (intent === 'quiz-comprehension') {
      setActiveLesson(id);
      setQuizAllowedTypes(['char-to-translation', 'translation-to-char']);
      setStandaloneView(STANDALONE_VIEW.LESSON_QUIZ);
      setLastActivity({
        contentLabel: pickedTitle,
        modeLabel: 'Évaluation · Compréhension',
        resume: () => {
          setActiveLesson(id);
          setQuizAllowedTypes(['char-to-translation', 'translation-to-char']);
          setStandaloneView(STANDALONE_VIEW.LESSON_QUIZ);
          setEnteredApp(false);
        },
      });
      return;
    }
    if (intent === 'quiz-listening') {
      setActiveLesson(id);
      setQuizAllowedTypes(['sound-to-char', 'sound-to-translation']);
      setStandaloneView(STANDALONE_VIEW.LESSON_QUIZ);
      setLastActivity({
        contentLabel: pickedTitle,
        modeLabel: 'Évaluation · Écouter',
        resume: () => {
          setActiveLesson(id);
          setQuizAllowedTypes(['sound-to-char', 'sound-to-translation']);
          setStandaloneView(STANDALONE_VIEW.LESSON_QUIZ);
          setEnteredApp(false);
        },
      });
      return;
    }
    if (intent === 'stroke-order') {
      const openLessonStrokeOrder = () => {
        setActiveLesson(id);
        setStandaloneView(STANDALONE_VIEW.STROKE_ORDER);
        setEnteredApp(false);
      };
      openLessonStrokeOrder();
      setLastActivity({ contentLabel: pickedTitle, modeLabel: 'Écriture · Ordre des traits', resume: openLessonStrokeOrder });
      return;
    }
    if (intent === 'stroke-radical') {
      const openLessonStrokeRadical = () => {
        setActiveLesson(id);
        setStandaloneView(STANDALONE_VIEW.STROKE_RADICAL);
        setEnteredApp(false);
      };
      openLessonStrokeRadical();
      setLastActivity({ contentLabel: pickedTitle, modeLabel: 'Évaluation · Traits et radical', resume: openLessonStrokeRadical });
      return;
    }
    if (intent === 'dictionary') {
      const openLessonDictionary = () => {
        setActiveLesson(id);
        setDictionaryMode('lesson');
        setStandaloneView(STANDALONE_VIEW.DICTIONARY);
        setEnteredApp(false);
      };
      openLessonDictionary();
      setLastActivity({ contentLabel: pickedTitle, modeLabel: 'Fiche · Dictionnaire', resume: openLessonDictionary });
      return;
    }
    if (intent === 'question-answer') {
      const openLessonQuestions = () => {
        setActiveLesson(id);
        setStandaloneView(STANDALONE_VIEW.QUESTION_ANSWER);
        setEnteredApp(false);
      };
      openLessonQuestions();
      setLastActivity({ contentLabel: pickedTitle, modeLabel: 'Évaluation · Questions-réponses', resume: openLessonQuestions });
      return;
    }
    if (intent === 'sentence-tiles') {
      const openLessonTiles = () => {
        setActiveLesson(id);
        setStandaloneView(STANDALONE_VIEW.SENTENCE_TILES);
        setEnteredApp(false);
      };
      openLessonTiles();
      setLastActivity({ contentLabel: pickedTitle, modeLabel: 'Évaluation · Construire des phrases', resume: openLessonTiles });
      return;
    }
    if (intent === 'pinyin-build') {
      const openLessonPinyin = () => {
        setActiveLesson(id);
        setStandaloneView(STANDALONE_VIEW.PINYIN_BUILD);
        setEnteredApp(false);
      };
      openLessonPinyin();
      setLastActivity({ contentLabel: pickedTitle, modeLabel: 'Évaluation · Écrire le pinyin', resume: openLessonPinyin });
      return;
    }
    if (intent === 'structure-write') {
      const openLessonWrite = () => {
        setActiveLesson(id);
        setStandaloneView(STANDALONE_VIEW.STRUCTURE_WRITE);
        setEnteredApp(false);
      };
      openLessonWrite();
      setLastActivity({ contentLabel: pickedTitle, modeLabel: 'Écriture · Écrire par zone', resume: openLessonWrite });
      return;
    }
    if (intent === 'structure-parts') {
      const openLessonParts = () => {
        setActiveLesson(id);
        setStandaloneView(STANDALONE_VIEW.STRUCTURE_PARTS);
        setEnteredApp(false);
      };
      openLessonParts();
      setLastActivity({ contentLabel: pickedTitle, modeLabel: 'Évaluation · Composants', resume: openLessonParts });
      return;
    }
    if (intent === 'structure-trace') {
      const openLessonTrace = () => {
        setActiveLesson(id);
        setStandaloneView(STANDALONE_VIEW.STRUCTURE_TRACE);
        setEnteredApp(false);
      };
      openLessonTrace();
      setLastActivity({ contentLabel: pickedTitle, modeLabel: 'Écriture · Séparer les parties', resume: openLessonTrace });
      return;
    }
    if (intent === 'structure-quiz') {
      const openLessonStructure = () => {
        setActiveLesson(id);
        setStandaloneView(STANDALONE_VIEW.STRUCTURE_QUIZ);
        setEnteredApp(false);
      };
      openLessonStructure();
      setLastActivity({ contentLabel: pickedTitle, modeLabel: 'Évaluation · Structure', resume: openLessonStructure });
      return;
    }
    if (intent === 'radical-clue') {
      const openLessonRadicals = () => {
        setActiveLesson(id);
        setStandaloneView(STANDALONE_VIEW.RADICAL_CLUE);
        setEnteredApp(false);
      };
      openLessonRadicals();
      setLastActivity({ contentLabel: pickedTitle, modeLabel: 'Évaluation · Radicaux', resume: openLessonRadicals });
      return;
    }
    if (intent === 'strokes') {
      const openLessonStrokes = () => {
        setActiveLesson(id);
        setStandaloneView(STANDALONE_VIEW.STROKE_COUNT);
        setEnteredApp(false);
      };
      openLessonStrokes();
      setLastActivity({ contentLabel: pickedTitle, modeLabel: 'Évaluation · Compter les traits', resume: openLessonStrokes });
      return;
    }
    if (intent === 'cloze') {
      const openLessonCloze = () => {
        setActiveLesson(id);
        setStandaloneView(STANDALONE_VIEW.CLOZE);
        setEnteredApp(false);
      };
      openLessonCloze();
      setLastActivity({ contentLabel: pickedTitle, modeLabel: 'Évaluation · Phrases à trous', resume: openLessonCloze });
      return;
    }
    if (intent === 'match') {
      const openLessonMatch = () => {
        setActiveLesson(id);
        setMatchSource('lesson');
        setStandaloneView(STANDALONE_VIEW.MATCH);
        setEnteredApp(false);
      };
      openLessonMatch();
      setLastActivity({ contentLabel: pickedTitle, modeLabel: 'Évaluation · Associer', resume: openLessonMatch });
      return;
    }
    if (intent === 'dictee') {
      setActiveLesson(id);
      setVocabWordIndex(0);
      setDeckWritingDifficulty(3);
      setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WRITING);
      setLastActivity({
        contentLabel: pickedTitle,
        modeLabel: 'Évaluation · Dictée',
        resume: () => {
          setActiveLesson(id);
          setVocabWordIndex(0);
          setDeckWritingDifficulty(3);
          setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WRITING);
          setEnteredApp(false);
        },
      });
      return;
    }
    if (intent === 'writing-setup') {
      setActiveLesson(id);
      setLessonTextLessonId(id);
      setStandaloneView(STANDALONE_VIEW.LESSON_WRITING_SETUP);
      setLastActivity({
        contentLabel: pickedTitle,
        modeLabel: 'Écriture',
        resume: () => {
          setActiveLesson(id);
          setLessonTextLessonId(id);
          setStandaloneView(STANDALONE_VIEW.LESSON_WRITING_SETUP);
          setEnteredApp(false);
        },
      });
      return;
    }
    openLessonTextView(id);
  };

  const openLessonsHubFromLanding = () => {
    // From the landing page, Leçon starts with the pack choice (2026-12-12).
    setLessonPackId('');
    pushScreen(SCREEN.HUB_LESSONS);
    openLessonPicker('text', STANDALONE_VIEW.NONE);
  };

  const openAvatarEditorForChildFromLanding = () => {
    const childProfile = profiles.find((profile) => profile.role === 'child') || profiles[0];
    if (!childProfile) return;
    setActiveProfileId(childProfile.id);
    setShowAvatarEditorModal(true);
  };

  const openVocabularyHubFromLanding = () => {
    pushScreen(SCREEN.HUB_VOCAB);
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.VOCAB_HUB);
    setEnteredApp(false);
  };

  const openThemeSelectFromHub = () => {
    setStandaloneView(STANDALONE_VIEW.THEME_SELECT);
  };

  const openWritingHubFromLanding = () => {
    pushScreen(SCREEN.HUB_WRITING);
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.WRITING_HUB);
    setEnteredApp(false);
  };

  const openWritingThemeSelectFromHub = () => {
    setStandaloneView(STANDALONE_VIEW.WRITING_THEME_SELECT);
  };

  const openColorsWritingFromLanding = () => {
    setColorsWordIndex(0);
    setDeckWritingDifficulty(1);
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.COLORS_WRITING);
    setEnteredApp(false);
    setLastActivity({ contentLabel: 'Couleurs', modeLabel: 'Écriture', resume: openColorsWritingFromLanding, replay: { kind: 'fn', name: 'openColorsWritingFromLanding' } });
  };

  const openClothingWritingFromLanding = () => {
    setClothingWordIndex(0);
    setDeckWritingDifficulty(1);
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.CLOTHING_WRITING);
    setEnteredApp(false);
    setLastActivity({ contentLabel: 'Vêtements', modeLabel: 'Écriture', resume: openClothingWritingFromLanding, replay: { kind: 'fn', name: 'openClothingWritingFromLanding' } });
  };

  const openRadicalWritingFromLanding = () => {
    setRadicalWordIndex(0);
    setDeckWritingDifficulty(1);
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.RADICAL_WRITING);
    setEnteredApp(false);
    setLastActivity({ contentLabel: 'Radicaux', modeLabel: 'Écriture', resume: openRadicalWritingFromLanding, replay: { kind: 'fn', name: 'openRadicalWritingFromLanding' } });
  };

  const openHskWritingFromLanding = () => {
    setDeckWritingDifficulty(1);
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.HSK_WRITING);
    setEnteredApp(false);
    setLastActivity({ contentLabel: 'HSK1', modeLabel: 'Écriture', resume: openHskWritingFromLanding, replay: { kind: 'fn', name: 'openHskWritingFromLanding' } });
  };

  // Dictee: same writing screens as Ecriture, but with the character
  // hidden by default (writingDifficulty 3) instead of shown (1).
  const openColorsDicteeFromLanding = () => {
    setColorsWordIndex(0);
    setDeckWritingDifficulty(3);
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.COLORS_WRITING);
    setEnteredApp(false);
    setLastActivity({ contentLabel: 'Couleurs', modeLabel: 'Évaluation · Dictée', resume: openColorsDicteeFromLanding, replay: { kind: 'fn', name: 'openColorsDicteeFromLanding' } });
  };

  const openClothingDicteeFromLanding = () => {
    setClothingWordIndex(0);
    setDeckWritingDifficulty(3);
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.CLOTHING_WRITING);
    setEnteredApp(false);
    setLastActivity({ contentLabel: 'Vêtements', modeLabel: 'Évaluation · Dictée', resume: openClothingDicteeFromLanding, replay: { kind: 'fn', name: 'openClothingDicteeFromLanding' } });
  };

  const openRadicalDicteeFromLanding = () => {
    setRadicalWordIndex(0);
    setDeckWritingDifficulty(3);
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.RADICAL_WRITING);
    setEnteredApp(false);
    setLastActivity({ contentLabel: 'Radicaux', modeLabel: 'Évaluation · Dictée', resume: openRadicalDicteeFromLanding, replay: { kind: 'fn', name: 'openRadicalDicteeFromLanding' } });
  };

  const openHskDicteeFromLanding = () => {
    setDeckWritingDifficulty(3);
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.HSK_WRITING);
    setEnteredApp(false);
    setLastActivity({ contentLabel: 'HSK1', modeLabel: 'Évaluation · Dictée', resume: openHskDicteeFromLanding, replay: { kind: 'fn', name: 'openHskDicteeFromLanding' } });
  };

  const openLessonDicteeFromLanding = () => {
    openLessonPicker('dictee', STANDALONE_VIEW.DICTEE_HUB);
  };

  const MATCH_DECK_LABELS = { hsk: 'HSK1', colors: 'Couleurs', clothing: 'Vêtements', radicals: 'Radicaux' };

  const openMatchDeck = (source) => {
    setMatchSource(source);
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.MATCH);
    setEnteredApp(false);
    setLastActivity({ contentLabel: MATCH_DECK_LABELS[source], modeLabel: 'Évaluation · Associer', resume: () => openMatchDeck(source), replay: { kind: 'match', source } });
  };

  const openNumbersSession = () => {
    setStandaloneView(STANDALONE_VIEW.NUMBERS);
    setEnteredApp(false);
  };

  // Turns a saved "Reprendre" description back into the screen it opened.
  const replayOpeners = {
    openClothingDeckFromLanding,
    openClothingDicteeFromLanding,
    openClothingWritingFromLanding,
    openColorsDeckFromLanding,
    openColorsDicteeFromLanding,
    openColorsWritingFromLanding,
    openHskDeckFromLanding,
    openHskDicteeFromLanding,
    openHskWritingFromLanding,
    openRadicalDeckFromLanding,
    openRadicalDicteeFromLanding,
    openRadicalWritingFromLanding,
    openNumbersSession,
  };
  replayActivityRef.current = (replay) => {
    if (replay.kind === 'lesson-text') openLessonTextView(replay.lessonId);
    else if (replay.kind === 'pick') pickLessonFor(replay.intent, replay.lessonId);
    else if (replay.kind === 'match') openMatchDeck(replay.source);
    else if (replay.kind === 'fn') replayOpeners[replay.name]?.();
  };

  // On load, bring back the last activity saved before the reload, once
  // the lessons are known (an activity on a removed lesson is dropped).
  const restoredActivityRef = useRef(false);
  useEffect(() => {
    if (restoredActivityRef.current || !lessonOptions.length) return;
    restoredActivityRef.current = true;
    const saved = loadLastActivity({ lessonExists: (id) => lessonOptions.some((lesson) => lesson.id === id) });
    if (!saved) return;
    setLastActivityState((current) => current || { ...saved, resume: () => replayActivityRef.current?.(saved.replay) });
  }, [lessonOptions]);

  const openDicteeHubFromLanding = () => {
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.DICTEE_HUB);
    setEnteredApp(false);
  };

  const openDicteeThemeSelectFromHub = () => {
    setStandaloneView(STANDALONE_VIEW.DICTEE_THEME_SELECT);
  };

  const openTestHubFromLanding = () => {
    pushScreen(SCREEN.HUB_TEST);
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.TEST_HUB);
    setEnteredApp(false);
  };

  // « 🎵 Jeux »: games, nothing recorded (Anna, 2026-12-12).
  const openGamesHubFromLanding = () => {
    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.GAMES_HUB);
    setEnteredApp(false);
  };

  const createAndSwitchProfile = () => {
    const newId = createProfile({ role: 'child', name: 'Nouveau profil' });
    switchProfile(newId);
  };

  const handleFtueComplete = ({ childName, parentName, scriptMode }) => {
    const child = profiles.find((profile) => profile.role === 'child');
    const parent = profiles.find((profile) => profile.role === 'parent');
    if (child) {
      setProfileName(child.id, childName || 'Enfant');
      setActiveProfileId(child.id);
    }
    if (parent) {
      setProfileName(parent.id, parentName || 'Maman');
    }
    if (scriptMode) {
      setScriptMode(scriptMode);
    }
    const nextFtue = saveFtueState({ completed: true, childName });
    setFtueState(nextFtue);
    setShowFtue(false);
    switchToChild();
  };

  const handleResetAllData = async () => {
    const ok = window.confirm('Toutes les données seront effacées. Continuer ?');
    if (!ok) return;
    setIsResetting(true);
    try {
      await resetAllWiseMamaData();
      setShowSettingsPanel(false);
      window.location.reload();
    } finally {
      setIsResetting(false);
    }
  };

  const completeTutorial = () => {
    localStorage.setItem(tutorialStorageKey, JSON.stringify({ completed: true }));
    setShowTutorial(false);
  };

  const restartTutorial = () => {
    localStorage.setItem(tutorialStorageKey, JSON.stringify({ completed: false }));
    setTutorialStep(0);
    setShowTutorial(true);
    setActiveModule(MODULES.FLASHCARDS);
    setShowSettingsPanel(false);
  };

  const handleResetFtueAndTutorial = () => {
    const ok = window.confirm('Reinitialiser FTUE et tutoriel ?');
    if (!ok) return;

    const resetFtue = saveFtueState({
      completed: false,
      childName: '',
      childAvatarPlaceholder: '🦊',
      companionPlaceholder: '🐼',
    });
    setFtueState(resetFtue);

    localStorage.setItem(tutorialStorageKey, JSON.stringify({ completed: false }));
    setTutorialStep(0);
    setShowTutorial(true);

    setShowDailyRituel(false);
    setStandaloneView(STANDALONE_VIEW.NONE);
    setEnteredApp(false);
    setShowFtue(true);
  };

  const handleTutorialNext = () => {
    if (tutorialStep >= tutorialSteps.length - 1) {
      completeTutorial();
      return;
    }
    setTutorialStep((prev) => prev + 1);
  };

  const exportPack = (packId) => {
    const pack = getPacks().find((item) => item.id === packId);
    if (!pack) return;
    const payload = {
      packId: pack.id,
      name: pack.name,
      description: pack.description,
      lessons: getPackLessons(packId),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `wisemama-pack-${pack.id}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  if (showParentSpace) {
    if (showVocabularyEditor) {
      return (
        <VocabularyEditorPage
          onBack={() => setShowVocabularyEditor(false)}
          lessons={lessonOptions}
          onUpdateLesson={updateLesson}
        />
      );
    }
    return (
      <ParentSpacePage
        profiles={profiles}
        lessons={lessonOptions}
        progressMap={childMap}
        onClose={() => setShowParentSpace(false)}
        onOpenLessonEditor={() => {
          setShowParentSpace(false);
          setLessonEditorReturnTo('parentSpace');
          setLessonEditorInitialId('');
          setStandaloneView(STANDALONE_VIEW.LESSON_EDITOR);
          setEnteredApp(false);
        }}
        onOpenLesson={(lessonId) => {
          setShowParentSpace(false);
          setLessonEditorReturnTo('parentSpace');
          setLessonEditorInitialId(lessonId);
          setStandaloneView(STANDALONE_VIEW.LESSON_EDITOR);
          setEnteredApp(false);
        }}
        onOpenVocabularyEditor={() => setShowVocabularyEditor(true)}
        packs={getPacks()}
        onSetPackEnabled={setPackEnabled}
        onExportPack={exportPack}
        onExportAllData={exportAllData}
      />
    );
  }

  if (!showFtue && lessonTextLessonId && standaloneView === STANDALONE_VIEW.NONE) {
    const lessonForText = lessonOptions.find((lesson) => lesson.id === lessonTextLessonId);
    const packForText = lessonForText ? getPacks().find((pack) => pack.id === lessonForText.packId) : null;
    const onTrack = Boolean(lessonForText) && isTrackPack(packForText);
    const trackOpts = trackOptions(lessonForText, packForText);
    if (onTrack && !trackText) {
      // The lesson's menu is its track unfolded on its pack's page (Anna's
      // iPad review, 2026-12-12): no page of its own any more.
      return renderPackLessons(lessonForText.packId, { expandedLessonId: lessonForText.id });
    }
    if (lessonForText) {
      return withShell(
        <LessonTextView
          shellHeader
          initialLevel={onTrack ? trackText.level : 1}
          focusVocabulary={onTrack && trackText.vocabulary}
          initialPinyinMode={onTrack ? trackText.pinyinMode : 'all'}
          pinyinKnown={onTrack && trackText.level === 1 ? (() => {
            // Text 1: no pinyin on what the pack's earlier lessons made readable.
            const profileId = activeProfile?.id;
            const packLessons = lessonOptions.filter((lesson) => lesson.packId === lessonForText.packId);
            const proofs = proofsFromEvents(getProfileEvents(profileId), {
              idToHanzi: Object.fromEntries(packLessons.flatMap((lesson) => (lesson.cards || []).map((card) => [card.id, card.hanzi]))),
              evaluationSessionIds: packLessons.flatMap((lesson) => getSeriesRecords(profileId, lesson.id).map((record) => record.sessionId)),
            });
            return [...knownBefore(lessonForText, packLessons, proofs)];
          })() : null}
          vocabularyOnly={onTrack ? (() => {
            const entry = lessonTrack(lessonForText, trackOpts).find((item) => item.level === trackText.level);
            return entry ? [...entry.newCharacters, ...entry.newWords] : null;
          })() : null}
          onConfirmReading={onTrack && trackText.step === 'relire' ? () => {
            // A proof of reading for what was learned up to this text and is
            // in it (acquisition.js 'lecture'), never the 🗣️ entries.
            const entry = lessonTrack(lessonForText, trackOpts).find((item) => item.level === trackText.level);
            logQuizEvent({
              profileId: activeProfile?.id,
              deckId: lessonForText.id,
              charId: `text-${trackText.level}`,
              questionType: 'text-reading',
              correct: true,
              level: trackText.level,
              hanziList: (entry?.evaluation || []).filter((hanzi) => entry.text.includes(hanzi)),
            });
            goToStepAfter(lessonForText.id, trackText.level, 'relire');
          } : null}
          onNextStep={onTrack && trackText.step === 'lire' ? () => goToStepAfter(lessonForText.id, trackText.level, 'lire') : null}
          hideVocabulary={onTrack}
          readingStep={onTrack ? trackText.step : null}
          toneOnly={onTrack && trackText.step === 'relire'}
          onReviewTapped={onTrack && trackText.step === 'relire'
            ? (hanzi) => {
              // Reconnaître and Relire to do again (trackProgress.stepsDone).
              logQuizEvent({
                profileId: activeProfile?.id,
                deckId: lessonForText.id,
                charId: `text-${trackText.level}`,
                questionType: 'text-review',
                correct: false,
                level: trackText.level,
                hanziList: hanzi,
              });
              goToTrackStep(lessonForText.id, trackText.level, 'fiches', { hanzi, returnTo: 'relire' });
            }
            : null}
          lesson={lessonForText}
          lessons={lessonOptions}
          profile={activeProfile}
          progressMap={currentStarsMap}
          showLessonPicker={showLessonTextPicker}
          onToggleLessonPicker={() => setShowLessonTextPicker((prev) => !prev)}
          onSelectLesson={(lessonId) => {
            if (!lessonId) return;
            setShowLessonTextPicker(false);
            setActiveLesson(lessonId);
            setCardIndex(0);
            openLessonTextView(lessonId);
          }}
          onPracticeVocabulary={openVocabPracticeFromLessonText}
          onGoHome={goToLanding}
          onOpenAvatarEditor={openAvatarEditorForChildFromLanding}
          onEditLesson={openLessonEditorForCurrentLesson}
        />,
        {
          crumbs: onTrack
            ? [
              { label: 'Leçons', onClick: () => navigateTo(SCREEN.HUB_LESSONS) },
              { label: lessonForText.title || 'Leçon', onClick: () => setTrackText(null) },
              { label: `Texte ${trackText.level}` },
            ]
            : [{ label: 'Leçons', onClick: () => navigateTo(SCREEN.HUB_LESSONS) }, { label: lessonForText.title || 'Leçon' }],
          scope: { type: 'lesson', lessonId: lessonForText.id },
          activeHub: 'lessons',
          // In a track, « 🗂️ Leçons » of the bottom bar changes lesson; this
          // one listed every lesson, not the pack's (Anna, 2026-12-16).
          headerAction: onTrack ? null : {
            icon: '🗂️',
            label: 'Changer de leçon',
            onClick: () => setShowLessonTextPicker((prev) => !prev),
          },
        },
      );
    }
  }

  if (standaloneView === STANDALONE_VIEW.WRITING) {
    const parentProfile = profiles.find((profile) => profile.role === 'parent') || null;
    const writingPage = (
      <WritingOnlyPage
        shellHeader={returnToLessonText}
        profile={activeProfile}
        parentProfile={parentProfile}
        activeLesson={activeLesson}
        lessons={lessonOptions}
        cardIndex={cardIndex}
        writingDifficulty={writingDifficulty}
        writingMode={returnToLessonText ? lessonWritingMode : null}
        journeyMode={returnToLessonText}
        journeyQueue={lessonJourneyQueue}
        journeyPosition={lessonJourneyPosition}
        onBack={() => {
          if (returnToLessonText && lessonTextLessonId) {
            setStandaloneView(STANDALONE_VIEW.NONE);
            return;
          }
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onGoHome={goToLanding}
        onOpenAvatarEditor={openAvatarEditorForChildFromLanding}
        onOpenLessonText={(lessonId) => {
          const targetId = lessonId || activeLesson?.id;
          if (targetId) openLessonTextView(targetId);
        }}
        onOpenRadical={() => {
          setStandaloneView(STANDALONE_VIEW.RADICAL);
          setEnteredApp(false);
        }}
        onSelectLesson={(lessonId) => {
          if (!lessonId) return;
          setActiveLesson(lessonId);
          setLessonJourneyQueue([]);
          setLessonJourneyPosition(0);
          setReturnToLessonText(false);
          setCardIndex(0);
        }}
        onSwitchModule={(module) => {
          if (module === MODULES.FLASHCARDS) {
            openStandaloneModule(STANDALONE_VIEW.FLASHCARDS, MODULES.FLASHCARDS);
            return;
          }
          if (module === MODULES.AUDIO) {
            openStandaloneModule(STANDALONE_VIEW.AUDIO, MODULES.AUDIO);
            return;
          }
          if (module === MODULES.LEARNING_FLOW) {
            openStandaloneModule(STANDALONE_VIEW.LEARNING_FLOW, MODULES.LEARNING_FLOW);
            return;
          }
          setActiveModule(MODULES.WRITING);
        }}
        onPrev={returnToLessonText ? goPrevInLessonJourney : goPrev}
        onNext={returnToLessonText ? goNextInLessonJourney : goNext}
        onSuccess={handleWritingSuccess}
        starFlow={Boolean(returnToLessonText && journeyModes)}
        onChangeLevel={switchLessonWritingMode}
        // The end screen's « Refaire »: only those cards, each at its level.
        onRedo={(ids) => {
          const queue = ids.map((id) => activeLesson.cards.findIndex((entry) => entry?.id === id)).filter((index) => index !== -1);
          if (!queue.length) return;
          const events = getProfileEvents(activeProfile?.id);
          setJourneyModes(queue.map((index) => writingModeFor(activeLesson.cards[index]?.hanzi, events)));
          setLessonJourneyQueue(queue);
          setLessonJourneyPosition(0);
          setCardIndex(queue[0]);
        }}
        // The dictée's missed characters, practised again from facile with
        // their stars, then back to the Dictée (Anna, 2026-12-14).
        onPractice={(ids) => {
          const queue = ids.map((id) => activeLesson.cards.findIndex((entry) => entry?.id === id)).filter((index) => index !== -1);
          if (!queue.length) return;
          setTrackScope((prev) => (prev ? { ...prev, kind: 'ecriture', returnTo: 'dictee' } : prev));
          setJourneyModes(queue.map(() => 'facile'));
          setLessonWritingMode('facile');
          setWritingDifficulty(WRITING_MODE_DIFFICULTY.facile);
          setLessonJourneyQueue(queue);
          setLessonJourneyPosition(0);
          setCardIndex(queue[0]);
        }}
        endNextLabel={trackScope?.returnTo === 'dictee' ? 'Refaire la dictée →' : undefined}
        onSessionComplete={handleWritingSessionComplete}
        onJourneyRestart={() => {
          setLessonJourneyPosition(0);
          setCardIndex(lessonJourneyQueue[0] ?? 0);
        }}
      />
    );
    if (returnToLessonText) {
      const writingLabel = WRITING_MODE_LABEL[lessonWritingMode] || 'Écriture';
      const writingPageWithModeSwitcher = (
        <>
          {writingPage}
          {showWritingModeSwitcher ? (
            <div className="writing-mode-switcher-dropdown" role="menu" aria-label="Changer de mode">
              {WRITING_MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="menuitemradio"
                  aria-checked={mode === lessonWritingMode}
                  className={`writing-mode-switcher-item ui-pressable ${mode === lessonWritingMode ? 'active' : ''}`}
                  onClick={() => switchLessonWritingMode(mode)}
                >
                  {WRITING_MODE_LABEL[mode]}
                </button>
              ))}
            </div>
          ) : null}
        </>
      );
      return withShell(writingPageWithModeSwitcher, {
        crumbs: [
          { label: 'Leçons', onClick: () => navigateTo(SCREEN.HUB_LESSONS) },
          { label: activeLesson?.title || 'Leçon', onClick: () => navigateTo(SCREEN.LESSON_TEXT, activeLesson?.id) },
          { label: 'Écriture', onClick: () => navigateTo(SCREEN.LESSON_WRITING_SETUP, activeLesson?.id) },
          {
            label: writingLabel,
            icon: '🔀',
            iconLabel: 'Changer de mode',
            onIconClick: () => setShowWritingModeSwitcher((prev) => !prev),
          },
        ],
        scope: { type: 'lesson', lessonId: activeLesson?.id || '' },
        activeHub: 'writing',
      });
    }
    return (
      <>
        {writingPage}
        {showAvatarEditorModal ? <AvatarEditorModal onClose={() => setShowAvatarEditorModal(false)} /> : null}
      </>
    );
  }

  if (standaloneView === STANDALONE_VIEW.RADICAL) {
    const parentProfile = profiles.find((profile) => profile.role === 'parent') || null;
    return (
      <RadicalOnlyPage
        profile={activeProfile}
        parentProfile={parentProfile}
        activeLesson={activeLesson}
        lessons={lessonOptions}
        cardIndex={cardIndex}
        onPrev={goPrev}
        onNext={goNext}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onOpenLessonText={(lessonId) => {
          const targetId = lessonId || activeLesson?.id;
          if (targetId) openLessonTextView(targetId);
        }}
        onOpenWriting={() => {
          setStandaloneView(STANDALONE_VIEW.WRITING);
          setEnteredApp(false);
        }}
        onSelectLesson={(lessonId) => {
          if (!lessonId) return;
          setActiveLesson(lessonId);
          setCardIndex(0);
        }}
        onSuccess={handleWritingSuccess}
      />
    );
  }

  if (standaloneView === STANDALONE_VIEW.HSK_WORDS) {
    return withShell(
      <HskWordPage
        shellHeader
        profile={activeProfile}
        words={hskWords}
        word={hskWords[hskWordIndex] || null}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onSwitchModule={(module) => {
          if (module === 'writing') {
            setDeckWritingDifficulty(1);
            setStandaloneView(STANDALONE_VIEW.HSK_WRITING);
          } else if (module === 'quiz') {
            setStandaloneView(STANDALONE_VIEW.HSK_QUIZ);
          }
        }}
        onOpenPicker={() => setStandaloneView(STANDALONE_VIEW.HSK_SELECT)}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'HSK1' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.HSK_SELECT) {
    return withShell(
      <HskWordSelectionPage
        shellHeader
        words={hskWords}
        activeWordId={hskWords[hskWordIndex]?.id || ''}
        onSelectWord={(index) => {
          setHskWordIndex(index);
          setStandaloneView(STANDALONE_VIEW.HSK_WORDS);
        }}
        onBack={() => setStandaloneView(STANDALONE_VIEW.HSK_WORDS)}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'HSK1', onClick: () => setStandaloneView(STANDALONE_VIEW.HSK_WORDS) },
          { label: 'Choisir' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.HSK_WRITING) {
    return withShell(
      <HskWritingPage
        shellHeader
        profile={activeProfile}
        word={hskWords[hskWordIndex] || null}
        writingDifficulty={deckWritingDifficulty}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onSwitchModule={(module) => {
          if (module === 'flashcards') {
            setDeckWritingDifficulty(1);
            setStandaloneView(STANDALONE_VIEW.HSK_WORDS);
          }
        }}
        onSuccess={handleHskWritingSuccess}
        onPrevWord={goToPrevHskWord}
        onNextWord={goToNextHskWord}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'HSK1', onClick: () => setStandaloneView(STANDALONE_VIEW.HSK_WORDS) },
          { label: deckWritingDifficulty === 3 ? 'Dictée' : 'Écriture' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.HSK_QUIZ) {
    return withShell(
      <HskQuizPage
        shellHeader
        profile={activeProfile}
        words={hskWords}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onSwitchModule={(module) => {
          if (module === 'flashcards') {
            setStandaloneView(STANDALONE_VIEW.HSK_WORDS);
          }
        }}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'HSK1', onClick: () => setStandaloneView(STANDALONE_VIEW.HSK_WORDS) },
          { label: 'Évaluation' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.LESSON_EDITOR) {
    return (
      <section className="module-pane">
        <LessonEditorBeta
          initialLessonId={lessonEditorInitialId}
          initialCardHanzi={lessonEditorInitialCard}
          onBack={() => {
            setStandaloneView(STANDALONE_VIEW.NONE);
            if (lessonEditorReturnTo === 'parentSpace') {
              setShowParentSpace(true);
            } else if (lessonEditorReturnTo === 'lessonText') {
              setEnteredApp(true);
            } else if (lessonEditorReturnTo === 'fiche') {
              // Back to the fiche that was being corrected.
              setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WORDS);
              setEnteredApp(false);
            } else {
              setEnteredApp(false);
            }
            setLessonEditorReturnTo('landing');
            setLessonEditorInitialId('');
            setLessonEditorInitialCard('');
          }}
          onSelectLesson={(id) => {
            if (!id) return;
            setActiveLesson(id);
            setCardIndex(0);
          }}
        />
      </section>
    );
  }

  const fromLessonMenu = Boolean(lessonEvalFrom) && lessonEvalFrom === activeLesson?.id;
  const openLessonEvalMenu = () => {
    setTrackScope(null);
    setQuizAllowedTypes(null);
    setLessonQuizResetKey((prev) => prev + 1);
    setStandaloneView(STANDALONE_VIEW.LESSON_QUIZ);
    setEnteredApp(false);
  };
  // Leçons › the lesson › Évaluation (its menu) › what is open.
  const lessonEvalShell = (...labels) => ({
    crumbs: [
      { label: 'Leçons', onClick: () => navigateTo(SCREEN.HUB_LESSONS) },
      { label: activeLesson?.title || 'Leçon', onClick: () => navigateTo(SCREEN.LESSON_TEXT, activeLesson?.id) },
      { label: 'Évaluation', onClick: openLessonEvalMenu },
      ...labels.filter(Boolean).map((label) => ({ label })),
    ],
    scope: { type: 'lesson', lessonId: activeLesson?.id || '' },
    activeHub: 'test',
  });
  const QUIZ_MODE_LABELS = { quiz: 'Quiz', series: `Évaluation · ${SERIES_LENGTH} questions` };

  if (standaloneView === STANDALONE_VIEW.LESSON_QUIZ) {
    const quizScope = trackScope?.kind === 'evaluation' && trackScope.lessonId === activeLesson?.id ? trackScope : null;
    const quizScopeSet = quizScope ? new Set(quizScope.hanzi) : null;
    const quizPage = (
      <LessonQuizPage
        key={`${activeLesson?.id || 'none'}:${quizAllowedTypes ? quizAllowedTypes.join(',') : 'all'}:${lessonQuizResetKey}:${quizScope?.level || 0}`}
        trackLevel={quizScope?.level || 0}
        trackCoverage={quizScope?.coverage || null}
        // A failed Évaluation: back to the fiches of what it missed (the
        // track reads the record just logged).
        onTrackRewrite={quizScope ? () => goToTrackStep(activeLesson.id, quizScope.level, 'fiches') : null}
        // « Nouvelle évaluation » from the track: the step opened again, so
        // its words and its counter count the Évaluation just done (it used
        // to replay the same words with the counter of the first opening).
        onTrackNewEvaluation={quizScope ? () => {
          setLessonQuizResetKey((prev) => prev + 1);
          goToTrackStep(activeLesson.id, quizScope.level, 'evaluation');
        } : null}
        onTrackNext={quizScope ? () => goToStepAfter(activeLesson.id, quizScope.level, 'evaluation') : null}
        shellHeader
        profile={activeProfile}
        lessonId={activeLesson?.id}
        lessonTitle={activeLesson?.title}
        lesson={activeLesson}
        lessons={lessonOptions}
        words={quizScopeSet ? (() => {
          const own = lessonAllWords.filter((word) => quizScopeSet.has(word.hanzi));
          const ownHanzi = new Set(own.map((word) => word.hanzi));
          // Review items from earlier lessons, with those lessons' cards.
          const review = (quizScope.review || []).filter((item) => !ownHanzi.has(item.hanzi)).map((item) => {
            const lesson = lessonOptions.find((entry) => entry.id === item.lessonId);
            return lesson ? buildLessonWordSet(lesson).find((word) => word.hanzi === item.hanzi) : null;
          }).filter(Boolean);
          return [...own, ...review];
        })() : lessonAllWords}
        // The wrong answers come from the whole lesson, not only the items asked.
        distractorWords={quizScopeSet ? lessonAllWords : null}
        meaningOnly={quizScope?.meaningOnly || null}
        // The Dictée is its own step now (2026-12-14): no mode switch here.
        allowedTypes={quizAllowedTypes || undefined}
        onOpenExercise={(intent) => {
          setLessonEvalFrom(activeLesson?.id || '');
          pickLessonFor(intent, activeLesson?.id);
        }}
        onModeChange={setLessonQuizMode}
        onBack={() => {
          setStandaloneView(quizAllowedTypes ? lessonPickerReturnTo : STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onSwitchModule={(module) => {
          if (module === 'flashcards' && activeLesson?.id) {
            openLessonTextView(activeLesson.id);
          }
        }}
      />
    );
    const modeLabel = QUIZ_MODE_LABELS[lessonQuizMode] || '';
    if (!quizAllowedTypes && lessonTextLessonId) {
      if (modeLabel) return withShell(quizPage, lessonEvalShell(modeLabel));
      return withShell(quizPage, {
        crumbs: [
          { label: 'Leçons', onClick: () => navigateTo(SCREEN.HUB_LESSONS) },
          { label: activeLesson?.title || 'Leçon', onClick: () => navigateTo(SCREEN.LESSON_TEXT, activeLesson?.id) },
          { label: 'Évaluation' },
        ],
        scope: { type: 'lesson', lessonId: activeLesson?.id || '' },
        activeHub: 'test',
      });
    }
    if (quizAllowedTypes && fromLessonMenu) {
      const typeLabel = quizAllowedTypes.includes('sound-to-char') ? 'Écouter' : 'Compréhension';
      return withShell(quizPage, lessonEvalShell(typeLabel, modeLabel));
    }
    if (quizAllowedTypes) {
      const isListening = quizAllowedTypes.includes('sound-to-char');
      return withShell(quizPage, {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: isListening ? 'Écouter' : 'Compréhension' },
        ],
        scope: { type: 'global' },
        activeHub: 'test',
      });
    }
    return withShell(quizPage, { crumbs: [{ label: 'Évaluation' }], scope: { type: 'global' }, activeHub: 'test' });
  }

  if (standaloneView === STANDALONE_VIEW.LESSON_VOCAB_WORDS) {
    const vocabWords = vocabWordsActive;
    // "Corriger la fiche": behind the parent code, the lesson editor opens on
    // this lesson and this fiche; "Retour" comes back to the same fiche.
    const openLessonEditorForWord = (word) => {
      const lessonId = activeLesson?.id;
      if (!lessonId || !word?.hanzi) return;
      const index = vocabWords.findIndex((item) => item.id === word.id);
      openParentGate(() => {
        if (index >= 0) setVocabWordIndex(index);
        setLessonEditorInitialId(lessonId);
        setLessonEditorInitialCard(word.hanzi);
        setLessonEditorReturnTo('fiche');
        setStandaloneView(STANDALONE_VIEW.LESSON_EDITOR);
        setEnteredApp(false);
      });
    };
    return withShell(
      <LessonVocabWordPage
        shellHeader
        trackCard={(trackScope?.kind === 'fiches' || trackScope?.kind === 'reconnaitre') && trackScope.lessonId === activeLesson?.id}
        trackPass={trackScope?.kind}
        onTrackNext={goToStepAfterTrackScope}
        profile={activeProfile}
        lessonId={activeLesson?.id}
        lessonTitle={activeLesson?.title}
        words={vocabWords}
        word={vocabWords[vocabWordIndex] || null}
        onEditWord={openLessonEditorForWord}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onGoHome={goToLanding}
        onOpenAvatarEditor={openAvatarEditorForChildFromLanding}
        onSwitchModule={(module) => {
          if (module === 'writing') {
            setDeckWritingDifficulty(1);
            setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WRITING);
          } else if (module === 'quiz') {
            setQuizAllowedTypes(null);
            setStandaloneView(STANDALONE_VIEW.LESSON_QUIZ);
          }
        }}
        onOpenPicker={() => setStandaloneView(STANDALONE_VIEW.LESSON_WORD_SELECT)}
      />,
      {
        crumbs: [
          { label: 'Leçons', onClick: () => navigateTo(SCREEN.HUB_LESSONS) },
          { label: activeLesson?.title || 'Leçon', onClick: () => navigateTo(SCREEN.LESSON_TEXT, activeLesson?.id) },
          { label: 'Fiche' },
        ],
        scope: { type: 'lesson', lessonId: activeLesson?.id || '' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.LESSON_WORD_SELECT) {
    return withShell(
      <HskWordSelectionPage
        shellHeader
        words={vocabWordsActive}
        activeWordId={vocabWordsActive[vocabWordIndex]?.id || ''}
        onSelectWord={(index) => {
          setVocabWordIndex(index);
          setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WORDS);
        }}
        onBack={() => setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WORDS)}
      />,
      {
        crumbs: [
          { label: 'Leçons', onClick: () => navigateTo(SCREEN.HUB_LESSONS) },
          { label: activeLesson?.title || 'Leçon', onClick: () => navigateTo(SCREEN.LESSON_TEXT, activeLesson?.id) },
          { label: 'Fiche', onClick: () => setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WORDS) },
          { label: 'Choisir' },
        ],
        scope: { type: 'lesson', lessonId: activeLesson?.id || '' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.LESSON_VOCAB_WRITING) {
    const isDictee = deckWritingDifficulty === 3;
    return withShell(
      <LessonVocabWritingPage
        shellHeader
        profile={activeProfile}
        lessonId={activeLesson?.id}
        lessonTitle={activeLesson?.title}
        word={writingCharIndex >= 0 ? vocabWordsActive[writingCharIndex] : null}
        writingDifficulty={deckWritingDifficulty}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onGoHome={goToLanding}
        onOpenAvatarEditor={openAvatarEditorForChildFromLanding}
        onSwitchModule={(module) => {
          if (module === 'flashcards') {
            setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WORDS);
          }
        }}
        onSuccess={handleLessonVocabWritingSuccess}
        onPrevWord={() => goToWritingChar(-1)}
        onNextWord={() => goToWritingChar(1)}
        position={writingCharIndex >= 0 ? writingCharIndexes.indexOf(writingCharIndex) : null}
        total={writingCharIndexes.length || null}
        onFinish={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
      />,
      isDictee && fromLessonMenu
        ? lessonEvalShell('Dictée')
        : isDictee
        ? {
            crumbs: [
              { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
              { label: 'Dictée', onClick: () => setStandaloneView(STANDALONE_VIEW.DICTEE_HUB) },
              { label: activeLesson?.title || 'Leçon' },
            ],
            scope: { type: 'global' },
            activeHub: 'test',
          }
        : {
            crumbs: [
              { label: 'Leçons', onClick: () => navigateTo(SCREEN.HUB_LESSONS) },
              { label: activeLesson?.title || 'Leçon', onClick: () => navigateTo(SCREEN.LESSON_TEXT, activeLesson?.id) },
              { label: 'Fiche', onClick: () => setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WORDS) },
              { label: 'Écriture' },
            ],
            scope: { type: 'lesson', lessonId: activeLesson?.id || '' },
            activeHub: 'vocab',
          },
    );
  }

  if (standaloneView === STANDALONE_VIEW.COLORS_WORDS) {
    return withShell(
      <ColorsWordPage
        shellHeader
        profile={activeProfile}
        words={colorsWords}
        word={colorsWords[colorsWordIndex] || null}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onSwitchModule={(module) => {
          if (module === 'writing') {
            setDeckWritingDifficulty(1);
            setStandaloneView(STANDALONE_VIEW.COLORS_WRITING);
          } else if (module === 'dictée') {
            setStandaloneView(STANDALONE_VIEW.COLORS_WRITING_TEST);
          } else if (module === 'quiz') {
            setStandaloneView(STANDALONE_VIEW.COLORS_QUIZ);
          }
        }}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Couleurs' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.COLORS_WRITING_TEST) {
    return withShell(
      <ColorsWritingTest
        shellHeader
        profile={activeProfile}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onComplete={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Couleurs', onClick: () => setStandaloneView(STANDALONE_VIEW.COLORS_WORDS) },
          { label: 'Dictée' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.COLORS_WRITING) {
    return withShell(
      <ColorsWritingPage
        shellHeader
        profile={activeProfile}
        word={colorsWords[colorsWordIndex] || null}
        writingDifficulty={deckWritingDifficulty}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onSwitchModule={(module) => {
          if (module === 'flashcards') {
            setStandaloneView(STANDALONE_VIEW.COLORS_WORDS);
          }
        }}
        onSuccess={handleColorsWritingSuccess}
        onPrevWord={goToPrevColorsWord}
        onNextWord={goToNextColorsWord}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Couleurs', onClick: () => setStandaloneView(STANDALONE_VIEW.COLORS_WORDS) },
          { label: deckWritingDifficulty === 3 ? 'Dictée' : 'Écriture' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.COLORS_QUIZ) {
    return withShell(
      <ColorsQuizPage
        shellHeader
        profile={activeProfile}
        words={colorsWords}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onSwitchModule={(module) => {
          if (module === 'flashcards') {
            setStandaloneView(STANDALONE_VIEW.COLORS_WORDS);
          }
        }}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Couleurs', onClick: () => setStandaloneView(STANDALONE_VIEW.COLORS_WORDS) },
          { label: 'Évaluation' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.CLOTHING_WORDS) {
    return withShell(
      <ClothingWordPage
        shellHeader
        profile={activeProfile}
        words={clothingWords}
        word={clothingWords[clothingWordIndex] || null}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onSwitchModule={(module) => {
          if (module === 'writing') {
            setDeckWritingDifficulty(1);
            setStandaloneView(STANDALONE_VIEW.CLOTHING_WRITING);
          } else if (module === 'quiz') {
            setStandaloneView(STANDALONE_VIEW.CLOTHING_QUIZ);
          }
        }}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Vêtements' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.CLOTHING_WRITING) {
    return withShell(
      <ClothingWritingPage
        shellHeader
        profile={activeProfile}
        word={clothingWords[clothingWordIndex] || null}
        writingDifficulty={deckWritingDifficulty}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onSwitchModule={(module) => {
          if (module === 'flashcards') {
            setStandaloneView(STANDALONE_VIEW.CLOTHING_WORDS);
          }
        }}
        onSuccess={handleClothingWritingSuccess}
        onPrevWord={goToPrevClothingWord}
        onNextWord={goToNextClothingWord}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Vêtements', onClick: () => setStandaloneView(STANDALONE_VIEW.CLOTHING_WORDS) },
          { label: deckWritingDifficulty === 3 ? 'Dictée' : 'Écriture' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.CLOTHING_QUIZ) {
    return withShell(
      <ClothingQuizPage
        shellHeader
        profile={activeProfile}
        words={clothingWords}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onSwitchModule={(module) => {
          if (module === 'flashcards') {
            setStandaloneView(STANDALONE_VIEW.CLOTHING_WORDS);
          }
        }}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Vêtements', onClick: () => setStandaloneView(STANDALONE_VIEW.CLOTHING_WORDS) },
          { label: 'Évaluation' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.RADICAL_WORDS) {
    return withShell(
      <RadicalWordPage
        shellHeader
        profile={activeProfile}
        words={radicalsWords}
        word={radicalsWords[radicalWordIndex] || null}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onSwitchModule={(module) => {
          if (module === 'writing') {
            setDeckWritingDifficulty(1);
            setStandaloneView(STANDALONE_VIEW.RADICAL_WRITING);
          } else if (module === 'quiz') {
            setStandaloneView(STANDALONE_VIEW.RADICAL_QUIZ);
          }
        }}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Radicaux' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.RADICAL_WRITING) {
    return withShell(
      <RadicalWritingPage
        shellHeader
        profile={activeProfile}
        word={radicalsWords[radicalWordIndex] || null}
        writingDifficulty={deckWritingDifficulty}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onSwitchModule={(module) => {
          if (module === 'flashcards') {
            setStandaloneView(STANDALONE_VIEW.RADICAL_WORDS);
          }
        }}
        onSuccess={handleRadicalWritingSuccess}
        onPrevWord={goToPrevRadicalWord}
        onNextWord={goToNextRadicalWord}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Radicaux', onClick: () => setStandaloneView(STANDALONE_VIEW.RADICAL_WORDS) },
          { label: deckWritingDifficulty === 3 ? 'Dictée' : 'Écriture' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.RADICAL_QUIZ) {
    return withShell(
      <RadicalQuizPage
        shellHeader
        profile={activeProfile}
        words={radicalsWords}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onSwitchModule={(module) => {
          if (module === 'flashcards') {
            setStandaloneView(STANDALONE_VIEW.RADICAL_WORDS);
          }
        }}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Radicaux', onClick: () => setStandaloneView(STANDALONE_VIEW.RADICAL_WORDS) },
          { label: 'Évaluation' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.LESSON_PICKER && lessonPickerIntent === 'text') {
    // Leçon: the pack choice, then the chosen pack's lessons (2026-12-12).
    if (lessonPackId) return renderPackLessons(lessonPackId);
    const packs = getPacks();
    const choices = packs
      .filter((pack) => pack.enabled && lessonOptions.some((lesson) => lesson.packId === pack.id))
      .concat(lessonOptions.some((lesson) => !lesson.packId) ? [{ id: '__unpacked', name: 'Mes leçons', description: 'Les leçons créées dans l\'éditeur.' }] : []);
    const lessonsOf = (packId) => lessonOptions.filter((lesson) => (packId === '__unpacked' ? !lesson.packId : lesson.packId === packId));
    const activePack = lessonOptions.find((lesson) => lesson.id === activeLessonId)?.packId;
    return withShell(
      <PackChoicePage
        packs={choices}
        allPacks={packs}
        lessonsOf={lessonsOf}
        doneCountOf={(packId) => {
          const pack = packs.find((entry) => entry.id === packId);
          if (!isTrackPack(pack)) return null;
          return lessonsOf(packId).filter((lesson) => lessonSummary(trackContextFor(lesson)?.progress).complete).length;
        }}
        activePackId={activePack || (activeLessonId ? '__unpacked' : '')}
        onChoosePack={setLessonPackId}
      />,
      { crumbs: [{ label: 'Leçons' }], scope: { type: 'global' }, activeHub: 'lessons' },
    );
  }

  if (standaloneView === STANDALONE_VIEW.LESSON_PICKER) {
    const handlePickLesson = (id) => pickLessonFor(lessonPickerIntent, id);
    const pickerPage = (
      <LessonSelectionPage
        shellHeader
        lessons={lessonOptions}
        packs={getPacks()}
        activeLessonId={activeLessonId || ''}
        onSelectLesson={handlePickLesson}
        onBack={() => setStandaloneView(lessonPickerReturnTo)}
      />
    );
    const pickerShellByIntent = {
      text: { crumbs: [{ label: 'Leçons' }], activeHub: 'lessons' },
      vocab: {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Par leçon' },
        ],
        activeHub: 'vocab',
      },
      'quiz-comprehension': {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Compréhension' },
        ],
        activeHub: 'test',
      },
      'quiz-listening': {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Écouter' },
        ],
        activeHub: 'test',
      },
      dictee: {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Dictée', onClick: () => setStandaloneView(STANDALONE_VIEW.DICTEE_HUB) },
          { label: 'Par leçon' },
        ],
        activeHub: 'test',
      },
      'stroke-order': {
        crumbs: [
          { label: 'Écriture', onClick: () => navigateTo(SCREEN.HUB_WRITING) },
          { label: 'Ordre des traits', onClick: () => setStandaloneView(STANDALONE_VIEW.STROKE_ORDER_HUB) },
          { label: 'Par leçon' },
        ],
        activeHub: 'writing',
      },
      'stroke-radical': {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Traits et radical' },
        ],
        activeHub: 'test',
      },
      dictionary: {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Dictionnaire', onClick: () => setStandaloneView(STANDALONE_VIEW.DICTIONARY_HUB) },
          { label: 'Par leçon' },
        ],
        activeHub: 'vocab',
      },
      'radical-clue': {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Radicaux' },
        ],
        activeHub: 'test',
      },
      'question-answer': {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Questions-réponses' },
        ],
        activeHub: 'test',
      },
      'sentence-tiles': {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Construire des phrases' },
        ],
        activeHub: 'test',
      },
      'pinyin-build': {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Écrire le pinyin' },
        ],
        activeHub: 'test',
      },
      'structure-write': {
        crumbs: [
          { label: 'Écriture', onClick: () => navigateTo(SCREEN.HUB_WRITING) },
          { label: 'Écrire par zone' },
        ],
        activeHub: 'writing',
      },
      'structure-trace': {
        crumbs: [
          { label: 'Écriture', onClick: () => navigateTo(SCREEN.HUB_WRITING) },
          { label: 'Séparer les parties' },
        ],
        activeHub: 'writing',
      },
      'structure-parts': {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Composants' },
        ],
        activeHub: 'test',
      },
      'structure-quiz': {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Structure' },
        ],
        activeHub: 'test',
      },
      strokes: {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Compter les traits' },
        ],
        activeHub: 'test',
      },
      cloze: {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Phrases à trous' },
        ],
        activeHub: 'test',
      },
      match: {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Associer', onClick: () => setStandaloneView(STANDALONE_VIEW.MATCH_HUB) },
          { label: 'Par leçon' },
        ],
        activeHub: 'test',
      },
      'writing-setup': {
        crumbs: [
          { label: 'Écriture', onClick: () => navigateTo(SCREEN.HUB_WRITING) },
          { label: 'Par leçon' },
        ],
        activeHub: 'writing',
      },
    };
    const pickerShell = pickerShellByIntent[lessonPickerIntent] || pickerShellByIntent.text;
    return withShell(pickerPage, { ...pickerShell, scope: { type: 'global' } });
  }

  if (standaloneView === STANDALONE_VIEW.LESSON_WRITING_SETUP) {
    const targetLesson = lessonOptions.find((l) => l.id === lessonTextLessonId) || activeLesson;
    // From the track (Anna, 2026-12-13): only the characters of the text
    // (and the earlier ones to review), those not yet acquired preselected.
    let trackWriting = null;
    if (trackScope?.kind === 'ecriture' && trackScope.lessonId === targetLesson?.id) {
      const context = trackContextFor(targetLesson);
      const text = context?.track.find((entry) => entry.level === trackScope.level);
      const statuses = context ? trackStatusesFor(targetLesson, context) : {};
      const shown = [...new Set([...charsOf(text?.toWrite || []), ...trackScope.hanzi])];
      const toLearn = trackScope.hanzi.filter((hanzi) => statuses[hanzi] !== 'acquis');
      trackWriting = { shown, selected: toLearn.length ? toLearn : trackScope.hanzi };
    }
    return withShell(
      <LessonWritingSetupPage
        shellHeader
        initialHanzi={trackWriting?.selected || null}
        onlyHanzi={trackWriting?.shown || null}
        autoMode={Boolean(trackWriting)}
        profile={activeProfile}
        lesson={targetLesson}
        lessons={lessonOptions}
        progressMap={childMap}
        onStartPractice={startJourneyFromLessonText}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onGoHome={goToLanding}
        onOpenAvatarEditor={openAvatarEditorForChildFromLanding}
        onSelectLesson={(id) => {
          if (!id) return;
          setActiveLesson(id);
          setLessonTextLessonId(id);
        }}
      />,
      {
        crumbs: [
          { label: 'Leçons', onClick: () => navigateTo(SCREEN.HUB_LESSONS) },
          { label: targetLesson?.title || 'Leçon', onClick: () => navigateTo(SCREEN.LESSON_TEXT, targetLesson?.id) },
          { label: 'Écriture' },
        ],
        scope: { type: 'lesson', lessonId: targetLesson?.id || '' },
        activeHub: 'writing',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.VOCAB_HUB) {
    return withShell(
      <ChoiceHubPage
        shellHeader
        title="Fiche"
        choices={[
          {
            key: 'by-lesson',
            label: 'Par leçon',
            description: 'Ordre guidé : caractères et vocabulaire de la leçon',
            onSelect: () => openLessonPicker('vocab', STANDALONE_VIEW.VOCAB_HUB),
          },
          {
            key: 'by-theme',
            label: 'Par thème',
            description: 'Révision libre : HSK1, Couleurs, Vêtements, Radicaux',
            onSelect: openThemeSelectFromHub,
          },
          {
            key: 'dictionary',
            label: 'Dictionnaire',
            description: 'Cherche un caractère comme dans un vrai dictionnaire',
            onSelect: () => setStandaloneView(STANDALONE_VIEW.DICTIONARY_HUB),
          },
          {
            key: 'by-radical',
            label: 'Par radical',
            description: 'Les familles de caractères qui partagent un radical',
            onSelect: () => setStandaloneView(STANDALONE_VIEW.RADICAL_FAMILIES),
          },
          {
            key: 'structures',
            label: 'Structures',
            description: 'Comment un caractère est construit : côte à côte, haut-bas, englobant…',
            onSelect: () => setStandaloneView(STANDALONE_VIEW.STRUCTURES),
          },
        ]}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
      />,
      { crumbs: [{ label: 'Fiche' }], scope: { type: 'global' }, activeHub: 'vocab' },
    );
  }

  if (standaloneView === STANDALONE_VIEW.THEME_SELECT) {
    return withShell(
      <ChoiceHubPage
        shellHeader
        title="Par thème"
        subtitle="Chaque carte propose Lire, Écrire et Quiz"
        choices={[
          {
            key: 'hsk',
            label: 'HSK1',
            description: '500 mots du référentiel HSK 3.0',
            onSelect: openHskDeckFromLanding,
          },
          { key: 'colors', label: 'Couleurs', onSelect: openColorsDeckFromLanding },
          { key: 'clothing', label: 'Vêtements', onSelect: openClothingDeckFromLanding },
          { key: 'radicals', label: 'Radicaux', onSelect: openRadicalDeckFromLanding },
        ]}
        onBack={() => setStandaloneView(STANDALONE_VIEW.VOCAB_HUB)}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Par thème' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.WRITING_HUB) {
    return withShell(
      <ChoiceHubPage
        shellHeader
        title="Écriture"
        choices={[
          {
            key: 'by-lesson',
            label: 'Par leçon',
            description: 'Sélection des caractères, mode facile / difficile',
            onSelect: () => openLessonPicker('writing-setup', STANDALONE_VIEW.WRITING_HUB),
          },
          {
            key: 'by-theme',
            label: 'Par thème',
            description: 'HSK1, Couleurs, Vêtements, Radicaux',
            onSelect: openWritingThemeSelectFromHub,
          },
          {
            key: 'basic-strokes',
            label: 'Traits de base',
            description: 'Les 8 traits de base : les voir, les tracer, les reconnaître',
            onSelect: () => setStandaloneView(STANDALONE_VIEW.BASIC_STROKES),
          },
          {
            key: 'stroke-order',
            label: 'Ordre des traits',
            description: 'Les règles, puis s’entraîner par leçon',
            onSelect: () => setStandaloneView(STANDALONE_VIEW.STROKE_ORDER_HUB),
          },
          {
            key: 'structure-trace',
            label: 'Séparer les parties',
            description: 'Trace les traits qui séparent les parties d’un caractère, par leçon',
            onSelect: () => openLessonPicker('structure-trace', STANDALONE_VIEW.WRITING_HUB),
          },
          {
            key: 'structure-write',
            label: 'Écrire par zone',
            description: 'Écris le caractère partie par partie, chacune à sa place, par leçon',
            onSelect: () => openLessonPicker('structure-write', STANDALONE_VIEW.WRITING_HUB),
          },
        ]}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
      />,
      { crumbs: [{ label: 'Écriture' }], scope: { type: 'global' }, activeHub: 'writing' },
    );
  }

  if (standaloneView === STANDALONE_VIEW.WRITING_THEME_SELECT) {
    return withShell(
      <ChoiceHubPage
        shellHeader
        title="Écriture par thème"
        choices={[
          { key: 'hsk', label: 'HSK1', onSelect: openHskWritingFromLanding },
          { key: 'colors', label: 'Couleurs', onSelect: openColorsWritingFromLanding },
          { key: 'clothing', label: 'Vêtements', onSelect: openClothingWritingFromLanding },
          { key: 'radicals', label: 'Radicaux', onSelect: openRadicalWritingFromLanding },
        ]}
        onBack={() => setStandaloneView(STANDALONE_VIEW.WRITING_HUB)}
      />,
      {
        crumbs: [
          { label: 'Écriture', onClick: () => navigateTo(SCREEN.HUB_WRITING) },
          { label: 'Par thème' },
        ],
        scope: { type: 'global' },
        activeHub: 'writing',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.TEST_HUB) {
    return withShell(
      <ChoiceHubPage
        shellHeader
        title="Évaluation"
        choices={[
          {
            key: 'comprehension',
            label: 'Compréhension',
            description: 'Français ↔ chinois, par leçon',
            onSelect: () => openLessonPicker('quiz-comprehension', STANDALONE_VIEW.TEST_HUB),
          },
          {
            key: 'listening',
            label: 'Écouter',
            description: 'Son → caractère ou traduction, par leçon',
            onSelect: () => openLessonPicker('quiz-listening', STANDALONE_VIEW.TEST_HUB),
          },
          {
            key: 'dictee',
            label: 'Dictée',
            description: 'Écris le mot de mémoire - caractère caché, par leçon ou par thème',
            onSelect: openDicteeHubFromLanding,
          },
          {
            key: 'match',
            label: 'Associer',
            description: 'Relie des paires : pinyin, sens, son, couleur ou dessin ↔ caractère',
            onSelect: () => setStandaloneView(STANDALONE_VIEW.MATCH_HUB),
          },
          {
            key: 'cloze',
            label: 'Phrases à trous',
            description: 'Retrouve le caractère ou le mot qui manque, par leçon',
            onSelect: () => openLessonPicker('cloze', STANDALONE_VIEW.TEST_HUB),
          },
          {
            key: 'radical-clue',
            label: 'Radicaux',
            description: 'Trouve le radical et son sens, par leçon',
            onSelect: () => openLessonPicker('radical-clue', STANDALONE_VIEW.TEST_HUB),
          },
          {
            key: 'structure-quiz',
            label: 'Structure',
            description: 'Dis comment le caractère est construit, par leçon',
            onSelect: () => openLessonPicker('structure-quiz', STANDALONE_VIEW.TEST_HUB),
          },
          {
            key: 'sentence-tiles',
            label: 'Construire des phrases',
            description: 'Remets les mots d’une phrase de la leçon dans l’ordre, comme des aimants',
            onSelect: () => openLessonPicker('sentence-tiles', STANDALONE_VIEW.TEST_HUB),
          },
          {
            key: 'question-answer',
            label: 'Questions-réponses',
            description: 'Réponds aux questions des dialogues de la leçon, avec des tuiles',
            onSelect: () => openLessonPicker('question-answer', STANDALONE_VIEW.TEST_HUB),
          },
          {
            key: 'pinyin-build',
            label: 'Écrire le pinyin',
            description: 'Compose le pinyin d’un mot : début, fin et ton, par leçon',
            onSelect: () => openLessonPicker('pinyin-build', STANDALONE_VIEW.TEST_HUB),
          },
          {
            key: 'structure-parts',
            label: 'Composants',
            description: 'Retrouve les parties d’un caractère et leur place, par leçon',
            onSelect: () => openLessonPicker('structure-parts', STANDALONE_VIEW.TEST_HUB),
          },
          {
            key: 'stroke-radical',
            label: 'Traits et radical',
            description: 'Compte les traits, puis écris le radical, par leçon',
            onSelect: () => openLessonPicker('stroke-radical', STANDALONE_VIEW.TEST_HUB),
          },
          {
            key: 'strokes',
            label: 'Compter les traits',
            description: 'Combien de traits dans ce caractère ? Par leçon',
            onSelect: () => openLessonPicker('strokes', STANDALONE_VIEW.TEST_HUB),
          },
          {
            key: 'numbers',
            label: 'Nombres',
            description: 'Écrire, lire et calculer en chinois, par palier',
            onSelect: () => {
              setStandaloneView(STANDALONE_VIEW.NUMBERS);
              setLastActivity({
                contentLabel: 'Nombres',
                modeLabel: 'Évaluation',
                resume: openNumbersSession,
                replay: { kind: 'fn', name: 'openNumbersSession' },
              });
            },
          },
        ]}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
      />,
      { crumbs: [{ label: 'Évaluation' }], scope: { type: 'global' }, activeHub: 'test' },
    );
  }

  if (standaloneView === STANDALONE_VIEW.DICTEE_HUB) {
    return withShell(
      <ChoiceHubPage
        shellHeader
        title="Dictée"
        subtitle="Le caractère reste caché : tu as son pinyin, son sens et son son"
        choices={[
          {
            key: 'by-lesson',
            label: 'Par leçon',
            description: 'Les caractères de la leçon, un par un',
            onSelect: openLessonDicteeFromLanding,
          },
          {
            key: 'by-theme',
            label: 'Par thème',
            description: 'HSK1, Couleurs, Vêtements, Radicaux',
            onSelect: openDicteeThemeSelectFromHub,
          },
        ]}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.TEST_HUB);
        }}
      />,
      {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Dictée' },
        ],
        scope: { type: 'global' },
        activeHub: 'test',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.BASIC_STROKES) {
    return withShell(<BasicStrokesPage profile={activeProfile} />, {
      crumbs: [
        { label: 'Écriture', onClick: () => navigateTo(SCREEN.HUB_WRITING) },
        { label: 'Traits de base' },
      ],
      scope: { type: 'global' },
      activeHub: 'writing',
    });
  }

  if (standaloneView === STANDALONE_VIEW.STROKE_ORDER_HUB) {
    return withShell(
      <ChoiceHubPage
        shellHeader
        title="Ordre des traits"
        choices={[
          {
            key: 'rules',
            label: 'Les règles',
            description: 'Les 7 règles, avec un exemple qui s’écrit',
            onSelect: () => setStandaloneView(STANDALONE_VIEW.STROKE_RULES),
          },
          {
            key: 'by-lesson',
            label: 'S’entraîner par leçon',
            description: 'Quel trait vient ensuite ? Remets les traits dans l’ordre.',
            onSelect: () => openLessonPicker('stroke-order', STANDALONE_VIEW.STROKE_ORDER_HUB),
          },
        ]}
        onBack={() => navigateTo(SCREEN.HUB_WRITING)}
      />,
      {
        crumbs: [
          { label: 'Écriture', onClick: () => navigateTo(SCREEN.HUB_WRITING) },
          { label: 'Ordre des traits' },
        ],
        scope: { type: 'global' },
        activeHub: 'writing',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.STROKE_RULES) {
    return withShell(<StrokeRulesPage />, {
      crumbs: [
        { label: 'Écriture', onClick: () => navigateTo(SCREEN.HUB_WRITING) },
        { label: 'Ordre des traits', onClick: () => setStandaloneView(STANDALONE_VIEW.STROKE_ORDER_HUB) },
        { label: 'Les règles' },
      ],
      scope: { type: 'global' },
      activeHub: 'writing',
    });
  }

  if (standaloneView === STANDALONE_VIEW.STROKE_ORDER) {
    return withShell(<StrokeOrderSession key={activeLesson?.id || 'none'} profile={activeProfile} lesson={activeLesson} />, {
      crumbs: [
        { label: 'Écriture', onClick: () => navigateTo(SCREEN.HUB_WRITING) },
        { label: 'Ordre des traits', onClick: () => setStandaloneView(STANDALONE_VIEW.STROKE_ORDER_HUB) },
        { label: activeLesson?.title || 'Leçon' },
      ],
      scope: { type: 'global' },
      activeHub: 'writing',
    });
  }

  if (standaloneView === STANDALONE_VIEW.STROKE_RADICAL) {
    return withShell(<StrokeRadicalSession key={activeLesson?.id || 'none'} profile={activeProfile} lesson={activeLesson} />, {
      crumbs: [
        { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
        { label: 'Traits et radical', onClick: () => openLessonPicker('stroke-radical', STANDALONE_VIEW.TEST_HUB) },
        { label: activeLesson?.title || 'Leçon' },
      ],
      scope: { type: 'global' },
      activeHub: 'test',
    });
  }

  if (standaloneView === STANDALONE_VIEW.GAMES_HUB) {
    return withShell(
      <ChoiceHubPage
        shellHeader
        title="Jeux"
        subtitle="Pour jouer avec le chinois"
        choices={[
          {
            key: 'pinyin-play',
            label: '🎵 Pinyin musical',
            description: 'Touche les sons du pinyin et combine-les : y + i = yi, puis sa fiche',
            onSelect: () => setStandaloneView(STANDALONE_VIEW.PINYIN_PLAY),
          },
          {
            key: 'numbers-ladder',
            label: '🎲 Serpents et échelles',
            description: 'Les chiffres en chinois : lance le dé, trouve ta case, attention aux serpents !',
            onSelect: () => setStandaloneView(STANDALONE_VIEW.NUMBERS_LADDER),
          },
          {
            key: 'plane-game',
            label: "✈️ Le jeu de l'avion",
            description: "Le 飞行棋 : un 六 pour décoller, les couleurs en chinois, attention à l'autre avion !",
            onSelect: () => setStandaloneView(STANDALONE_VIEW.PLANE_GAME),
          },
        ]}
        onBack={goToLanding}
      />,
      { crumbs: [{ label: 'Jeux' }], scope: { type: 'global' } },
    );
  }

  if (standaloneView === STANDALONE_VIEW.PLANE_GAME) {
    return withShell(<PlaneGamePage />, {
      crumbs: [
        { label: 'Jeux', onClick: () => setStandaloneView(STANDALONE_VIEW.GAMES_HUB) },
        { label: "Le jeu de l'avion" },
      ],
      scope: { type: 'global' },
    });
  }

  if (standaloneView === STANDALONE_VIEW.NUMBERS_LADDER) {
    return withShell(<NumbersLadderPage />, {
      crumbs: [
        { label: 'Jeux', onClick: () => setStandaloneView(STANDALONE_VIEW.GAMES_HUB) },
        { label: 'Serpents et échelles' },
      ],
      scope: { type: 'global' },
    });
  }

  if (standaloneView === STANDALONE_VIEW.PINYIN_PLAY) {
    return withShell(<PinyinPlayPage />, {
      crumbs: [
        { label: 'Jeux', onClick: () => setStandaloneView(STANDALONE_VIEW.GAMES_HUB) },
        { label: 'Pinyin musical' },
      ],
      scope: { type: 'global' },
    });
  }

  if (standaloneView === STANDALONE_VIEW.DICTIONARY_HUB) {
    return withShell(
      <ChoiceHubPage
        shellHeader
        title="Dictionnaire"
        subtitle="Le vrai dictionnaire, ou le jeu : radical, traits, table des radicaux, puis la page du caractère"
        choices={[
          {
            key: 'lookup',
            label: 'Chercher dans le dictionnaire',
            description: 'Tous les mots : par caractère, par pinyin ou par mot français',
            onSelect: () => setStandaloneView(STANDALONE_VIEW.DICTIONARY_LOOKUP),
          },
          {
            key: 'by-lesson',
            label: 'Par leçon',
            description: 'Les caractères d’une leçon, l’un après l’autre',
            onSelect: () => openLessonPicker('dictionary', STANDALONE_VIEW.DICTIONARY_HUB),
          },
          {
            key: 'search',
            label: 'Jeu : choisir un caractère',
            description: 'Choisis n’importe quel caractère que tu as déjà vu et retrouve-le comme dans un dictionnaire papier',
            onSelect: () => {
              setDictionaryMode('search');
              setStandaloneView(STANDALONE_VIEW.DICTIONARY);
            },
          },
        ]}
        onBack={() => navigateTo(SCREEN.HUB_VOCAB)}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Dictionnaire' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.DICTIONARY_LOOKUP) {
    return withShell(<DictionaryLookupPage lessons={lessonOptions} />, {
      crumbs: [
        { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
        { label: 'Dictionnaire', onClick: () => setStandaloneView(STANDALONE_VIEW.DICTIONARY_HUB) },
        { label: 'Chercher' },
      ],
      scope: { type: 'global' },
      activeHub: 'vocab',
    });
  }

  if (standaloneView === STANDALONE_VIEW.DICTIONARY) {
    return withShell(
      <DictionarySession
        key={`${dictionaryMode}:${activeLesson?.id || ''}`}
        profile={activeProfile}
        mode={dictionaryMode}
        lesson={activeLesson}
        lessons={lessonOptions}
      />,
      {
        crumbs: [
          { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
          { label: 'Dictionnaire', onClick: () => setStandaloneView(STANDALONE_VIEW.DICTIONARY_HUB) },
          { label: dictionaryMode === 'lesson' ? activeLesson?.title || 'Leçon' : 'Chercher' },
        ],
        scope: { type: 'global' },
        activeHub: 'vocab',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.RADICAL_CLUE) {
    return withShell(<RadicalClueSession key={activeLesson?.id || 'none'} profile={activeProfile} lesson={activeLesson} />, {
      crumbs: [
        { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
        { label: 'Radicaux', onClick: () => openLessonPicker('radical-clue', STANDALONE_VIEW.TEST_HUB) },
        { label: activeLesson?.title || 'Leçon' },
      ],
      scope: { type: 'global' },
      activeHub: 'test',
    });
  }

  if (standaloneView === STANDALONE_VIEW.QUESTION_ANSWER) {
    return withShell(<QuestionAnswerSession key={activeLesson?.id || 'none'} profile={activeProfile} lesson={activeLesson} lessons={lessonOptions} />, fromLessonMenu ? lessonEvalShell('Questions-réponses') : {
      crumbs: [
        { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
        { label: 'Questions-réponses', onClick: () => openLessonPicker('question-answer', STANDALONE_VIEW.TEST_HUB) },
        { label: activeLesson?.title || 'Leçon' },
      ],
      scope: { type: 'global' },
      activeHub: 'test',
    });
  }

  if (standaloneView === STANDALONE_VIEW.SENTENCE_TILES) {
    return withShell(<SentenceTilesSession key={activeLesson?.id || 'none'} profile={activeProfile} lesson={activeLesson} />, fromLessonMenu ? lessonEvalShell('Construire des phrases') : {
      crumbs: [
        { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
        { label: 'Construire des phrases', onClick: () => openLessonPicker('sentence-tiles', STANDALONE_VIEW.TEST_HUB) },
        { label: activeLesson?.title || 'Leçon' },
      ],
      scope: { type: 'global' },
      activeHub: 'test',
    });
  }

  if (standaloneView === STANDALONE_VIEW.PINYIN_BUILD) {
    return withShell(<PinyinBuildSession key={activeLesson?.id || 'none'} profile={activeProfile} lesson={activeLesson} />, {
      crumbs: [
        { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
        { label: 'Écrire le pinyin', onClick: () => openLessonPicker('pinyin-build', STANDALONE_VIEW.TEST_HUB) },
        { label: activeLesson?.title || 'Leçon' },
      ],
      scope: { type: 'global' },
      activeHub: 'test',
    });
  }

  if (standaloneView === STANDALONE_VIEW.STRUCTURE_WRITE) {
    return withShell(<StructureWriteSession key={activeLesson?.id || 'none'} profile={activeProfile} lesson={activeLesson} />, {
      crumbs: [
        { label: 'Écriture', onClick: () => navigateTo(SCREEN.HUB_WRITING) },
        { label: 'Écrire par zone', onClick: () => openLessonPicker('structure-write', STANDALONE_VIEW.WRITING_HUB) },
        { label: activeLesson?.title || 'Leçon' },
      ],
      scope: { type: 'global' },
      activeHub: 'writing',
    });
  }

  if (standaloneView === STANDALONE_VIEW.STRUCTURE_PARTS) {
    return withShell(<StructurePartsSession key={activeLesson?.id || 'none'} profile={activeProfile} lesson={activeLesson} />, {
      crumbs: [
        { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
        { label: 'Composants', onClick: () => openLessonPicker('structure-parts', STANDALONE_VIEW.TEST_HUB) },
        { label: activeLesson?.title || 'Leçon' },
      ],
      scope: { type: 'global' },
      activeHub: 'test',
    });
  }

  if (standaloneView === STANDALONE_VIEW.STRUCTURE_TRACE) {
    return withShell(<StructureTraceSession key={activeLesson?.id || 'none'} profile={activeProfile} lesson={activeLesson} />, {
      crumbs: [
        { label: 'Écriture', onClick: () => navigateTo(SCREEN.HUB_WRITING) },
        { label: 'Séparer les parties', onClick: () => openLessonPicker('structure-trace', STANDALONE_VIEW.WRITING_HUB) },
        { label: activeLesson?.title || 'Leçon' },
      ],
      scope: { type: 'global' },
      activeHub: 'writing',
    });
  }

  if (standaloneView === STANDALONE_VIEW.STRUCTURE_QUIZ) {
    return withShell(<StructureQuizSession key={activeLesson?.id || 'none'} profile={activeProfile} lesson={activeLesson} />, {
      crumbs: [
        { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
        { label: 'Structure', onClick: () => openLessonPicker('structure-quiz', STANDALONE_VIEW.TEST_HUB) },
        { label: activeLesson?.title || 'Leçon' },
      ],
      scope: { type: 'global' },
      activeHub: 'test',
    });
  }

  if (standaloneView === STANDALONE_VIEW.STRUCTURES) {
    return withShell(<StructuresPage lessons={lessonOptions} />, {
      crumbs: [
        { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
        { label: 'Structures' },
      ],
      scope: { type: 'global' },
      activeHub: 'vocab',
    });
  }

  if (standaloneView === STANDALONE_VIEW.RADICAL_FAMILIES) {
    return withShell(<RadicalFamiliesPage lessons={lessonOptions} />, {
      crumbs: [
        { label: 'Fiche', onClick: () => navigateTo(SCREEN.HUB_VOCAB) },
        { label: 'Par radical' },
      ],
      scope: { type: 'global' },
      activeHub: 'vocab',
    });
  }

  if (standaloneView === STANDALONE_VIEW.STROKE_COUNT) {
    return withShell(<StrokeCountSession key={activeLesson?.id || 'none'} profile={activeProfile} lesson={activeLesson} />, {
      crumbs: [
        { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
        { label: 'Compter les traits', onClick: () => openLessonPicker('strokes', STANDALONE_VIEW.TEST_HUB) },
        { label: activeLesson?.title || 'Leçon' },
      ],
      scope: { type: 'global' },
      activeHub: 'test',
    });
  }

  if (standaloneView === STANDALONE_VIEW.CLOZE) {
    return withShell(<ClozeSession key={activeLesson?.id || 'none'} profile={activeProfile} lesson={activeLesson} lessons={lessonOptions} />, fromLessonMenu ? lessonEvalShell('Phrases à compléter') : {
      crumbs: [
        { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
        { label: 'Phrases à trous', onClick: () => openLessonPicker('cloze', STANDALONE_VIEW.TEST_HUB) },
        { label: activeLesson?.title || 'Leçon' },
      ],
      scope: { type: 'global' },
      activeHub: 'test',
    });
  }

  if (standaloneView === STANDALONE_VIEW.NUMBERS) {
    return withShell(<NumbersSession profile={activeProfile} />, {
      crumbs: [
        { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
        { label: 'Nombres' },
      ],
      scope: { type: 'global' },
      activeHub: 'test',
    });
  }

  if (standaloneView === STANDALONE_VIEW.MATCH_HUB) {
    return withShell(
      <ChoiceHubPage
        shellHeader
        title="Associer"
        subtitle="Relie chaque élément à son partenaire"
        choices={[
          {
            key: 'by-lesson',
            label: 'Par leçon',
            description: 'Caractères et vocabulaire de la leçon, tous niveaux',
            onSelect: () => openLessonPicker('match', STANDALONE_VIEW.MATCH_HUB),
          },
          ...Object.entries(MATCH_DECK_LABELS).map(([source, label]) => ({
            key: source,
            label,
            onSelect: () => openMatchDeck(source),
          })),
        ]}
        onBack={() => setStandaloneView(STANDALONE_VIEW.TEST_HUB)}
      />,
      {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Associer' },
        ],
        scope: { type: 'global' },
        activeHub: 'test',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.MATCH) {
    const CHARACTER_KINDS = ['pinyin-char', 'char-meaning', 'sound-char'];
    const matchDecks = {
      lesson: { deckId: activeLesson?.id, title: activeLesson?.title || 'Leçon', words: lessonAllWords, kinds: CHARACTER_KINDS },
      hsk: { deckId: 'hsk1-deck', title: 'HSK1', words: hskWords, kinds: CHARACTER_KINDS, maxPairs: 20 },
      colors: { deckId: 'colors-deck', title: 'Couleurs', words: colorsWords, kinds: ['color-char', ...CHARACTER_KINDS] },
      clothing: { deckId: 'clothing-deck', title: 'Vêtements', words: clothingWords, kinds: ['image-char', ...CHARACTER_KINDS] },
      radicals: { deckId: 'radical-deck', title: 'Radicaux', words: radicalsWords, kinds: CHARACTER_KINDS },
    };
    const deck = matchDecks[matchSource] || matchDecks.lesson;
    return withShell(
      <MatchSession
        key={`${matchSource}:${deck.deckId}`}
        profile={activeProfile}
        deckId={deck.deckId}
        title={deck.title}
        words={deck.words}
        kinds={deck.kinds}
        maxPairs={deck.maxPairs}
      />,
      fromLessonMenu && matchSource === 'lesson' ? lessonEvalShell('Association') : {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Associer', onClick: () => setStandaloneView(STANDALONE_VIEW.MATCH_HUB) },
          { label: deck.title },
        ],
        scope: { type: 'global' },
        activeHub: 'test',
      },
    );
  }

  if (standaloneView === STANDALONE_VIEW.DICTEE_THEME_SELECT) {
    return withShell(
      <ChoiceHubPage
        shellHeader
        title="Dictée par thème"
        choices={[
          { key: 'hsk', label: 'HSK1', onSelect: openHskDicteeFromLanding },
          { key: 'colors', label: 'Couleurs', onSelect: openColorsDicteeFromLanding },
          { key: 'clothing', label: 'Vêtements', onSelect: openClothingDicteeFromLanding },
          { key: 'radicals', label: 'Radicaux', onSelect: openRadicalDicteeFromLanding },
        ]}
        onBack={() => setStandaloneView(STANDALONE_VIEW.DICTEE_HUB)}
      />,
      {
        crumbs: [
          { label: 'Évaluation', onClick: () => navigateTo(SCREEN.HUB_TEST) },
          { label: 'Dictée', onClick: () => setStandaloneView(STANDALONE_VIEW.DICTEE_HUB) },
          { label: 'Par thème' },
        ],
        scope: { type: 'global' },
        activeHub: 'test',
      },
    );
  }

  // DEPRECATED - only reached through onSwitchModule cross-links of the
  // writing/audio/learning-flow screens (no landing entry any more); to be
  // checked before deleting along with FlashcardOnlyPage.jsx.
  if (standaloneView === STANDALONE_VIEW.FLASHCARDS) {
    return (
      <FlashcardOnlyPage
        profile={activeProfile}
        activeLesson={activeLesson}
        lessons={lessonOptions}
        cardIndex={cardIndex}
        earnedStars={earnedStars}
        onPrev={goPrev}
        onNext={goNext}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onOpenLessonText={(lessonId) => {
          const targetId = lessonId || activeLesson?.id;
          if (targetId) openLessonTextView(targetId);
        }}
        onSelectLesson={(lessonId) => {
          if (!lessonId) return;
          setActiveLesson(lessonId);
          setCardIndex(0);
        }}
        onSwitchModule={(module) => {
          if (module === MODULES.WRITING) {
            openStandaloneModule(STANDALONE_VIEW.WRITING, MODULES.WRITING);
            return;
          }
          if (module === MODULES.AUDIO) {
            openStandaloneModule(STANDALONE_VIEW.AUDIO, MODULES.AUDIO);
            return;
          }
          if (module === MODULES.LEARNING_FLOW) {
            openStandaloneModule(STANDALONE_VIEW.LEARNING_FLOW, MODULES.LEARNING_FLOW);
            return;
          }
          setActiveModule(MODULES.FLASHCARDS);
        }}
      />
    );
  }

  // DEPRECATED - same as the FLASHCARDS view above; to be checked before
  // deleting along with AudioOnlyPage.jsx.
  if (standaloneView === STANDALONE_VIEW.AUDIO) {
    return (
      <AudioOnlyPage
        profile={activeProfile}
        mode={mode}
        activeLesson={activeLesson}
        lessons={lessonOptions}
        cardIndex={cardIndex}
        cardKey={currentCardKey}
        onPrev={goPrev}
        onNext={goNext}
        onBack={() => {
          setStandaloneView(STANDALONE_VIEW.NONE);
          setEnteredApp(false);
        }}
        onOpenLessonText={(lessonId) => {
          const targetId = lessonId || activeLesson?.id;
          if (targetId) openLessonTextView(targetId);
        }}
        onSelectLesson={(lessonId) => {
          if (!lessonId) return;
          setActiveLesson(lessonId);
          setCardIndex(0);
        }}
        onSwitchModule={(module) => {
          if (module === MODULES.WRITING) {
            openStandaloneModule(STANDALONE_VIEW.WRITING, MODULES.WRITING);
            return;
          }
          if (module === MODULES.FLASHCARDS) {
            openStandaloneModule(STANDALONE_VIEW.FLASHCARDS, MODULES.FLASHCARDS);
            return;
          }
          if (module === MODULES.LEARNING_FLOW) {
            openStandaloneModule(STANDALONE_VIEW.LEARNING_FLOW, MODULES.LEARNING_FLOW);
            return;
          }
          setActiveModule(MODULES.AUDIO);
        }}
      />
    );
  }

  // DEPRECATED - confirmed unreachable (header-consistency audit, 2026):
  // only reached from FLASHCARDS'/AUDIO's own onSwitchModule cross-links,
  // which are themselves unreachable. Safe to delete along with
  // UnifiedLearningFlow.jsx.
  if (standaloneView === STANDALONE_VIEW.LEARNING_FLOW) {
    if (!activeLesson || !currentCard) {
      return (
        <section className="writing-only-page">
          <p className="empty">Aucune carte disponible.</p>
          <button
            type="button"
            className="button secondary"
            onClick={() => {
              setStandaloneView(STANDALONE_VIEW.NONE);
              setEnteredApp(false);
            }}
          >
            Retour
          </button>
        </section>
      );
    }

    return (
      <section className="module-pane">
        <UnifiedLearningFlow
          profile={activeProfile}
          lesson={activeLesson}
          lessons={lessonOptions}
          cardIndex={cardIndex}
          initialStepIndex={unifiedFlowStepIndex}
          onStepIndexChange={setUnifiedFlowStepIndex}
          onPrevCard={returnToLessonText ? goPrevInLessonJourney : goPrev}
          onNextCard={returnToLessonText ? goNextInLessonJourney : goNext}
          journeyMode={returnToLessonText}
          journeyPosition={lessonJourneyPosition}
          journeyTotal={lessonJourneyQueue.length || totalCards}
          onOpenLessonText={(lessonId) => {
            const targetId = lessonId || activeLesson?.id;
            if (targetId) openLessonTextView(targetId);
          }}
          onSelectLesson={(lessonId) => {
            if (!lessonId) return;
            setActiveLesson(lessonId);
            setCardIndex(0);
          }}
          onBackHome={() => {
            if (returnToLessonText && lessonTextLessonId) {
              setStandaloneView(STANDALONE_VIEW.NONE);
              return;
            }
            setStandaloneView(STANDALONE_VIEW.NONE);
            setEnteredApp(false);
          }}
          onSwitchModule={(module) => {
            if (module === MODULES.FLASHCARDS) {
              openStandaloneModule(STANDALONE_VIEW.FLASHCARDS, MODULES.FLASHCARDS);
              return;
            }
            if (module === MODULES.AUDIO) {
              openStandaloneModule(STANDALONE_VIEW.AUDIO, MODULES.AUDIO);
              return;
            }
            if (module === MODULES.WRITING) {
              openStandaloneModule(STANDALONE_VIEW.WRITING, MODULES.WRITING);
            }
          }}
          onWritingSuccess={handleWritingSuccess}
        />
      </section>
    );
  }

  if (standaloneView === STANDALONE_VIEW.LESSON_SELECT) {
    return (
      <LessonSelectionPage
        lessons={lessonOptions}
        packs={getPacks()}
        activeLessonId={activeLessonId || ''}
        onSelectLesson={(id) => {
          setActiveLesson(id);
          setCardIndex(0);
          setStandaloneView(STANDALONE_VIEW.NONE);
        }}
        onBack={() => setStandaloneView(STANDALONE_VIEW.NONE)}
      />
    );
  }

  if (showFtue) {
    return (
      <FTUEFlow
        initialName={ftueState.childName}
        onComplete={handleFtueComplete}
      />
    );
  }

  if (!enteredApp) {
    return (
      <>
        <LandingPage
          profiles={profiles}
          onOpenLessonEditorUi={openLessonEditorFromLanding}
          onOpenLessonsHubUi={openLessonsHubFromLanding}
          onOpenVocabularyHubUi={openVocabularyHubFromLanding}
          onOpenWritingHubUi={openWritingHubFromLanding}
          onOpenTestHubUi={openTestHubFromLanding}
          onOpenGamesHubUi={openGamesHubFromLanding}
          onResumeLastLesson={lastActivity?.resume || openLessonTextFromLanding}
          lastActivity={lastActivity}
          onOpenAvatarEditor={openAvatarEditorForChildFromLanding}
          onOpenParentSpace={() => setShowParentGate(true)}
          onStartProfile={startWithProfile}
        />
        {showAvatarEditorModal ? <AvatarEditorModal onClose={() => setShowAvatarEditorModal(false)} /> : null}
        {parentGateModal}
      </>
    );
  }

  if (enteredApp && !isParentMode && showDailyRituel) {
    return (
      <DailyRituelFlow
        childName={activeProfile?.name || 'Enfant'}
        childAvatar="🦊"
        parentAvatar="🧑"
        onBackHome={goToLanding}
        onStartLesson={() => {
          setShowDailyRituel(false);
          setActiveModule(MODULES.FLASHCARDS);
          setCardIndex(0);
        }}
      />
    );
  }

  if (enteredApp && isParentMode && isDevMode) {
    return (
      <section className="module-pane">
        <ParentModeDashboard
          lessons={lessonOptions}
          profiles={profiles}
          onSelectLesson={(id) => {
            if (!id) return;
            setActiveLesson(id);
            setCardIndex(0);
          }}
          onBack={goToLanding}
          onSave={() => setShowSettingsPanel(false)}
          onCreateLesson={createLesson}
          onUpdateLesson={updateLesson}
          onDeleteLesson={removeLesson}
          onDuplicateLesson={duplicateLesson}
          onResetFtueAndTutorial={handleResetFtueAndTutorial}
          onRestartTutorial={restartTutorial}
          onResetAllData={handleResetAllData}
        />
      </section>
    );
  }

  return (
    <div className="app">
      {showAvatarEditorModal ? <AvatarEditorModal onClose={() => setShowAvatarEditorModal(false)} /> : null}

      <header className="app-header">
        <div className="header-brand">
          <button
            type="button"
            className="home-hanzi-btn"
            onClick={goToLanding}
            aria-label="Retour a la landing page"
            title="Retour accueil"
          >
            文
          </button>
          <div>
            <h1>{appTitle}</h1>
            <p className="subtitle">
              {isParentMode ? 'Mode parent: gestion et suivi' : 'Mode enfant: apprentissage'}
              {activeProfile ? ` · Profil: ${activeProfile.name}` : ''}
            </p>
          </div>
        </div>
        <div className="header-actions">
          <button type="button" className="button secondary button-sm" onClick={goToLanding}>
            Back
          </button>

          <div className="header-action-pop">
            <button
              type="button"
              className="button secondary button-sm"
              onClick={() => setShowProfilePicker((prev) => !prev)}
            >
              Profil: {activeProfile?.name || 'Aucun'}
            </button>
            {showProfilePicker ? (
              <div className="floating-profile-popover">
                <strong>Changer de profil</strong>
                <div className="floating-profile-list">
                  {profiles
                    .filter((profile) => isDevMode || profile.role !== 'parent')
                    .map((profile) => (
                      <button
                        key={profile.id}
                        type="button"
                        className={`pill ${activeProfileId === profile.id ? 'active' : ''}`}
                        onClick={() => switchProfile(profile.id)}
                      >
                        {profile.name} ({profile.role === 'parent' ? 'Parent' : 'Kid'})
                      </button>
                    ))}
                </div>
                {isDevMode ? (
                  <button type="button" className="button secondary button-sm" onClick={createAndSwitchProfile}>
                    Nouveau profil
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <button type="button" className="button secondary button-sm" onClick={openLessonSelectionFromLanding}>
            Lecon: {activeLesson?.title || 'Aucune'}
          </button>

          {isParentMode ? (
            <div className="header-action-pop">
              <button
                type="button"
                className="button secondary button-sm"
                onClick={() => setShowSettingsPanel((prev) => !prev)}
              >
                Settings
              </button>
              {showSettingsPanel ? (
                <div className="floating-profile-popover">
                  <strong>Parametres parent</strong>
                  <p className="settings-note">Tu peux relancer l onboarding enfant a tout moment.</p>
                  <button
                    type="button"
                    className="button"
                    onClick={handleResetAllData}
                    disabled={isResetting}
                  >
                    {isResetting ? 'Reinitialisation...' : 'Reinitialiser donnees + FTUE'}
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={restartTutorial}
                  >
                    Relancer tutoriel lecon 1
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

        </div>
      </header>

      <main className="content app-workspace">
        <aside className="profile-sidebar">
          <section className="profile-card">
            <div className="profile-avatar-wrap">
              <ModeAvatar onClick={() => setShowAvatarEditorModal(true)} />
            </div>
            <h3>{activeProfile?.name || 'Profil'}</h3>
            <p>{isParentMode ? 'Type: Parent' : 'Type: Kid'}</p>
          </section>

          <nav className="module-nav module-nav-vertical" aria-label="Navigation modules">
            {[
              { id: MODULES.PARENT_HOME, label: 'Espace parent', key: 'P', parentOnly: true },
              { id: MODULES.LESSONS, label: 'Editeur de lecon', key: 'L', parentOnly: true },
              { id: MODULES.FLASHCARDS, label: 'Flashcard', key: 'F', parentOnly: false },
              { id: MODULES.AUDIO, label: 'Sound', key: 'S', parentOnly: false },
              { id: MODULES.WRITING, label: 'Ecriture', key: 'E', parentOnly: false },
              { id: MODULES.LEARNING_FLOW, label: 'Parcours complet', key: 'U', parentOnly: false, childHidden: true },
              { id: MODULES.EMOTIONAL_DUO, label: 'Duo emotions', key: 'D', parentOnly: false },
            ]
              .filter((item) => (!item.parentOnly || isParentMode) && (isParentMode || !item.childHidden))
              .map((item) => {
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`pill module-pill module-pill-row ${activeModule === item.id ? 'active' : ''}`}
                  onClick={() => setActiveModule(item.id)}
                >
                  <span className="module-icon" aria-hidden="true">
                    {item.key}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="module-content">
          {activeLesson && isParentMode && activeModule !== MODULES.LESSONS ? (
            <div className="progress-strip" aria-live="polite">
              <span>
                Progression ({activeProfile?.name || currentProfileKey}): {lessonCompletion}/{activeLesson.cards.length}
              </span>
              <span>Enfant: {childLessonCompletion}/{activeLesson.cards.length}</span>
              <span className={lessonComplete ? 'badge done' : 'badge'}>
                {lessonComplete ? 'Lecon terminee' : 'En cours'}
              </span>
            </div>
          ) : null}

          {activeModule === MODULES.LESSONS ? (
            <section className="parent-panel module-pane">
              <LessonEditorBeta
                onSelectLesson={(id) => {
                  if (!id) return;
                  setActiveLesson(id);
                  setCardIndex(0);
                }}
              />
              <div className="parent-actions">
                <button
                  type="button"
                  className="button secondary"
                  onClick={resetChildLesson}
                  disabled={!activeLesson || !firstChildProfile}
                >
                  Reinitialiser progression enfant (lecon)
                </button>
              </div>
            </section>
          ) : null}

          {activeModule === MODULES.PARENT_HOME && isParentMode && isDevMode ? (
            <section className="module-pane">
              <ParentModeDashboard
                lessons={lessonOptions}
                profiles={profiles}
                onSelectLesson={(id) => {
                  if (!id) return;
                  setActiveLesson(id);
                  setCardIndex(0);
                }}
                onBack={goToLanding}
                onSave={() => setShowSettingsPanel(false)}
                onCreateLesson={createLesson}
                onUpdateLesson={updateLesson}
                onDeleteLesson={removeLesson}
                onDuplicateLesson={duplicateLesson}
                onResetFtueAndTutorial={handleResetFtueAndTutorial}
                onRestartTutorial={restartTutorial}
                onResetAllData={handleResetAllData}
              />
            </section>
          ) : null}

          {activeModule === MODULES.FLASHCARDS && currentAllWordsCard ? (
            <section className="module-pane">
              <FlashcardStandaloneUI
                profile={activeProfile}
                lessonId={activeLesson?.id}
                lessonTitle={activeLesson?.title}
                lessons={lessonOptions}
                card={currentAllWordsCard}
                cardIndex={vocabWordIndex}
                totalCards={lessonAllWords.length}
                earnedStars={earnedAllWordsStars}
                onPrev={goToPrevVocabWord}
                onNext={goToNextVocabWord}
                onOpenLessonText={(lessonId) => {
                  const targetId = lessonId || activeLesson?.id;
                  if (targetId) openLessonTextView(targetId);
                }}
                onSelectLesson={(lessonId) => {
                  if (!lessonId) return;
                  setActiveLesson(lessonId);
                  setVocabWordIndex(0);
                }}
                onSwitchModule={(module) => {
                  if (module === 'writing') {
                    setDeckWritingDifficulty(1);
                    setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WRITING);
                  } else if (module === 'quiz') {
                    setQuizAllowedTypes(null);
                    setStandaloneView(STANDALONE_VIEW.LESSON_QUIZ);
                  } else {
                    setActiveModule(module);
                  }
                }}
                onOpenPicker={() => setStandaloneView(STANDALONE_VIEW.LESSON_WORD_SELECT)}
                onBack={goToLanding}
              />
            </section>
          ) : null}

          {activeModule === MODULES.AUDIO && currentAllWordsCard ? (
            <section className="module-pane">
              <AudioStandaloneUI
                profile={activeProfile}
                lessonId={activeLesson?.id}
                lessonTitle={activeLesson?.title}
                lessons={lessonOptions}
                card={currentAllWordsCard}
                cardIndex={vocabWordIndex}
                totalCards={lessonAllWords.length}
                mode={mode}
                cardKey={currentAllWordsCardKey}
                onPrev={goToPrevVocabWord}
                onNext={goToNextVocabWord}
                onOpenLessonText={(lessonId) => {
                  const targetId = lessonId || activeLesson?.id;
                  if (targetId) openLessonTextView(targetId);
                }}
                onSelectLesson={(lessonId) => {
                  if (!lessonId) return;
                  setActiveLesson(lessonId);
                  setVocabWordIndex(0);
                }}
                onSwitchModule={(module) => {
                  if (module === 'writing') {
                    setDeckWritingDifficulty(1);
                    setStandaloneView(STANDALONE_VIEW.LESSON_VOCAB_WRITING);
                  } else if (module === 'quiz') {
                    setQuizAllowedTypes(null);
                    setStandaloneView(STANDALONE_VIEW.LESSON_QUIZ);
                  } else {
                    setActiveModule(module);
                  }
                }}
                onOpenPicker={() => setStandaloneView(STANDALONE_VIEW.LESSON_WORD_SELECT)}
                onBack={goToLanding}
              />
            </section>
          ) : null}

          {activeModule === MODULES.WRITING && currentCard ? (
            <section className="module-pane">
              <WritingPractice
                hanzi={currentCard.hanzi}
                card={currentCard}
                lessonId={activeLesson?.id}
                lessonTitle={activeLesson?.title}
                lessons={lessonOptions}
                profile={activeProfile}
                parentProfile={profiles.find((profile) => profile.role === 'parent') || null}
                cardIndex={cardIndex}
                totalCards={totalCards}
                onPrev={goPrev}
                onNext={goNext}
                onOpenLessonText={(lessonId) => {
                  const targetId = lessonId || activeLesson?.id;
                  if (targetId) openLessonTextView(targetId);
                }}
                onSelectLesson={(lessonId) => {
                  if (!lessonId) return;
                  setActiveLesson(lessonId);
                  setCardIndex(0);
                }}
                onSwitchModule={setActiveModule}
                onSuccess={handleWritingSuccess}
              />
            </section>
          ) : null}

          {activeModule === MODULES.QUIZ && activeLesson ? (
            <section className="module-pane">
              <LessonQuizPage
                profile={activeProfile}
                lessonId={activeLesson.id}
                lessonTitle={activeLesson.title}
                words={lessonAllWords}
                onBack={goToLanding}
                onSwitchModule={setActiveModule}
              />
            </section>
          ) : null}

          {activeModule === MODULES.LEARNING_FLOW && activeLesson ? (
            <section className="module-pane">
              <UnifiedLearningFlow
                profile={activeProfile}
                lesson={activeLesson}
                lessons={lessonOptions}
                cardIndex={cardIndex}
                initialStepIndex={unifiedFlowStepIndex}
                onStepIndexChange={setUnifiedFlowStepIndex}
                onPrevCard={goPrev}
                onNextCard={goNext}
                onOpenLessonText={(lessonId) => {
                  const targetId = lessonId || activeLesson?.id;
                  if (targetId) openLessonTextView(targetId);
                }}
                onSelectLesson={(lessonId) => {
                  if (!lessonId) return;
                  setActiveLesson(lessonId);
                  setCardIndex(0);
                }}
                onBackHome={goToLanding}
                onSwitchModule={setActiveModule}
                onWritingSuccess={handleWritingSuccess}
              />
            </section>
          ) : null}

          {activeModule === MODULES.EMOTIONAL_DUO ? (
            <section className="module-pane">
              <EmotionalDuoSystem
                childProfile={profiles.find((profile) => profile.role === 'child') || activeProfile}
                parentProfile={profiles.find((profile) => profile.role === 'parent') || activeProfile}
                lessonProgress={
                  activeLesson?.cards?.length
                    ? Math.round((childLessonCompletion / activeLesson.cards.length) * 100)
                    : 0
                }
                weeklyStreak={Math.max(1, Math.ceil((childLessonCompletion || 0) / 2))}
              />
            </section>
          ) : null}

          {activeModule !== MODULES.LESSONS &&
          activeModule !== MODULES.FLASHCARDS &&
          activeModule !== MODULES.AUDIO &&
          activeModule !== MODULES.WRITING &&
          activeModule !== MODULES.QUIZ &&
          activeModule !== MODULES.LEARNING_FLOW &&
          activeModule !== MODULES.EMOTIONAL_DUO &&
          activeModule !== MODULES.PARENT_HOME ? (
            currentCard ? (
              <div className="card-controls">
                <button className="button secondary" type="button" onClick={goPrev}>
                  Precedent
                </button>
                <span className="card-counter">
                  Carte {cardIndex + 1} / {totalCards}
                </span>
                <button className="button" type="button" onClick={goNext} data-coach="continue">
                  Suivant
                </button>
              </div>
            ) : (
              <p className="empty">Aucune carte disponible pour cette lecon.</p>
            )
          ) : null}
        </section>
      </main>

      <CoachMark
        open={
          enteredApp &&
          !showFtue &&
          !isParentMode &&
          !showDailyRituel &&
          standaloneView === STANDALONE_VIEW.NONE &&
          showTutorial &&
          activeLesson?.id === lessonOptions[0]?.id
        }
        stepIndex={tutorialStep}
        totalSteps={tutorialSteps.length}
        title={tutorialSteps[tutorialStep]?.title || ''}
        description={tutorialSteps[tutorialStep]?.description || ''}
        selector={tutorialSteps[tutorialStep]?.selector || ''}
        onPrev={() => setTutorialStep((prev) => Math.max(0, prev - 1))}
        onNext={handleTutorialNext}
        onSkip={completeTutorial}
      />
    </div>
  );
}
